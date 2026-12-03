/* اختبار تبويب Teams: سياق Teams، المصادقة المتداخلة (NAA) بلا إعادة توجيه، السمة، الرابط العميق، وصفحة إعداد تبويب القناة.
   التشغيل: node tests/math-department/teams.e2e.cjs */
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createMock } = require('./graph-mock.cjs');

const ROOT = path.resolve(__dirname, '../../public/math-department');
const LEAD = 'lead.math@school.example';
const TEACHERS = [
  { id: 't1', name: 'أ. خالد الحارثي', email: 'khalid.h@school.example', sections: [['12', '12/1']] },
  { id: 't2', name: 'أ. سعيد البلوشي', email: 'saeed.b@school.example', sections: [['11', '11/1']] }
];
const APP = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const M = createMock({ LEAD, TEACHERS });
const J = JSON.stringify;
const pad = n => String(n).padStart(2, '0');
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
M.addItem('MD_Tasks', { Title: 'kT', Data: J({ id: 'kT', title: 'تحليل نتائج اختبار المصفوفات', type: 'تقرير', due: day(2), pri: 'عالٍ', w: 2, notes: 'يُرفق التحليل على OneDrive', created: day(-3), assignees: ['t1'], ov: {}, hidden: [], replies: [], att: [] }) }, LEAD);

const teamsStub = (email, sub, theme) => `
window.__CALLS=[];
window.microsoftTeams={app:{initialize:async()=>{},getContext:async()=>({app:{theme:${J(theme)}},page:{subPageId:${J(sub)}},user:{loginHint:${J(email)}}}),registerOnThemeChangeHandler:h=>{window.__themeH=h}},
 nestedAppAuth:{isNAAChannelRecommended:()=>true},
 pages:{config:{registerOnSaveHandler:h=>{window.__saveH=h},setValidityState:v=>{window.__valid=v},setConfig:async c=>{window.__cfg=c}}}};
window.msal={InteractionRequiredAuthError:class extends Error{},
 PublicClientApplication:class{constructor(){window.__CALLS.push('redirect-pca')}async initialize(){}async handleRedirectPromise(){return null}getActiveAccount(){return null}getAllAccounts(){return[]}async loginRedirect(){window.__CALLS.push('loginRedirect')}},
 createNestablePublicClientApplication:async c=>{window.__CALLS.push('naa');return{getActiveAccount:()=>null,getAllAccounts:()=>[],
  ssoSilent:async r=>{window.__CALLS.push('ssoSilent:'+r.loginHint);return{account:{username:r.loginHint}}},setActiveAccount(){},
  acquireTokenSilent:async r=>({accessToken:'tok:'+${J(email)}+':'+r.scopes.join(' ')}),acquireTokenPopup:async r=>({accessToken:'tok:'+${J(email)}+':x',account:{}})}}};
localStorage.setItem('mathdept.m365',JSON.stringify({clientId:'11111111-2222-3333-4444-555555555555',tenantId:'contoso.onmicrosoft.com',siteUrl:'https://contoso.sharepoint.com/sites/MathDept',teamsAppId:${J(APP)}}));`;

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } };

