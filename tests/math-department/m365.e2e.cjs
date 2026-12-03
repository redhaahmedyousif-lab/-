/* اختبار شامل للمرحلة 2 دون مستأجر حقيقي:
   - خادم ملفات محلي يقدّم المنصة عبر http
   - محاكاة MSAL (حساب لكل سياق متصفح)
   - محاكاة Microsoft Graph و SharePoint بصلاحيات حقيقية الشكل:
     المعلم يقرأ القوائم العامة، ولا يرى قوائم زيارات زملائه، ولا يقرأ من MD_Updates إلا ما أنشأه، ولا يكتب إلا في MD_Updates.
   التشغيل: node tests/math-department/m365.e2e.cjs */
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../public/math-department');
const LEAD = 'lead.math@school.example';
const TEACHERS = [
  { id: 't1', name: 'أ. خالد الحارثي', email: 'khalid.h@school.example', sections: [['12', '12/1']] },
  { id: 't2', name: 'أ. سعيد البلوشي', email: 'saeed.b@school.example', sections: [['11', '11/1']] },
  { id: 't3', name: 'أ. محمد الكندي', email: 'mohammed.k@school.example', sections: [['10', '10/1']] }
];

/* ---------- SharePoint وهمي ---------- */
let seq = 1, clock = Date.parse('2026-12-03T08:00:00Z');
const now = () => new Date(clock += 1000).toISOString();
const lists = {}; // name -> { id, items: [], perms: (email, op) => bool }
const mail = [], events = [], channel = [];
function addList(name, perms) { lists[name] = { id: 'L' + (seq++), name, items: [], perms }; }
const isLead = e => e === LEAD;
const isTeacher = e => TEACHERS.some(t => t.email === e);
const pubRead = (e, op) => op === 'read' ? (isLead(e) || isTeacher(e)) : isLead(e);
['MD_Settings', 'MD_Teachers', 'MD_Tasks', 'MD_Assessments', 'MD_Board'].forEach(n => addList(n, pubRead));
addList('MD_Updates', (e, op) => isLead(e) || isTeacher(e)); // + أمان على مستوى العنصر أدناه
TEACHERS.forEach(t => addList('MD_Visits_' + t.id, (e, op) => isLead(e) || (op === 'read' && e === t.email)));
function addItem(list, fields, author) { const it = { id: String(seq++), fields: Object.assign({ id: String(seq) }, fields), createdBy: { user: { email: author, displayName: author } }, createdDateTime: now() }; lists[list].items.push(it); return it; }
addItem('MD_Settings', { Title: 'settings', Data: JSON.stringify({ settings: { leadEmail: LEAD } }) }, LEAD);
TEACHERS.forEach(t => addItem('MD_Teachers', { Title: t.id, Email: t.email, Data: JSON.stringify({ name: t.name, periods: 18, sections: t.sections, committees: [] }) }, LEAD));
const byId = id => Object.values(lists).find(l => l.id === id);
const visibleItems = (l, e) => l.name === 'MD_Updates' && !isLead(e) ? l.items.filter(i => i.createdBy.user.email === e) : l.items;

function graph(method, url, body, email) {
  const u = new URL(url, 'https://graph.microsoft.com/v1.0/');
  const p = decodeURIComponent(u.pathname.replace(/^\/v1\.0/, ''));
  let m;
  if (method === 'GET' && p.startsWith('/sites/') && p.includes(':')) return [200, { id: 'site1' }];
  if (method === 'GET' && p === '/me') return [200, { mail: email, userPrincipalName: email, displayName: email.split('@')[0] }];
  if (method === 'GET' && p === '/sites/site1/lists') return [200, { value: Object.values(lists).filter(l => l.perms(email, 'read')).map(l => ({ id: l.id, displayName: l.name })) }];
  if ((m = p.match(/^\/sites\/site1\/lists\/([^/]+)\/items$/))) {
    const l = byId(m[1]); if (!l) return [404, { error: { message: 'no list' } }];
    if (method === 'GET') return l.perms(email, 'read') ? [200, { value: visibleItems(l, email) }] : [403, { error: { message: 'Access denied' } }];
    if (method === 'POST') { if (!l.perms(email, 'write')) return [403, { error: { message: 'Access denied' } }]; return [201, addItem(l.name, body.fields, email)]; }
  }
  if ((m = p.match(/^\/sites\/site1\/lists\/([^/]+)\/items\/([^/]+)(\/fields)?$/))) {
    const l = byId(m[1]); const it = l && l.items.find(i => i.id === m[2]);
    if (!it) return [404, { error: { message: 'no item' } }];
    const own = it.createdBy.user.email === email;
    if (!l.perms(email, 'write') || (l.name === 'MD_Updates' && !isLead(email) && !own)) return [403, { error: { message: 'Access denied' } }];
    if (method === 'PATCH') { Object.assign(it.fields, body); return [200, it.fields]; }
    if (method === 'DELETE') { l.items.splice(l.items.indexOf(it), 1); return [204, null]; }
  }
  if (method === 'POST' && p === '/me/sendMail') { mail.push({ from: email, body }); return [202, null]; }
  if (method === 'POST' && p === '/me/events') { const ev = Object.assign({ id: 'ev' + (seq++), organizer: email }, body); events.push(ev); return [201, ev]; }
  if (method === 'DELETE' && p.startsWith('/me/events/')) { const i = events.findIndex(e => e.id === p.split('/').pop()); if (i >= 0) events.splice(i, 1); return [204, null]; }
  if (method === 'POST' && /^\/teams\/[^/]+\/channels\/[^/]+\/messages$/.test(p)) { channel.push({ from: email, body }); return [201, { id: 'm1' }]; }
  return [400, { error: { message: 'mock: unsupported ' + method + ' ' + p } }];
}

