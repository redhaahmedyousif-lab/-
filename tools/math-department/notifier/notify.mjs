#!/usr/bin/env node
/* خدمة التذكيرات المجدولة لمنصة قسم الرياضيات (المرحلة 3)
   تعمل بهوية التطبيق (لا مستخدم)، تقرأ قوائم SharePoint، وتستخدم منطق المنصة نفسه (m365.js + app.js بلا واجهة)،
   ثم ترسل:
     daily  : إشعار Teams في موجز النشاط لكل معلم لديه متأخر أو مستحق خلال يومين أو زيارة قريبة أو ملاحظات لم يطّلع عليها،
              وملخصًا للمعلم الأول. الإشعار يفتح التكليف نفسه داخل تبويب المنصة.
     weekly : بطاقة «نبض القسم» إلى قناة Teams عبر Workflow، وإشعارًا للمعلم الأول.
   الاستخدام: node tools/math-department/notifier/notify.mjs daily|weekly [--dry-run] [--force]
   المتغيرات: MD_TENANT_ID MD_CLIENT_ID MD_CLIENT_SECRET MD_SITE_URL MD_TEAMS_APP_ID
             [MD_WEBHOOK_URL] [MD_MAIL_SENDER] [MD_TZ=Asia/Muscat] [MD_WORKDAYS=0,1,2,3,4] */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const APP_DIR = resolve(here, '../../../public/math-department');
const G = 'https://graph.microsoft.com/v1.0';

/* تحميل منطق المنصة في سياق معزول بلا DOM */
export function loadPlatform(teamsAppId) {
  const ctx = { console, Date, Math, JSON, Intl, URL, Promise, setTimeout, clearTimeout, encodeURIComponent, decodeURIComponent,
    location: { search: '', protocol: 'https:', origin: 'https://localhost', pathname: '/' }, navigator: {},
    MD_HEADLESS: true, MD_CONFIG: { teamsAppId: teamsAppId || '' } };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['m365.js', 'app.js']) vm.runInContext(readFileSync(join(APP_DIR, f), 'utf8'), ctx, { filename: f });
  return { backend: ctx.MDBackend, app: ctx.MDApp };
}