(async () => {
  const srv = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  }).listen(0);
  const BASE = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch();
  async function open(email, sub, theme, page0 = 'index.html?inTeams=1') {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 800 } });
    await ctx.addInitScript(teamsStub(email, sub, theme));
    // مكتبة Teams الحقيقية لا تعمل خارج Teams: يُستبدل ملفها بالمحاكاة نفسها
    await ctx.route('**/vendor/MicrosoftTeams-2.59.0.min.js', r => r.fulfill({ contentType: 'text/javascript', body: '/* stub */' }));
    await ctx.route('https://graph.microsoft.com/**', async route => {
      const r = route.request(), who = (r.headers()['authorization'] || '').split(':')[1], body = r.postData() ? JSON.parse(r.postData()) : null;
      if (r.url().endsWith('/$batch')) return route.fulfill({ status: 200, contentType: 'application/json', body: J({ responses: body.requests.map(q => { const [status, b] = M.graph(q.method, q.url, q.body, who); return { id: q.id, status, body: b, headers: {} }; }) }) });
      const [status, b] = M.graph(r.method(), r.url(), body, who);
      return route.fulfill({ status, contentType: 'application/json', body: b == null ? '' : J(b) });
    });
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.goto(BASE + page0);
    return { page, ctx, errs };
  }
  const synced = p => p.waitForFunction(() => document.getElementById('conn').textContent.includes('متزامن'), null, { timeout: 15000 });

  console.log('1) المعلم يفتح إشعارًا يقود إلى تكليف');
  const A = await open(TEACHERS[0].email, 'task:kT', 'dark');
  await synced(A.page);
  const calls = await A.page.evaluate(() => window.__CALLS);
  ok(calls.includes('naa') && calls.includes('ssoSilent:' + TEACHERS[0].email), 'تسجيل دخول صامت بحساب Teams عبر NAA');
  ok(!calls.includes('redirect-pca') && !calls.includes('loginRedirect'), 'لا إعادة توجيه ولا شاشة تسجيل دخول داخل Teams');
  ok(await A.page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'سمة Teams الداكنة مطبقة');
  ok(await A.page.evaluate(() => document.getElementById('dlg').open) && (await A.page.textContent('#dlgT')).includes('تحليل نتائج اختبار المصفوفات'), 'الرابط العميق فتح التكليف نفسه مباشرة');
  ok((await A.page.textContent('#dlgF')).includes('نسخ رابط Teams'), 'زر نسخ رابط Teams للتكليف متاح');
  await A.page.evaluate(() => window.__themeH('default'));
  ok(await A.page.evaluate(() => document.documentElement.dataset.theme) === 'light', 'تغيير سمة Teams ينعكس فورًا');
  await A.page.click('#dlg [data-act=setSt][data-id="kT|t1|doing"]');
  await A.page.waitForTimeout(900); await synced(A.page);
  ok(M.lists.MD_Updates.items.some(i => i.fields.Title === 'st' && i.createdBy.user.email === TEACHERS[0].email), 'التحديث من داخل Teams يُحفظ في SharePoint باسم المعلم');

  console.log('2) المعلم الأول في تبويب القناة');
  const L = await open(LEAD, '', 'contrast', 'index.html?inTeams=1#pulse');
  await synced(L.page);
  ok((await L.page.textContent('h2')).includes('أنجز') || (await L.page.textContent('h2')).includes('القسم'), 'لوحة نبض القسم تعمل داخل التبويب');
  ok(await L.page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'سمة التباين العالي تُعرض بالنمط الداكن');
  await L.page.evaluate(() => location.hash = 'settings'); await L.page.waitForTimeout(200);
  ok(!(await L.page.textContent('#main')).includes('تسجيل الخروج'), 'لا زر تسجيل خروج داخل Teams (الهوية يديرها Teams)');

  console.log('3) صفحة إعداد تبويب القناة');
  const C = await open(LEAD, '', 'default', 'teams-config.html');
  await C.page.waitForFunction(() => window.__valid === true && window.__saveH);
  await C.page.check('input[value=tasks]');
  await C.page.evaluate(() => new Promise(res => window.__saveH({ notifySuccess: res, notifyFailure: res })));
  const cfg = await C.page.evaluate(() => window.__cfg);
  ok(cfg && cfg.contentUrl === BASE + 'index.html?inTeams=1#tasks' && cfg.entityId === 'mathdept-tasks' && cfg.suggestedDisplayName === 'متابعات القسم', 'إعداد التبويب يحفظ الرابط والاسم المختارين');

  const errs = [...A.errs, ...L.errs, ...C.errs];
  ok(!errs.length, 'لا أخطاء JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await browser.close(); srv.close();
  console.log(`\n${pass} نجح، ${fail} فشل`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
