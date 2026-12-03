/* طبقة Microsoft 365 للمنصة (المرحلة 2)
   - تسجيل الدخول بحساب المدرسة عبر MSAL (تدفق Authorization Code + PKCE لتطبيق الصفحة الواحدة)
   - التخزين في قوائم SharePoint عبر Microsoft Graph
   - الصلاحيات تفرضها SharePoint نفسها: الصلاحية المفوّضة Sites.ReadWrite.All لا تتجاوز صلاحيات المستخدم في الموقع

   نموذج البيانات:
   MD_Settings     عنصر واحد: الإعدادات والوحدات ومؤشرات عامة          (المعلم الأول يكتب، الجميع يقرأ)
   MD_Teachers     معلم لكل عنصر                                        (المعلم الأول يكتب، الجميع يقرأ)
   MD_Tasks        تكليف لكل عنصر مع ردود المعلم الأول ومرفقاته           (المعلم الأول يكتب، الجميع يقرأ)
   MD_Assessments  اختبار لكل عنصر                                      (المعلم الأول يكتب، الجميع يقرأ)
   MD_Board        إعلانات وموارد                                       (المعلم الأول يكتب، الجميع يقرأ)
   MD_Visits_<id>  زيارات معلم واحد                                     (المعلم الأول يكتب، المعلم المعني وحده يقرأ)
   MD_Updates      سجل أحداث إلحاقي: الحالة، الإنجاز، الردود، المرفقات، تقدم المنهج، الاطلاع والتأمل
                   (أمان على مستوى العنصر: كل معلم يقرأ ويعدّل ما أنشأه فقط، والمعلم الأول يقرأ الكل)
   كل حدث يُتحقق من كاتبه (createdBy الذي تختمه SharePoint) قبل تطبيقه، فلا يستطيع معلم تحديث حالة زميله. */