/* ---------- MSAL وهمي ---------- */
const msalStub = email => `
window.__USER=${JSON.stringify(email)};
window.msal={InteractionRequiredAuthError:class extends Error{},PublicClientApplication:class{
  constructor(c){this.c=c}async initialize(){}async handleRedirectPromise(){return null}
  getActiveAccount(){return window.__USER?{username:window.__USER}:null}getAllAccounts(){return window.__USER?[{username:window.__USER}]:[]}setActiveAccount(){}
  async acquireTokenSilent(r){return{accessToken:'tok:'+window.__USER+':'+r.scopes.join(' ')}}async acquireTokenPopup(r){return this.acquireTokenSilent(r)}
  async loginRedirect(){window.__LOGIN=1}async logoutRedirect(){}}};
localStorage.setItem('mathdept.m365',JSON.stringify({clientId:'00000000-0000-0000-0000-000000000000',tenantId:'contoso.onmicrosoft.com',siteUrl:'https://contoso.sharepoint.com/sites/MathDept',channelLink:'https://teams.microsoft.com/l/channel/19%3Aabc%40thread.tacv2/Math?groupId=g-123&tenantId=x'}));`;

/* ---------- التشغيل ---------- */
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } };

(async () => {
  const srv = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  }).listen(0);
  const URL0 = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  const browser = await chromium.launch();
  async function open(email, local) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(msalStub(email));
    if (local) await ctx.addInitScript(`localStorage.setItem('mathdept.v1',${JSON.stringify(JSON.stringify(local))})`);
    const errs = [];
    await ctx.route('https://graph.microsoft.com/**', async route => {
      const r = route.request(), auth = r.headers()['authorization'] || '', who = auth.split(':')[1];
      const body = r.postData() ? JSON.parse(r.postData()) : null;
      if (r.url().endsWith('/$batch')) {
        const responses = body.requests.map(q => { const [status, b] = graph(q.method, q.url, q.body, who); return { id: q.id, status, body: b, headers: {} }; });
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ responses }) });
      }
      const [status, b] = graph(r.method(), r.url(), body, who);
      return route.fulfill({ status, contentType: 'application/json', body: b == null ? '' : JSON.stringify(b) });
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(e.message));
    await page.goto(URL0);
    await page.waitForFunction(() => /متزامن|غير مسجّل/.test(document.getElementById('conn').textContent) || /تعذّر|غير مسجّل في/.test(document.body.textContent), null, { timeout: 15000 });
    return { page, ctx, errs };
  }
  const synced = page => page.waitForFunction(() => document.getElementById('conn').textContent.includes('متزامن'), null, { timeout: 15000 }).catch(async e => { console.log('    [conn]', await page.evaluate(async () => { const b = window.MDBackend; const s0 = b.state; let r; try { await b.syncNow(); r = b.state + ' ' + b.error; } catch (e) { r = 'THROW ' + e.message; } return s0 + ' -> ' + r; })); throw e; });
  const settle = async page => { await page.waitForTimeout(900); await synced(page); };
  const items = n => lists[n].items.map(i => i.fields);

  console.log('1) دخول المعلم الأول على موقع جديد');
  const L = await open(LEAD);
  await settle(L.page);
  const st0 = JSON.parse(items('MD_Settings')[0].Data);
  ok(st0.units && st0.units.length === 16, 'كُتبت الوحدات الافتراضية إلى MD_Settings عند أول دخول');
  ok((await L.page.textContent('h2')).length > 5, 'لوحة النبض تعمل من بيانات SharePoint');

  console.log('2) المعلم الأول يُسند تكليفًا ويجدول زيارة');
  await L.page.evaluate(() => location.hash = 'tasks');
  await L.page.click('[data-act=newTask]');
  await L.page.fill('#tkTitle', 'تحليل نتائج اختبار المتجهات');
  await L.page.click('#tkAs [data-id=t1]'); await L.page.click('#tkAs [data-id=t2]');
  await L.page.click('[data-act=saveTask]');
  await settle(L.page);
  const task = JSON.parse(items('MD_Tasks')[0].Data);
  ok(items('MD_Tasks').length === 1 && task.assignees.join() === 't1,t2', 'التكليف محفوظ في MD_Tasks ومسند لمعلمين');
  await L.page.evaluate(() => location.hash = 'visits');
  await L.page.click('[data-act=newVisit]');
  await L.page.selectOption('#vT', 't1');
  await L.page.click('[data-act=saveVisit]');
  await settle(L.page);
  ok(items('MD_Visits_t1').length === 1, 'الزيارة في قائمة زيارات المعلم المعني فقط');
  ok(events.length === 1 && events[0].attendees[0].emailAddress.address === TEACHERS[0].email && events[0].reminderMinutesBeforeStart === 30, 'أُنشئ حدث تقويم Outlook بدعوة المعلم وتذكير 30 دقيقة');
  await L.page.click('#dlgF [data-act=close]');
  await L.page.click('[data-act=recordVisit]');
  await L.page.click('[data-act=score][data-id="3|1"]');
  await L.page.click('[data-act=genFb]');
  await L.page.click('[data-act=saveRec]');
  await settle(L.page);
  const v1 = JSON.parse(items('MD_Visits_t1')[0].Data);
  ok(v1.status === 'done' && v1.scores[3] === 1 && v1.feedback.includes('أولويتان'), 'تسجيل الزيارة والملاحظات محفوظ');

  console.log('3) المعلم t1 يحدّث من حسابه');
  const A = await open(TEACHERS[0].email);
  await synced(A.page);
  ok((await A.page.textContent('h2')).includes('خالد'), 'المعلم يرى مساحته فقط باسمه');
  ok(await A.page.$eval('#roleSel', e => e.disabled), 'لا يستطيع المعلم التبديل إلى لوحة المعلم الأول');
  ok((await A.page.textContent('#main')).includes('تحليل نتائج اختبار المتجهات'), 'يرى التكليف المسند إليه');
  await A.page.click(`[data-act=openTask][data-id="${task.id}"]`);
  await A.page.fill('#rpT', 'أنهيت التحليل، والتقرير على OneDrive');
  await A.page.click('[data-act=addReply]');
  await A.page.fill('#atN', 'تقرير التحليل'); await A.page.fill('#atU', 'https://contoso.sharepoint.com/report.xlsx');
  await A.page.click('[data-act=addAtt]');
  await A.page.click('#dlgF [data-act=close]');
  await A.page.click(`[data-act=setSt][data-id="${task.id}|t1|done"]`);
  await A.page.fill(`#rf-${v1.id}`, 'سأضيف مهمة تفكير عليا في كل حصة');
  await A.page.click(`[data-act=ack][data-id="${v1.id}"]`);
  await A.page.$eval('[data-chg=setProg]', el => { el.value = '55'; el.dispatchEvent(new Event('change', { bubbles: true })); });
  await settle(A.page);
  const up = lists.MD_Updates.items.filter(i => i.createdBy.user.email === TEACHERS[0].email).map(i => i.fields.Title);
  ok(['st', 'reply', 'att', 'ack', 'prog'].every(k => up.includes(k)), 'أحداث المعلم (الحالة، الرد، المرفق، الاطلاع، المنهج) في MD_Updates باسمه: ' + [...new Set(up)].join('،'));
  ok(JSON.parse(items('MD_Tasks')[0].Data).assignees.length === 2 && lists.MD_Tasks.items.every(i => i.createdBy.user.email === LEAD), 'المعلم لم يكتب في MD_Tasks');

  console.log('4) الخصوصية والتحقق من الكاتب');
  const Bt = await open(TEACHERS[1].email);
  await synced(Bt.page);
  const bText = await Bt.page.textContent('#main');
  ok(!bText.includes('سأضيف مهمة تفكير') && !bText.includes(v1.unit + ' ·'), 'المعلم t2 لا يرى زيارة t1 ولا تأمله');
  const bView = await Bt.page.evaluate(() => { const c = [...document.querySelectorAll('.tcard')].find(x => x.textContent.includes('تحليل نتائج')); return c ? c.querySelector('.pill').textContent : ''; });
  ok(bView === 'جديدة', 'حالة t1 لا تظهر لـ t2 (MD_Updates لكل معلم ما أنشأه فقط)');
  addItem('MD_Updates', { Title: 'st', Ref: task.id, Data: JSON.stringify({ tid: 't1', s: 'new', p: 0 }) }, TEACHERS[1].email); // محاولة تزوير
  await L.page.click('[data-act=refreshNow]');
  await L.page.waitForTimeout(1200);
  const leadState = await L.page.evaluate(() => document.querySelector('#main').textContent);
  await L.page.evaluate(() => location.hash = 'tasks'); await L.page.waitForTimeout(200);
  await L.page.click(`[data-act=openTask][data-id="${task.id}"]`);
  const dlg = await L.page.textContent('#dlgB');
  ok(dlg.includes('أنهيت التحليل') && dlg.includes('تقرير التحليل'), 'المعلم الأول يرى رد t1 ومرفقه');
  ok(/أ\. خالد الحارثي\s*منجزة/.test(dlg), 'تُطبَّق حالة t1 «منجزة»، ويُرفض حدث t2 المزوَّر باسم t1');

  console.log('5) تجاوز المعلم الأول لحالة معلم، والبريد، وقناة Teams');
  await L.page.click(`[data-act=setSt][data-id="${task.id}|t2|review"]`);
  await L.page.click('#dlgF [data-act=close]');
  await settle(L.page);
  ok(JSON.parse(items('MD_Tasks')[0].Data).ov.t2.s === 'review', 'التجاوز محفوظ داخل التكليف بختم زمني');
  await Bt.page.click('[data-act=refreshNow]'); await Bt.page.waitForTimeout(1200);
  ok((await Bt.page.textContent('#main')).includes('بانتظار المراجعة'), 't2 يرى الحالة التي عدّلها المعلم الأول');
  await L.page.evaluate(() => location.hash = 'pulse'); await L.page.waitForTimeout(200);
  await L.page.click('[data-act=sharePulse]');
  await L.page.click('[data-act=mailNow]');
  await L.page.waitForTimeout(500);
  ok(mail.length === 1 && mail[0].body.message.toRecipients.length === 3, 'أُرسل نبض القسم بالبريد عبر Graph إلى المعلمين الثلاثة');
  await L.page.click('[data-act=sendTeams]');
  await L.page.waitForTimeout(500);
  ok(channel.length === 1 && channel[0].body.attachments[0].contentType.includes('adaptive'), 'نُشرت بطاقة Adaptive Card في قناة Teams عبر Graph');

  console.log('6) رفع بيانات المرحلة 1');
  const before = items('MD_Tasks').length;
  // بيانات محلية حقيقية من المرحلة 1: فتح المنصة من ملف محلي وحفظ الإعدادات
  const lctx = await browser.newContext(); const lp = await lctx.newPage();
  await lp.goto('file://' + ROOT + '/index.html'); await lp.evaluate(() => location.hash = 'settings'); await lp.waitForTimeout(300);
  await lp.click('[data-act=saveSettings]');
  const localData = JSON.parse(await lp.evaluate(() => localStorage.getItem('mathdept.v1')));
  await lctx.close();
  const M = await open(LEAD, localData);
  await synced(M.page);
  await M.page.evaluate(() => location.hash = 'settings'); await M.page.waitForTimeout(200);
  await M.page.click('[data-act=migrate]');
  const mtxt = await M.page.textContent('#dlgB');
  ok(mtxt.includes('3 من 6'), 'مطابقة المعلمين بالبريد: 3 من 6، والبقية مذكورون بالاسم');
  await M.page.click('[data-act=migrateOk]');
  await settle(M.page);
  ok(items('MD_Tasks').length > before, 'رُفعت تكليفات المرحلة 1 إلى SharePoint (' + (items('MD_Tasks').length - before) + ')');
  ok(items('MD_Visits_t3').length > 0 && items('MD_Assessments').length > 0, 'رُفعت الزيارات إلى قائمة المعلم المعني ورُفعت الاختبارات');

  const allErrs = [...L.errs, ...A.errs, ...Bt.errs, ...M.errs];
  ok(allErrs.length === 0, 'لا أخطاء JavaScript' + (allErrs.length ? ': ' + allErrs.join(' | ') : ''));
  await browser.close(); srv.close();
  console.log(`\n${pass} نجح، ${fail} فشل`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