export async function run({ mode, env = process.env, fetch = globalThis.fetch, dryRun = false, force = false, log = console.log }) {
  if (!['daily', 'weekly'].includes(mode)) throw new Error('الوضع daily أو weekly');
  for (const k of ['MD_TENANT_ID', 'MD_CLIENT_ID', 'MD_CLIENT_SECRET', 'MD_SITE_URL']) if (!env[k]) throw new Error('المتغير ' + k + ' مطلوب');
  process.env.TZ = env.MD_TZ || 'Asia/Muscat';
  const workdays = String(env.MD_WORKDAYS || '0,1,2,3,4').split(',').map(Number);
  if (mode === 'daily' && !force && !workdays.includes(new Date().getDay())) { log('ليس يوم دوام؛ لا تذكيرات اليوم.'); return { skipped: true, sent: [], failed: [] }; }

  // الرمز بهوية التطبيق
  const tr = await fetch('https://login.microsoftonline.com/' + encodeURIComponent(env.MD_TENANT_ID) + '/oauth2/v2.0/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.MD_CLIENT_ID, client_secret: env.MD_CLIENT_SECRET, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' }).toString()
  });
  if (!tr.ok) throw new Error('تعذّر الحصول على رمز التطبيق: ' + tr.status + ' ' + (await tr.text()).slice(0, 300));
  const token = (await tr.json()).access_token;
  async function gx(method, path, body) {
    for (let i = 0; ; i++) {
      const r = await fetch(/^https:/.test(path) ? path : G + path, { method, headers: Object.assign({ Authorization: 'Bearer ' + token }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
      if ((r.status === 429 || r.status >= 503) && i < 3) { await new Promise(s => setTimeout(s, (+r.headers.get('Retry-After') || 2 ** i) * 1000)); continue; }
      const txt = await r.text();
      if (!r.ok) { let m = txt; try { m = JSON.parse(txt).error.message; } catch (e) { /* نص خام */ } const err = new Error(m || ('Graph ' + r.status)); err.status = r.status; throw err; }
      return txt ? JSON.parse(txt) : null;
    }
  }

  // قراءة القوائم كما يقرؤها المتصفح
  const u = new URL(env.MD_SITE_URL);
  const site = await gx('GET', '/sites/' + u.hostname + ':' + u.pathname.replace(/\/$/, ''));
  const lists = (await gx('GET', '/sites/' + site.id + '/lists?$select=id,displayName&$top=999')).value.filter(l => l.displayName.startsWith('MD_'));
  const data = {};
  for (const l of lists) {
    let url = '/sites/' + site.id + '/lists/' + l.id + '/items?$expand=fields&$top=999'; data[l.displayName] = [];
    while (url) { const r = await gx('GET', url); data[l.displayName].push(...r.value); url = r['@odata.nextLink'] || null; }
  }
  if (!data.MD_Settings) throw new Error('قوائم المنصة غير موجودة في الموقع؛ شغّل سكربت التهيئة');

  const { backend, app } = loadPlatform(env.MD_TEAMS_APP_ID);
  const A = backend._assemble(data);
  const S = A.S, df = app.defaults();
  S.settings = Object.assign({}, df.settings, S.settings);
  if (!S.units.length) S.units = df.units;
  app.setS(S);
  const lead = (S.settings.leadEmail || '').toLowerCase();

  const sent = [], failed = [];
  async function notify(email, activityType, text, sub) {
    const webUrl = backend.deepLink(sub || 'home');
    const payload = { topic: { source: 'text', value: 'منصة قسم الرياضيات', webUrl }, activityType, previewText: { content: text.slice(0, 150) }, templateParameters: [{ name: 'summary', value: text.slice(0, 400) }] };
    if (dryRun) { log('[تجربة] ' + email + ' ← ' + text); sent.push({ email, activityType, text, via: 'dry-run', payload }); return; }
    try {
      if (!env.MD_TEAMS_APP_ID) throw new Error('MD_TEAMS_APP_ID غير مضبوط');
      await gx('POST', '/users/' + encodeURIComponent(email) + '/teamwork/sendActivityNotification', payload);
      sent.push({ email, activityType, text, via: 'teams' });
    } catch (e) {
      // التطبيق غير مثبت للمستخدم أو غير مضبوط: بريد بديل إن وُجد مرسل
      if (env.MD_MAIL_SENDER) {
        try {
          await gx('POST', '/users/' + encodeURIComponent(env.MD_MAIL_SENDER) + '/sendMail', { message: { subject: activityType === 'weeklyPulse' ? 'نبض قسم الرياضيات' : 'تذكير منصة قسم الرياضيات', body: { contentType: 'Text', content: text + (webUrl ? '\n\n' + webUrl : '') }, toRecipients: [{ emailAddress: { address: email } }] }, saveToSentItems: false });
          sent.push({ email, activityType, text, via: 'mail' }); return;
        } catch (e2) { failed.push({ email, error: e.message + ' / ' + e2.message }); return; }
      }
      failed.push({ email, error: e.message });
    }
  }

  if (mode === 'daily') {
    for (const t of S.teachers) {
      if (!t.email) continue;
      const d = app.teacherDigest(t.id), text = app.digestText(d);
      if (text) await notify(t.email, 'dailyDigest', text, app.digestTarget(d));
    }
    if (lead) await notify(lead, 'dailyDigest', app.leadDigest().text, '');
  } else {
    const hook = env.MD_WEBHOOK_URL || S.settings.webhook || '';
    const card = app.adaptiveCard();
    if (hook) {
      if (dryRun) { log('[تجربة] بطاقة النبض ← القناة'); sent.push({ email: 'channel', activityType: 'weeklyPulse', via: 'dry-run', card }); }
      else {
        const r = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'message', attachments: [{ contentType: 'application/vnd.microsoft.card.adaptive', content: card }] }) });
        if (r.ok) sent.push({ email: 'channel', activityType: 'weeklyPulse', via: 'webhook' }); else failed.push({ email: 'channel', error: 'Workflow ' + r.status });
      }
    } else log('لا يوجد رابط Workflow للقناة (MD_WEBHOOK_URL)؛ يُرسل النبض للمعلم الأول فقط.');
    if (lead) await notify(lead, 'weeklyPulse', app.pulseText().split('\n').slice(0, 3).join(' '), '');
  }
  log(`أُرسل ${sent.length}، وفشل ${failed.length}` + (failed.length ? ': ' + failed.map(f => f.email + ' (' + f.error + ')').join('؛ ') : ''));
  return { sent, failed, skipped: false };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  run({ mode: a[0], dryRun: a.includes('--dry-run'), force: a.includes('--force') })
    .then(r => { if (r.failed.length && !r.sent.length) process.exit(2); })
    .catch(e => { console.error('خطأ: ' + e.message); process.exit(1); });
}
