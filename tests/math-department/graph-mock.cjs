/* محاكاة Microsoft Graph و SharePoint بصلاحيات حقيقية الشكل، مشتركة بين الاختبارات.
   المعلم يقرأ القوائم العامة، ولا يرى قوائم زيارات زملائه، ولا يقرأ من MD_Updates إلا ما أنشأه، ولا يكتب إلا فيه.
   الهوية 'app' = خدمة التذكيرات (صلاحية تطبيق على الموقع: قراءة كل شيء). */
function createMock({ LEAD, TEACHERS, start = '2026-12-03T08:00:00Z' }) {
let seq = 1, clock = Date.parse(start);
const now = () => new Date(clock += 1000).toISOString();
const lists = {}; // name -> { id, items: [], perms: (email, op) => bool }
const mail = [], events = [], channel = [];
function addList(name, perms) { lists[name] = { id: 'L' + (seq++), name, items: [], perms }; }
const isLead = e => e === LEAD || e === 'app';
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

  const activity = [];
  const base = graph;
  function graph2(method, url, body, email) {
    const p = decodeURIComponent(new URL(url, 'https://graph.microsoft.com/v1.0/').pathname.replace(/^\/v1\.0/, ''));
    const m = p.match(/^\/users\/([^/]+)\/teamwork\/sendActivityNotification$/);
    if (method === 'POST' && m) {
      if (email !== 'app') return [403, { error: { message: 'app-only' } }];
      if (!TEACHERS.some(t => t.email === m[1]) && m[1] !== LEAD) return [404, { error: { message: 'Teams app not installed for user' } }];
      activity.push({ to: m[1], body }); return [204, null];
    }
    const um = p.match(/^\/users\/([^/]+)\/sendMail$/);
    if (method === 'POST' && um && email === 'app') { mail.push({ from: um[1], body }); return [202, null]; }
    return base(method, url, body, email);
  }
  return { graph: graph2, lists, addItem, mail, events, channel, activity, setClock: iso => { clock = Date.parse(iso); } };
}
module.exports = { createMock };
