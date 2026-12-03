/* اختبار خدمة التذكيرات المجدولة مقابل محاكاة Graph/SharePoint.
   التشغيل: node tests/math-department/notifier.test.mjs */
import { createRequire } from 'node:module';
import { run } from '../../tools/math-department/notifier/notify.mjs';
const require = createRequire(import.meta.url);
const { createMock } = require('./graph-mock.cjs');

process.env.TZ = 'Asia/Muscat';
const pad = n => String(n).padStart(2, '0');
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const LEAD = 'lead.math@school.example';
const TEACHERS = [
  { id: 't1', name: 'أ. خالد الحارثي', email: 'khalid.h@school.example', sections: [['12', '12/1']] },
  { id: 't2', name: 'أ. سعيد البلوشي', email: 'saeed.b@school.example', sections: [['11', '11/1']] },
  { id: 't3', name: 'أ. محمد الكندي', email: 'mohammed.k@school.example', sections: [['10', '10/1']] }
];
const APP = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const M = createMock({ LEAD, TEACHERS, start: new Date(Date.now() - 3600e3).toISOString() });
const J = JSON.stringify;
// معلم رابع في القائمة لم يُثبَّت له تطبيق Teams (المحاكاة تعيد 404)
M.addItem('MD_Teachers', { Title: 't4', Email: 'new.teacher@school.example', Data: J({ name: 'أ. معلم جديد', periods: 12, sections: [['10', '10/2']], committees: [] }) }, LEAD);
const task = (id, title, due, assignees) => M.addItem('MD_Tasks', { Title: id, Data: J({ id, title, type: 'مهمة', due, pri: 'عالٍ', w: 2, notes: '', created: day(-10), assignees, ov: {}, hidden: [], replies: [], att: [] }) }, LEAD);
task('kA', 'رفع ملف الإنجاز', day(-1), ['t1', 't2']);
task('kB', 'إعداد اختبار قصير', day(1), ['t3']);
task('kC', 'نشاط إثرائي', day(10), ['t1']);
task('kD', 'رصد الدرجات', day(-3), ['t4']);
M.addItem('MD_Visits_t3', { Title: 'v3', Data: J({ id: 'v3', tid: 't3', date: day(1), period: 3, cls: '10/1', unit: 'حساب المثلثات', type: 'تطويرية', status: 'planned', scores: null, feedback: '', ack: false, refl: '', followUp: '' }) }, LEAD);
M.addItem('MD_Visits_t1', { Title: 'v1', Data: J({ id: 'v1', tid: 't1', date: day(-4), period: 2, cls: '12/1', unit: 'التكامل', type: 'تطويرية', status: 'done', scores: [3, 3, 3, 3, 3, 3], feedback: 'ملاحظات', ack: false, refl: '', followUp: '' }) }, LEAD);
const ev = (kind, ref, d, who) => M.addItem('MD_Updates', { Title: kind, Ref: ref, Data: J(d) }, who);
ev('st', 'kA', { tid: 't1', s: 'done', p: 100 }, TEACHERS[0].email);      // t1 أنجز: لا تذكير له بهذه المهمة
ev('st', 'kA', { tid: 't2', s: 'done', p: 100 }, TEACHERS[2].email);      // تزوير من t3 باسم t2: يُرفض فيبقى t2 متأخرًا

const hooks = [];
const fetchMock = async (url, o = {}) => {
  if (url.startsWith('https://login.microsoftonline.com/')) return new Response(J({ access_token: 'app-token' }), { status: 200 });
  if (url.startsWith('https://prod.example.logic.azure.com/')) { hooks.push(JSON.parse(o.body)); return new Response(null, { status: 202 }); }
  const [status, body] = M.graph(o.method || 'GET', url, o.body ? JSON.parse(o.body) : null, 'app');
  return new Response(body == null || status === 204 ? null : J(body), { status });
};
const env = { MD_TENANT_ID: 'contoso.onmicrosoft.com', MD_CLIENT_ID: '11111111-2222-3333-4444-555555555555', MD_CLIENT_SECRET: 'x', MD_SITE_URL: 'https://contoso.sharepoint.com/sites/MathDept', MD_TEAMS_APP_ID: APP, MD_WEBHOOK_URL: 'https://prod.example.logic.azure.com/workflows/abc', MD_MAIL_SENDER: 'math.platform@school.example' };

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } };
const quiet = () => {};

