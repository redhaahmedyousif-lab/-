/* اختبار بوابة الدخول (المرحلة 4): صفحة الدخول بمسارين، ومعالج الربط، ورابط الانضمام، والعرض التجريبي.
   محاكاة MSAL هنا ذات حالة: loginRedirect «يعود» من Microsoft بالحساب المحدد للسياق ثم يعيد تحميل الصفحة.
   التشغيل: node tests/math-department/gate.e2e.cjs */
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
const M = createMock({ LEAD, TEACHERS });
const J = JSON.stringify;
const CFG = { clientId: '11111111-2222-3333-4444-555555555555', tenantId: 'contoso.onmicrosoft.com', siteUrl: 'https://contoso.sharepoint.com/sites/MathDept' };

const msalStub = email => `
window.__ACCT=${J(email)};
window.msal={InteractionRequiredAuthError:class extends Error{},PublicClientApplication:class{
  constructor(c){this.c=c;localStorage.setItem('stub.cfg',JSON.stringify(c.auth))}async initialize(){}async handleRedirectPromise(){return null}
  _u(){return sessionStorage.getItem('stub.user')}
  getActiveAccount(){const u=this._u();return u?{username:u}:null}getAllAccounts(){const u=this._u();return u?[{username:u}]:[]}setActiveAccount(){}
  async acquireTokenSilent(r){return{accessToken:'tok:'+this._u()+':'+r.scopes.join(' ')}}async acquireTokenPopup(r){return this.acquireTokenSilent(r)}
  async loginRedirect(){localStorage.setItem('stub.logins',(+localStorage.getItem('stub.logins')||0)+1);sessionStorage.setItem('stub.user',window.__ACCT);setTimeout(()=>location.reload(),50)}
  async logoutRedirect(){sessionStorage.removeItem('stub.user');location.reload()}}};`;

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
  const all = [];
  async function ctxFor(email, cfg) {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    await ctx.addInitScript(msalStub(email));
    if (cfg) await ctx.addInitScript(`if(!localStorage.getItem('mathdept.m365'))localStorage.setItem('mathdept.m365',${J(J(cfg))})`);
    await ctx.route('https://graph.microsoft.com/**', async route => {
      const r = route.request(), who = (r.headers()['authorization'] || '').split(':')[1], body = r.postData() ? JSON.parse(r.postData()) : null;
      if (r.url().endsWith('/$batch')) return route.fulfill({ status: 200, contentType: 'application/json', body: J({ responses: body.requests.map(q => { const [status, b] = M.graph(q.method, q.url, q.body, who); return { id: q.id, status, body: b, headers: {} }; }) }) });
      const [status, b] = M.graph(r.method(), r.url(), body, who);
      return route.fulfill({ status, contentType: 'application/json', body: b == null ? '' : J(b) });
    });
    const page = await ctx.newPage(); const errs = []; all.push(errs);
    page.on('pageerror', e => errs.push(e.message));
    return { page, ctx };
  }
  const h2 = p => p.textContent('#main h2');
  const synced = p => p.waitForFunction(() => document.getElementById('conn').textContent.includes('متزامن'), null, { timeout: 15000 });
  const logins = p => p.evaluate(() => +localStorage.getItem('stub.logins') || 0);

  console.log('1) جهاز جديد والمنصة غير مربوطة');
  const A = await ctxFor(LEAD);
  await A.page.goto(BASE + 'index.html');
  ok((await h2(A.page)).includes('مرحبًا'), 'تظهر صفحة الدخول لا بيانات تجريبية');
  ok(await A.page.locator('.door').count() === 2 && !(await A.page.isVisible('#roleSel')), 'مساران: المعلم الأول والمعلم، دون محوّل الأدوار');
  ok((await A.page.textContent('#main')).includes('رابط الانضمام'), 'المعلم يُرشد إلى رابط الانضمام');

  console.log('2) معالج الربط');
  await A.page.click('a[href="#setup"]');
  await A.page.waitForFunction(() => document.querySelector('#main h2').textContent.includes('ربط المنصة'));
  const codes = await A.page.$$eval('.cp code', a => a.map(x => x.textContent));
  ok(codes.includes(BASE) && codes.includes(BASE + 'index.html') && codes.includes('brk-multihub://' + new URL(BASE).host), 'عناوين إعادة التوجيه محسوبة من رابط النشر الفعلي');
  await A.page.fill('#cId', 'not-a-guid'); await A.page.fill('#cTen', CFG.tenantId); await A.page.fill('#cSite', CFG.siteUrl);
  await A.page.click('[data-act=saveConn]');
  ok((await A.page.textContent('#toast')).includes('تحقق من القيم') && !(await A.page.evaluate(() => localStorage.getItem('mathdept.m365'))), 'القيم غير الصحيحة تُرفض ولا تُحفظ');
  await A.page.fill('#cId', CFG.clientId);
  await A.page.click('[data-act=saveConn]');
  await synced(A.page);
  ok(await logins(A.page) === 1, 'الحفظ يحوّل مباشرة إلى دخول Microsoft');
  const authCfg = await A.page.evaluate(() => JSON.parse(localStorage.getItem('stub.cfg')));
  ok(authCfg.clientId === CFG.clientId && authCfg.authority.includes(CFG.tenantId), 'MSAL يستخدم معرّف التطبيق والمستأجر المدخلين');
  ok((await A.page.textContent('#tabs')).includes('نبض القسم') && !(await A.page.evaluate(() => document.body.classList.contains('gated'))), 'المعلم الأول دخل إلى لوحة القسم');

  console.log('3) رابط الانضمام');
  await A.page.evaluate(() => location.hash = 'settings'); await A.page.waitForTimeout(300);
  const link = (await A.page.$$eval('.cp code', a => a.map(x => x.textContent))).find(x => x.includes('?join='));
  ok(!!link && link.startsWith(BASE + 'index.html?join='), 'الإعدادات تعرض رابط انضمام للمعلمين');
  ok(!!link && !/secret|token/i.test(Buffer.from(link.split('join=')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString()), 'الرابط لا يحمل أي سر');
  ok((await A.page.textContent('#main')).includes("clientId: '" + CFG.clientId + "'"), 'نص config.js جاهز للنسخ إلى GitHub');

  const Tc = await ctxFor(TEACHERS[0].email);
  await Tc.page.goto(link);
  ok((await h2(Tc.page)).includes('الانضمام') && (await Tc.page.textContent('#main')).includes('contoso.sharepoint.com/sites/MathDept'), 'المعلم يرى تأكيدًا يبيّن موقع القسم قبل المتابعة');
  ok(await logins(Tc.page) === 0, 'لا دخول قبل موافقة المعلم');
  await Tc.page.click('[data-act=joinOk]');
  await synced(Tc.page);
  ok(await logins(Tc.page) === 1 && !Tc.page.url().includes('join='), 'بنقرة واحدة: حُفظ الربط، وتم الدخول، وحُذف الرابط من العنوان');
  ok((await h2(Tc.page)).includes(TEACHERS[0].name.split(' ').slice(-1)[0]) && await Tc.page.isDisabled('#roleSel'), 'المعلم في مساحته الخاصة ولا يستطيع تبديل الدور');

  const Bad = await ctxFor(TEACHERS[1].email);
  await Bad.page.goto(BASE + 'index.html?join=' + Buffer.from(J({ c: CFG.clientId, t: 'evil', s: 'https://evil.example.com/sites/x' })).toString('base64url'));
  ok((await h2(Bad.page)).includes('غير صالح') && !(await Bad.page.evaluate(() => localStorage.getItem('mathdept.m365'))), 'رابط يشير إلى موقع خارج SharePoint يُرفض');

  console.log('4) الدخول من صفحة الدخول بعد الربط');
  const T2 = await ctxFor(TEACHERS[1].email, CFG);
  await T2.page.goto(BASE + 'index.html'); await T2.page.waitForSelector('[data-act=signIn]');
  ok(await T2.page.locator('.door [data-act=signIn]').count() === 2, 'زرا دخول المعلم الأول والمعلم مفعّلان');
  await T2.page.click('[data-act=signIn][data-id=lead]');
  await synced(T2.page); await T2.page.waitForTimeout(400);
  ok((await T2.page.textContent('#toast')).includes('بصفة معلم') && await T2.page.isDisabled('#roleSel'), 'من يختار «المعلم الأول» بحساب معلم تُفتح له مساحته مع توضيح');
  await T2.page.evaluate(() => location.hash = 'me-tasks');
  await T2.page.evaluate(() => window.MDBackend.signOut());
  await T2.page.waitForFunction(() => document.body.classList.contains('gated'));
  ok((await h2(T2.page)).includes('مرحبًا'), 'تسجيل الخروج يعيد إلى صفحة الدخول');

  const X = await ctxFor('outsider@other.example', CFG);
  await X.page.goto(BASE + 'index.html'); await X.page.waitForSelector('[data-act=signIn]'); await X.page.click('[data-act=signIn][data-id=teacher]');
  await X.page.waitForFunction(() => (document.querySelector('#main h2')||{textContent:''}).textContent.includes('تعذّر'));
  const xt = await X.page.textContent('#main');
  ok(xt.includes('ليس ضمن معلمي القسم') && xt.includes('outsider@other.example') && !(await X.page.textContent('#tabs')).trim(), 'حساب خارج القسم لا يرى شيئًا، ويُبلَّغ بوضوح بما يفعل');
  ok(await X.page.locator('[data-act=signOut]').count() === 1, 'ويمكنه الدخول بحساب آخر');

  console.log('5) العرض التجريبي');
  const D = await ctxFor(null);
  await D.page.goto(BASE + 'index.html');
  await D.page.click('[data-act=demo]');
  ok((await D.page.textContent('#tabs')).includes('نبض القسم') && await D.page.isVisible('#roleSel'), 'العرض التجريبي يفتح المنصة ببيانات نموذجية ومحوّل الأدوار');
  await D.page.reload();
  ok(!(await D.page.evaluate(() => document.body.classList.contains('gated'))), 'يبقى في العرض التجريبي بعد إعادة التحميل');
  await D.page.click('[data-act=exitDemo]');
  ok((await h2(D.page)).includes('مرحبًا'), 'زر «خروج» يعيد إلى صفحة الدخول');

  const errs = all.flat();
  ok(!errs.length, 'لا أخطاء JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await browser.close(); srv.close();
  console.log(`\n${pass} نجح، ${fail} فشل`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