window.MDBackend = (() => {
  'use strict';
  const G = 'https://graph.microsoft.com/v1.0';
  const CK = 'mathdept.m365';
  const BASE_SCOPES = ['User.Read', 'Sites.ReadWrite.All'];
  const REQUIRED = ['MD_Settings', 'MD_Teachers', 'MD_Tasks', 'MD_Assessments', 'MD_Board', 'MD_Updates'];
  const J = o => JSON.stringify(o);
  const P = s => { try { return JSON.parse(s || 'null'); } catch (e) { return null; } };
  const lc = s => String(s || '').trim().toLowerCase();
  const pad = n => String(n).padStart(2, '0');
  const stamp = ms => { const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };

  let app = null;            // { getS, setS, render, defaults, publicStats, toast }
  let pca = null, account = null, me = null;
  let siteId = null, lists = {}, ids = {}, baseP = null;
  let state = 'local', error = '', isLead = false, myTid = null;
  let timer = null, running = null, again = false, poll = null;
  // داخل Teams: يضيف البيان inTeams=1 إلى رابط التبويب
  const inTeams = /[?&]inTeams=1(&|$)/.test(location.search);
  let teamsCtx = null;

  function cfg() {
    let local = {};
    try { local = JSON.parse(localStorage.getItem(CK) || '{}'); } catch (e) { /* لا شيء */ }
    const c = Object.assign({ clientId: '', tenantId: '', siteUrl: '', channelLink: '', teamsAppId: '' }, window.MD_CONFIG || {});
    for (const k of Object.keys(local)) if (local[k]) c[k] = local[k];
    return c;
  }
  const configured = () => { const c = cfg(); return !!(c.clientId && c.siteUrl); };
  function saveCfg(c) { try { localStorage.setItem(CK, J(c)); } catch (e) { /* لا شيء */ } }
  /* ---------- رابط الانضمام (المرحلة 4): يحمل إعدادات الربط غير السرية ليدخل المعلم بنقرة ---------- */
  const GUIDRX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function validCfg(c) {
    return GUIDRX.test(c.clientId || '') && /^[\w.-]{3,100}$/.test(c.tenantId || '') &&
      /^https:\/\/[a-z0-9-]+\.sharepoint\.com\/(sites|teams)\/[^?#]+$/i.test(c.siteUrl || '') &&
      (!c.channelLink || /^https:\/\/teams\.microsoft\.com\//.test(c.channelLink)) && (!c.teamsAppId || GUIDRX.test(c.teamsAppId));
  }
  const b64e = t => btoa(unescape(encodeURIComponent(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = t => decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/'))));
  const appBase = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  function joinLink(c) {
    c = c || cfg();
    const o = { c: c.clientId, t: c.tenantId, s: c.siteUrl };
    if (c.channelLink) o.h = c.channelLink;
    if (c.teamsAppId) o.a = c.teamsAppId;
    return appBase() + 'index.html?join=' + b64e(J(o));
  }
  function joinOffer() {
    const m = /[?&]join=([\w-]+)/.exec(location.search);
    if (!m) return null;
    let o;
    try { o = JSON.parse(b64d(m[1])); } catch (e) { return { invalid: true }; }
    const c = { clientId: o.c || '', tenantId: o.t || '', siteUrl: String(o.s || '').replace(/\/$/, ''), channelLink: o.h || '', teamsAppId: o.a || '' };
    if (!validCfg(c)) return { invalid: true };
    const cur = cfg();
    c.same = cur.clientId === c.clientId && cur.siteUrl.replace(/\/$/, '') === c.siteUrl;
    return c;
  }
  function dropJoin() {
    const q = location.search.replace(/([?&])join=[\w-]+&?/, '$1').replace(/[?&]$/, '');
    history.replaceState(null, '', location.pathname + q + location.hash);
  }
  function acceptJoin(c) { saveCfg({ clientId: c.clientId, tenantId: c.tenantId, siteUrl: c.siteUrl, channelLink: c.channelLink, teamsAppId: c.teamsAppId }); dropJoin(); }

  function setState(s, e) { state = s; error = e || ''; if (app) app.status(); }

  /* ---------- المصادقة ---------- */
  function loadMsal() {
    if (window.msal) return Promise.resolve();
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'vendor/msal-browser-3.28.1.min.js';
      s.onload = res; s.onerror = () => rej(new Error('تعذّر تحميل مكتبة تسجيل الدخول'));
      document.head.append(s);
    });
  }
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('تعذّر تحميل ' + src)); document.head.append(s); });
  }
  /* Teams: تهيئة SDK، قراءة السياق (المستخدم، السمة، الصفحة الفرعية المطلوبة) ومتابعة تغيير السمة */
  async function initTeams() {
    if (!window.microsoftTeams) await loadScript('vendor/MicrosoftTeams-2.59.0.min.js');
    const T = window.microsoftTeams;
    await T.app.initialize();
    teamsCtx = await T.app.getContext();
    if (app && app.theme) { app.theme(teamsCtx.app && teamsCtx.app.theme); T.app.registerOnThemeChangeHandler(t => app.theme(t)); }
    return teamsCtx;
  }
  /* داخل Teams: مصادقة التطبيقات المتداخلة (NAA) بحساب Teams نفسه، بلا إعادة توجيه ولا تسجيل دخول ثانٍ */
  async function initTeamsAuth() {
    const c = cfg(), T = window.microsoftTeams;
    if (!(T.nestedAppAuth && T.nestedAppAuth.isNAAChannelRecommended && T.nestedAppAuth.isNAAChannelRecommended()))
      throw new Error('نسخة Teams هذه لا تدعم تسجيل الدخول المدمج. حدّث Teams أو افتح المنصة في المتصفح.');
    await loadMsal();
    pca = await window.msal.createNestablePublicClientApplication({ auth: { clientId: c.clientId, authority: 'https://login.microsoftonline.com/' + (c.tenantId || 'organizations') } });
    account = pca.getActiveAccount() || pca.getAllAccounts()[0] || null;
    if (!account) {
      try { const r = await pca.ssoSilent({ scopes: BASE_SCOPES, loginHint: teamsCtx && teamsCtx.user && teamsCtx.user.loginHint }); account = r.account; }
      catch (e) { account = null; }
    }
    if (account) pca.setActiveAccount(account);
    return !!account;
  }
  async function initAuth() {
    if (inTeams) { if (!teamsCtx) await initTeams(); return initTeamsAuth(); }
    if (!/^https?:$/.test(location.protocol)) throw new Error('الاتصال بـ Microsoft 365 يتطلب فتح المنصة من رابط https وليس من ملف محلي');
    const c = cfg();
    await loadMsal();
    pca = new window.msal.PublicClientApplication({
      auth: { clientId: c.clientId, authority: 'https://login.microsoftonline.com/' + (c.tenantId || 'organizations'), redirectUri: location.origin + location.pathname, navigateToLoginRequestUrl: false },
      cache: { cacheLocation: 'localStorage' }
    });
    if (pca.initialize) await pca.initialize();
    const r = await pca.handleRedirectPromise();
    account = (r && r.account) || pca.getActiveAccount() || pca.getAllAccounts()[0] || null;
    if (account) pca.setActiveAccount(account);
    return !!account;
  }
  async function token(scopes) {
    try {
      return (await pca.acquireTokenSilent({ scopes, account })).accessToken;
    } catch (e) {
      if (!(e instanceof window.msal.InteractionRequiredAuthError)) throw e;
      try { return (await pca.acquireTokenPopup({ scopes, account })).accessToken; }
      catch (e2) { await pca.acquireTokenRedirect({ scopes, account }); throw e2; }
    }
  }

  /* ---------- Graph ---------- */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function gx(method, path, body, scopes) {
    const url = /^https:/.test(path) ? path : G + path;
    for (let i = 0; ; i++) {
      const t = await token(scopes || BASE_SCOPES);
      const r = await fetch(url, { method, headers: Object.assign({ Authorization: 'Bearer ' + t }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? J(body) : undefined });
      if ((r.status === 429 || r.status === 503 || r.status === 504) && i < 3) { await wait((+r.headers.get('Retry-After') || 2 ** i) * 1000); continue; }
      if (!r.ok) { let m = ''; try { m = (await r.json()).error.message; } catch (e) { /* لا شيء */ } const err = new Error(m || ('Graph ' + r.status)); err.status = r.status; throw err; }
      const txt = await r.text(); // sendMail يعيد 202 بجسم فارغ
      return txt ? JSON.parse(txt) : null;
    }
  }
  async function batch(reqs) {
    const out = [];
    for (let i = 0; i < reqs.length; i += 20) {
      const chunk = reqs.slice(i, i + 20).map((r, j) => ({ id: String(j), method: r.method, url: r.url, headers: r.body ? { 'Content-Type': 'application/json' } : undefined, body: r.body }));
      let res;
      for (let k = 0; ; k++) {
        res = await gx('POST', '/$batch', { requests: chunk });
        const thr = res.responses.filter(x => x.status === 429);
        if (!thr.length || k >= 3) break;
        await wait((+(thr[0].headers && thr[0].headers['Retry-After']) || 2 ** k) * 1000);
        const keep = new Set(thr.map(x => x.id));
        const done = res.responses.filter(x => !keep.has(x.id));
        done.forEach(x => out[i + +x.id] = x);
        chunk.splice(0, chunk.length, ...chunk.filter(x => keep.has(x.id)));
      }
      res.responses.forEach(x => out[i + +x.id] = x);
    }
    return out;
  }
  async function allItems(listId) {
    let url = '/sites/' + siteId + '/lists/' + listId + '/items?$expand=fields&$top=999';
    const items = [];
    while (url) { const r = await gx('GET', url); items.push(...r.value); url = r['@odata.nextLink'] || null; }
    return items;
  }

  /* ---------- القراءة وبناء الحالة ---------- */
  async function resolveSite() {
    const u = new URL(cfg().siteUrl);
    let s;
    try { s = await gx('GET', '/sites/' + u.hostname + ':' + u.pathname.replace(/\/$/, '')); }
    catch (e) { if (e.status === 403 || e.status === 404) { const x = new Error('حسابك ' + (me && me.email || '') + ' لا يملك صلاحية على موقع القسم. إن كنت من معلمي القسم فاطلب من المعلم الأول إضافتك إلى ملف المعلمين وإعادة تشغيل سكربت التهيئة.'); x.code = 'noaccess'; throw x; } throw e; }
    siteId = s.id;
    const r = await gx('GET', '/sites/' + siteId + '/lists?$select=id,displayName&$top=999');
    lists = {}; r.value.forEach(l => lists[l.displayName] = l.id);
  }
  function teacherCore(t) { return { name: t.name, email: t.email, periods: t.periods, sections: t.sections, committees: t.committees }; }
  function taskCore(k) {
    return { id: k.id, title: k.title, type: k.type, due: k.due, pri: k.pri, w: k.w, notes: k.notes, created: k.created,
      assignees: Object.keys(k.st), ov: k.ov || {}, hidden: k.hidden || [],
      replies: k.replies.filter(r => r.by === 'lead' || r.mig), att: k.att.filter(a => !a.by || a.by === 'lead' || a.mig) };
  }
  function visitCore(v) { const o = Object.assign({}, v); return o; }
  function proj(S) {
    const core = { settings: { settings: J({ settings: S.settings, units: S.units, pub: S.pub || null }) }, teachers: {}, tasks: {}, visits: {}, assessments: {}, board: {} };
    S.teachers.forEach(t => core.teachers[t.id] = J(teacherCore(t)));
    S.tasks.forEach(k => core.tasks[k.id] = J(taskCore(k)));
    S.visits.forEach(v => core.visits[v.id] = J(visitCore(v)));
    S.assessments.forEach(a => core.assessments[a.id] = J(a));
    S.ann.forEach(n => core.board[n.id] = J(Object.assign({ kind: 'ann' }, n)));
    S.res.forEach(n => core.board[n.id] = J(Object.assign({ kind: 'res' }, n)));
    const ev = { st: {}, rep: {}, att: {}, prog: {}, ack: {}, log: {} };
    S.tasks.forEach(k => {
      for (const tid in k.st) ev.st[k.id + '|' + tid] = k.st[tid].s + '|' + k.st[tid].p;
      k.replies.forEach(r => ev.rep[k.id + '|' + r.by + '|' + r.at + '|' + r.text] = 1);
      k.att.forEach(a => ev.att[k.id + '|' + a.id] = 1);
    });
    for (const key in S.progress) for (const u in S.progress[key]) ev.prog[key + '|' + u] = S.progress[key][u];
    S.visits.forEach(v => ev.ack[v.id] = (v.ack ? 1 : 0) + '|' + (v.refl || ''));
    S.log.forEach(l => ev.log[l.at + '|' + l.text] = 1);
    return { core, ev };
  }

  /* تجميع الحالة من عناصر القوائم الخام: دالة نقية يستخدمها المتصفح وخدمة التذكيرات المجدولة */
  function assemble(data) {
    const ids = {};
    const visitLists = Object.keys(data).filter(n => n.startsWith('MD_Visits_'));
    const idx = (n, it, appId) => { (ids[n] = ids[n] || {})[appId] = it.id; };

    const S = { v: 2, settings: {}, units: [], pub: null, teachers: [], progress: {}, tasks: [], visits: [], assessments: [], ann: [], res: [], log: [] };
    const setIt = (data.MD_Settings || []).find(i => i.fields.Title === 'settings');
    const stored = setIt ? (P(setIt.fields.Data) || {}) : {};
    if (setIt) idx('MD_Settings', setIt, 'settings');
    S.settings = stored.settings || {}; S.units = stored.units || []; S.pub = stored.pub || null;
    (data.MD_Teachers || []).forEach(i => { const d = P(i.fields.Data) || {}; idx('MD_Teachers', i, i.fields.Title); S.teachers.push({ id: i.fields.Title, name: d.name || i.fields.Title, email: lc(i.fields.Email || d.email), periods: +d.periods || 0, sections: d.sections || [], committees: d.committees || [] }); });
    S.teachers.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
    (data.MD_Tasks || []).forEach(i => {
      const d = P(i.fields.Data); if (!d) return; idx('MD_Tasks', i, d.id);
      const st = {}; (d.assignees || []).forEach(tid => { const o = (d.ov || {})[tid]; st[tid] = o ? { s: o.s, p: o.p, ts: o.ts, at: stamp(o.ts) } : { s: 'new', p: 0, ts: 0, at: d.created || '' }; });
      S.tasks.push({ id: d.id, title: d.title, type: d.type, due: d.due, pri: d.pri, w: d.w, notes: d.notes || '', created: d.created, st, ov: d.ov || {}, hidden: d.hidden || [], replies: (d.replies || []).slice(), att: (d.att || []).slice() });
    });
    visitLists.forEach(n => (data[n] || []).forEach(i => { const d = P(i.fields.Data); if (!d) return; idx(n, i, d.id); S.visits.push(d); }));
    (data.MD_Assessments || []).forEach(i => { const d = P(i.fields.Data); if (!d) return; idx('MD_Assessments', i, d.id); S.assessments.push(d); });
    (data.MD_Board || []).forEach(i => { const d = P(i.fields.Data); if (!d) return; idx('MD_Board', i, d.id); const k = d.kind; delete d.kind; (k === 'res' ? S.res : S.ann).push(d); });

    // تطبيق الأحداث بعد التحقق من كاتبها
    const byEmail = {}; S.teachers.forEach(t => { if (t.email) byEmail[t.email] = t.id; });
    const leadEmail = lc(S.settings.leadEmail);
    const evs = (data.MD_Updates || []).map(i => ({ kind: i.fields.Title, ref: i.fields.Ref, d: P(i.fields.Data) || {}, ts: Date.parse(i.createdDateTime) || 0, author: lc(i.createdBy && i.createdBy.user && (i.createdBy.user.email || i.createdBy.user.userPrincipalName)) })).sort((a, b) => a.ts - b.ts);
    const task = id => S.tasks.find(k => k.id === id);
    for (const e of evs) {
      const lead = !!leadEmail && e.author === leadEmail, tid = byEmail[e.author];
      if (!lead && !tid) continue;
      const k = task(e.ref);
      if (e.kind === 'st' && k && k.st[e.d.tid] && (lead || tid === e.d.tid)) {
        const cur = k.st[e.d.tid]; if (e.ts >= (cur.ts || 0)) k.st[e.d.tid] = { s: e.d.s, p: +e.d.p || 0, ts: e.ts, at: stamp(e.ts) };
      } else if (e.kind === 'reply' && k && (lead || k.st[tid]) && e.d.text) {
        k.replies.push({ by: lead ? 'lead' : tid, at: stamp(e.ts), text: String(e.d.text) });
      } else if (e.kind === 'att' && k && (lead || k.st[tid]) && /^https:\/\//i.test(e.d.url || '') && !k.hidden.includes(e.d.id)) {
        k.att.push({ id: e.d.id, by: lead ? 'lead' : tid, name: String(e.d.name || 'مرفق'), url: e.d.url });
      } else if (e.kind === 'prog' && e.d.key && (lead || String(e.d.key).startsWith(tid + '|'))) {
        (S.progress[e.d.key] = S.progress[e.d.key] || {})[e.d.unit] = Math.max(0, Math.min(100, +e.d.v || 0));
      } else if (e.kind === 'ack') {
        const v = S.visits.find(x => x.id === e.ref); if (v && tid && v.tid === tid) { v.ack = true; v.refl = String(e.d.refl || ''); }
      } else if (e.kind === 'log' && e.d.text) {
        S.log.unshift({ at: stamp(e.ts), text: String(e.d.text) });
      }
    }
    S.log = S.log.slice(0, 60);
    S.tasks.sort((a, b) => (b.created || '').localeCompare(a.created || ''));
    S.visits.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    return { S, ids, leadEmail, byEmail };
  }

  async function load() {
    const meR = await gx('GET', '/me?$select=mail,userPrincipalName,displayName');
    me = { email: lc(meR.mail || meR.userPrincipalName), name: meR.displayName };
    await resolveSite();
    const missing = REQUIRED.filter(n => !lists[n]);
    if (missing.length) { const e = new Error(Object.keys(lists).some(n => n.startsWith('MD_')) ? 'قوائم SharePoint غير مهيأة: ' + missing.join('، ') + '. شغّل سكربت التهيئة أولًا.' : 'قوائم القسم غير ظاهرة لحسابك ' + (me && me.email || '') + ': إما أن حسابك ليس ضمن معلمي القسم فاطلب من المعلم الأول إضافتك، أو أن سكربت التهيئة لم يُشغَّل بعد.'); e.code = 'provision'; throw e; }
    const visitLists = Object.keys(lists).filter(n => n.startsWith('MD_Visits_'));
    const names = [...REQUIRED, ...visitLists];
    const data = {};
    await Promise.all(names.map(async n => { try { data[n] = await allItems(lists[n]); } catch (e) { if (e.status === 403 || e.status === 404) data[n] = []; else throw e; } }));
    const A = assemble(data);
    ids = A.ids;
    const S = A.S, leadEmail = A.leadEmail, byEmail = A.byEmail;
    isLead = !!leadEmail && me.email === leadEmail;
    myTid = byEmail[me.email] || null;
    baseP = proj(S);
    // الإعدادات الافتراضية لموقع جديد: تُعرض للجميع، ولا يكتبها إلى SharePoint إلا المعلم الأول عند أول دخول
    const df = app.defaults();
    S.settings = Object.assign({}, df.settings, S.settings, { leadEmail: S.settings.leadEmail || '' });
    if (!S.units.length) S.units = df.units;
    return S;
  }

  /* ---------- المزامنة: فرق الحالة الحالية عن آخر حالة محفوظة ---------- */
  function fieldsFor(list, id, json) {
    const d = P(json) || {};
    if (list === 'MD_Teachers') return { Title: id, Email: d.email || '', Data: json };
    if (list === 'MD_Tasks') return { Title: id, Data: json, TaskTitle: (d.title || '').slice(0, 250), Due: d.due || '', Priority: d.pri || '' };
    if (list.startsWith('MD_Visits_')) return { Title: id, Data: json, VisitDate: d.date || '', VisitStatus: d.status || '' };
    if (list === 'MD_Board') return { Title: id, Kind: d.kind || '', Data: json };
    return { Title: id, Data: json };
  }
  function itemOps(list, id, now, was, commit) {
    const lid = lists[list];
    if (!lid) return { err: 'القائمة ' + list + ' غير موجودة؛ شغّل سكربت التهيئة لإضافتها' };
    const sp = ids[list] && ids[list][id];
    if (now == null) return sp ? { req: { method: 'DELETE', url: '/sites/' + siteId + '/lists/' + lid + '/items/' + sp }, ok: () => { delete ids[list][id]; commit(); } } : { ok: commit, local: true };
    if (sp) return { req: { method: 'PATCH', url: '/sites/' + siteId + '/lists/' + lid + '/items/' + sp + '/fields', body: fieldsFor(list, id, now) }, ok: commit };
    return { req: { method: 'POST', url: '/sites/' + siteId + '/lists/' + lid + '/items', body: { fields: fieldsFor(list, id, now) } }, ok: (b) => { (ids[list] = ids[list] || {})[id] = b && b.id; commit(); } };
  }
  function eventOp(kind, ref, d, commit) {
    return { req: { method: 'POST', url: '/sites/' + siteId + '/lists/' + lists.MD_Updates + '/items', body: { fields: { Title: kind, Ref: ref || '', Data: J(d) } } }, ok: commit };
  }
  function diff(S) {
    const ops = [], errs = [];
    const push = o => { if (o.err) errs.push(o.err); else ops.push(o); };
    let P1 = proj(S);
    const B = baseP;
    if (isLead) {
      // تعديل المعلم الأول لحالة معلم = تجاوز مختوم بالوقت داخل التكليف
      S.tasks.forEach(k => { for (const tid in k.st) { const key = k.id + '|' + tid; if (B.ev.st[key] != null && B.ev.st[key] !== P1.ev.st[key]) { k.ov = k.ov || {}; k.ov[tid] = { s: k.st[tid].s, p: k.st[tid].p, ts: Date.now() }; } } });
      P1 = proj(S);
      const visitList = (id, json) => 'MD_Visits_' + ((P(json) || {}).tid || '');
      for (const col of ['settings', 'teachers', 'tasks', 'visits', 'assessments', 'board']) {
        const now = P1.core[col], was = B.core[col];
        const keys = new Set([...Object.keys(now), ...Object.keys(was)]);
        for (const id of keys) {
          if (now[id] === was[id]) continue;
          const list = col === 'visits' ? visitList(id, now[id] || was[id]) : { settings: 'MD_Settings', teachers: 'MD_Teachers', tasks: 'MD_Tasks', assessments: 'MD_Assessments', board: 'MD_Board' }[col];
          const val = now[id];
          push(itemOps(list, id, val, was[id], () => { if (val == null) delete B.core[col][id]; else B.core[col][id] = val; if (col === 'tasks') { const k = S.tasks.find(x => x.id === id); if (k) for (const tid in k.st) B.ev.st[id + '|' + tid] = k.st[tid].s + '|' + k.st[tid].p; } }));
        }
      }
      for (const key in P1.ev.st) if (B.ev.st[key] == null) B.ev.st[key] = P1.ev.st[key];
    } else if (myTid) {
      S.tasks.forEach(k => {
        const a = k.st[myTid]; if (!a) return;
        const key = k.id + '|' + myTid, val = a.s + '|' + a.p;
        if (B.ev.st[key] !== val) push(eventOp('st', k.id, { tid: myTid, s: a.s, p: a.p }, () => { B.ev.st[key] = val; }));
        k.replies.forEach(r => { const rk = k.id + '|' + r.by + '|' + r.at + '|' + r.text; if (r.by === myTid && !B.ev.rep[rk]) push(eventOp('reply', k.id, { text: r.text }, () => { B.ev.rep[rk] = 1; })); });
        k.att.forEach(f => { const ak = k.id + '|' + f.id; if (f.by === myTid && !B.ev.att[ak]) push(eventOp('att', k.id, { id: f.id, name: f.name, url: f.url }, () => { B.ev.att[ak] = 1; })); });
      });
      S.visits.forEach(v => { if (v.tid !== myTid || !v.ack) return; const val = '1|' + (v.refl || ''); if (B.ev.ack[v.id] !== val) push(eventOp('ack', v.id, { refl: v.refl || '' }, () => { B.ev.ack[v.id] = val; })); });
    }
    // تقدم المنهج: المعلم لشعبه، والمعلم الأول لأي شعبة
    for (const key in P1.ev.prog) {
      if (B.ev.prog[key] === P1.ev.prog[key]) continue;
      const parts = key.split('|'), pk = parts[0] + '|' + parts[1];
      if (!isLead && parts[0] !== myTid) continue;
      const v = P1.ev.prog[key];
      push(eventOp('prog', pk, { key: pk, unit: parts[2], v }, () => { B.ev.prog[key] = v; }));
    }
    S.log.forEach(l => { const lk = l.at + '|' + l.text; if (!B.ev.log[lk]) push(eventOp('log', '', { text: l.text }, () => { B.ev.log[lk] = 1; })); });
    return { ops, errs };
  }
  async function syncNow() {
    if (!baseP || state === 'local') return;
    if (running) { again = true; return running; }
    running = (async () => {
      await null; // يضمن إسناد running قبل أن يُصفَّر في finally حتى لو لم توجد عمليات شبكة
      setState('syncing');
      try {
        const { ops, errs } = diff(app.getS());
        ops.filter(o => o.local).forEach(o => o.ok());
        const net = ops.filter(o => !o.local);
        if (net.length) {
          const res = await batch(net.map(o => o.req));
          const bad = [];
          res.forEach((r, i) => { if (r && r.status >= 200 && r.status < 300) net[i].ok(r.body); else bad.push(r ? (r.body && r.body.error && r.body.error.message) || ('HTTP ' + r.status) : 'لا استجابة'); });
          if (bad.length) throw new Error('تعذّر حفظ ' + bad.length + ' تغيير: ' + bad[0]);
        }
        if (errs.length) throw new Error(errs[0]);
        setState('synced');
      } catch (e) { setState('error', e.message || String(e)); }
      finally { running = null; }
      if (again) { again = false; return syncNow(); }
    })();
    return running;
  }
  function schedule() { if (state === 'local') return; clearTimeout(timer); timer = setTimeout(syncNow, 600); setState('pending'); }

  async function refresh(force) {
    if (state === 'local' || !baseP) return;
    if (!force && (running || timer && state === 'pending' || document.hidden || (document.getElementById('dlg') || {}).open)) return;
    try {
      await syncNow();
      if (state === 'error') return;
      const before = J(app.getS());
      const S = await load();
      if (J(S) !== before) { app.setS(S); app.render(); }
      setState('synced');
    } catch (e) { setState('error', e.message); }
  }

  /* ---------- واجهة عامة للتطبيق ---------- */
  async function start(bind) {
    app = bind;
    if (!configured()) { setState('local'); return null; }
    setState('connecting');
    const signed = await initAuth();
    if (!signed) { setState('signedout'); return null; }
    const S = await load();
    setState('synced');
    if (isLead) setTimeout(schedule, 0);
    clearInterval(poll); poll = setInterval(() => refresh(false), 90000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(false); });
    return S;
  }
  async function signIn() {
    if (inTeams) {
      if (!pca) await initAuth();
      const r = await pca.acquireTokenPopup({ scopes: BASE_SCOPES, loginHint: teamsCtx && teamsCtx.user && teamsCtx.user.loginHint });
      pca.setActiveAccount(r.account); location.reload(); return;
    }
    if (!pca) await initAuth();
    await pca.loginRedirect({ scopes: BASE_SCOPES, prompt: 'select_account' });
  }
  async function signOut() { if (inTeams) return; if (pca) await pca.logoutRedirect({ account, postLogoutRedirectUri: location.origin + location.pathname }); }

  async function sendMail(to, subject, text) {
    const rec = String(to || '').split(/[,;]/).map(s => s.trim()).filter(Boolean).map(a => ({ emailAddress: { address: a } }));
    if (!rec.length) throw new Error('لا يوجد مستلمون');
    await gx('POST', '/me/sendMail', { message: { subject, body: { contentType: 'Text', content: text }, toRecipients: rec }, saveToSentItems: true }, ['Mail.Send']);
  }
  async function createEvent(o) {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const r = await gx('POST', '/me/events', { subject: o.subject, body: { contentType: 'Text', content: o.body || '' }, start: { dateTime: o.start, timeZone: tz }, end: { dateTime: o.end, timeZone: tz }, location: { displayName: o.location || '' }, attendees: o.email ? [{ emailAddress: { address: o.email, name: o.name || '' }, type: 'required' }] : [], isReminderOn: true, reminderMinutesBeforeStart: 30 }, ['Calendars.ReadWrite']);
    return r.id;
  }
  async function deleteEvent(id) { try { await gx('DELETE', '/me/events/' + encodeURIComponent(id), null, ['Calendars.ReadWrite']); } catch (e) { if (e.status !== 404) throw e; } }
  function parseChannel(link) {
    try {
      const u = new URL(link); const m = u.pathname.match(/\/l\/channel\/([^/]+)/); const g = u.searchParams.get('groupId');
      return m && g ? { team: g, channel: decodeURIComponent(m[1]) } : null;
    } catch (e) { return null; }
  }
  async function postChannel(card) {
    const ch = parseChannel(cfg().channelLink);
    if (!ch) throw new Error('رابط القناة غير صالح؛ انسخه من Teams: «…» بجوار القناة ← الحصول على رابط القناة');
    await gx('POST', '/teams/' + ch.team + '/channels/' + encodeURIComponent(ch.channel) + '/messages',
      { body: { contentType: 'html', content: '<attachment id="pulse"></attachment>' }, attachments: [{ id: 'pulse', contentType: 'application/vnd.microsoft.card.adaptive', content: J(card) }] }, ['ChannelMessage.Send']);
  }

  /* رابط Teams يفتح المنصة على تكليف أو زيارة بعينها داخل التبويب الشخصي */
  function deepLink(sub) {
    const id = cfg().teamsAppId; if (!id) return '';
    return 'https://teams.microsoft.com/l/entity/' + id + '/me?context=' + encodeURIComponent(J({ subEntityId: sub }));
  }
  function subPage() { return teamsCtx && teamsCtx.page && teamsCtx.page.subPageId || ''; }

  return {
    start, deepLink, subPage, inTeams, signIn, signOut, schedule, syncNow, refresh, sendMail, createEvent, deleteEvent, postChannel, parseChannel, cfg, saveCfg, configured, validCfg, joinLink, joinOffer, acceptJoin, dropJoin, appBase,
    get active() { return state !== 'local' && !!baseP; },
    get state() { return state; }, get error() { return error; },
    get isLead() { return isLead; }, get myTid() { return myTid; }, get me() { return me; },
    get hasChannel() { return !!parseChannel(cfg().channelLink); },
    _proj: proj, _diff: diff, _assemble: assemble
  };
})();