console.log('1) تجربة بلا إرسال');
const dry = await run({ mode: 'daily', env, fetch: fetchMock, dryRun: true, force: true, log: quiet });
ok(dry.sent.length > 0 && M.activity.length === 0 && M.mail.length === 0, 'وضع التجربة يحسب التذكيرات ولا يرسل شيئًا');

console.log('2) التذكير اليومي');
const r = await run({ mode: 'daily', env, fetch: fetchMock, force: true, log: quiet });
const to = e => M.activity.filter(a => a.to === e);
const t1 = to(TEACHERS[0].email)[0], t2 = to(TEACHERS[1].email)[0], t3 = to(TEACHERS[2].email)[0];
ok(t2 && t2.body.previewText.content.includes('متأخرة') && t2.body.previewText.content.includes('رفع ملف الإنجاز'), 't2 يُذكَّر بالمتأخرة (والحدث المزوَّر باسمه رُفض)');
ok(t2 && decodeURIComponent(t2.body.topic.webUrl).includes('"subEntityId":"task:kA"') && t2.body.topic.webUrl.startsWith('https://teams.microsoft.com/l/entity/' + APP + '/me'), 'إشعار t2 يفتح التكليف نفسه في تبويب المنصة');
ok(t1 && !t1.body.previewText.content.includes('رفع ملف الإنجاز') && t1.body.previewText.content.includes('ملاحظات زيارة'), 't1 لا يُذكَّر بما أنجزه، ويُذكَّر بملاحظات الزيارة غير المقروءة');
ok(t3 && t3.body.previewText.content.includes('مستحقة') && t3.body.previewText.content.includes('زيارة صفية'), 't3 يُذكَّر بالمستحق خلال يومين وبزيارته القادمة');
ok(!M.activity.some(a => a.body.previewText.content.includes('نشاط إثرائي')), 'لا تذكير بتكليف موعده بعد 10 أيام');
ok(t2 && t2.body.activityType === 'dailyDigest' && t2.body.templateParameters[0].name === 'summary', 'الحمولة تطابق نوع النشاط المعرّف في البيان');
ok(M.mail.some(m => m.body.message.toRecipients[0].emailAddress.address === 'new.teacher@school.example'), 'المعلم غير المثبّت له التطبيق يصله بريد بديل');
ok(to(LEAD).length === 1, 'المعلم الأول يصله ملخص اليوم');
ok(r.failed.length === 0, 'لا إخفاقات');

console.log('3) النبض الأسبوعي');
const n0 = M.activity.length;
const w = await run({ mode: 'weekly', env, fetch: fetchMock, log: quiet });
ok(hooks.length === 1 && hooks[0].attachments[0].contentType === 'application/vnd.microsoft.card.adaptive' && hooks[0].attachments[0].content.version === '1.4', 'بطاقة Adaptive Card أُرسلت إلى Workflow القناة');
ok(M.activity.length === n0 + 1 && M.activity[n0].body.activityType === 'weeklyPulse', 'المعلم الأول يصله إشعار النبض');
ok(w.failed.length === 0, 'لا إخفاقات');

console.log('4) أيام الدوام');
const fri = await run({ mode: 'daily', env: Object.assign({}, env, { MD_WORKDAYS: '' + ((new Date().getDay() + 1) % 7) }), fetch: fetchMock, log: quiet });
ok(fri.skipped, 'لا تذكيرات خارج أيام الدوام');

console.log(`\n${pass} نجح، ${fail} فشل`);
process.exit(fail ? 1 : 0);
