// المساعد: يحوّل كلامك (صوت أو كتابة) لأوامر للتلفزيون.
// - إذا في مفتاح Gemini: يفهم أي صياغة ويرد عليك، ويستدعي أدوات الريموت.
// - بدون مفتاح: محلّل أوامر بسيط بالعربي/الإنجليزي يشتغل بدون إنترنت.
'use strict';

const https = require('https');

const NAV_KEYS = ['KEY_VOLUP', 'KEY_VOLDOWN', 'KEY_MUTE', 'KEY_UP', 'KEY_DOWN', 'KEY_LEFT', 'KEY_RIGHT', 'KEY_ENTER',
  'KEY_RETURN', 'KEY_HOME', 'KEY_SOURCE', 'KEY_CHUP', 'KEY_CHDOWN', 'KEY_PLAY', 'KEY_PAUSE', 'KEY_STOP', 'KEY_REWIND',
  'KEY_FF', 'KEY_MENU', 'KEY_EXIT', 'KEY_INFO', 'KEY_GUIDE', 'KEY_CH_LIST', 'KEY_CAPTION', 'KEY_TOOLS',
  'KEY_0', 'KEY_1', 'KEY_2', 'KEY_3', 'KEY_4', 'KEY_5', 'KEY_6', 'KEY_7', 'KEY_8', 'KEY_9'];

const TOOLS = [{
  functionDeclarations: [
    { name: 'press_keys', description: 'Press Samsung remote keys in order. Use repeat to press the sequence several times (e.g. volume up 5 steps = keys [KEY_VOLUP], repeat 5).',
      parameters: { type: 'OBJECT', properties: {
        keys: { type: 'ARRAY', items: { type: 'STRING', enum: NAV_KEYS } },
        repeat: { type: 'INTEGER', description: '1-30, default 1' } }, required: ['keys'] } },
    { name: 'launch_app', description: 'Open an app on the TV.',
      parameters: { type: 'OBJECT', properties: { app: { type: 'STRING', enum: ['youtube', 'netflix', 'shahid'] } }, required: ['app'] } },
    { name: 'power', description: 'Turn the TV on or off.',
      parameters: { type: 'OBJECT', properties: { action: { type: 'STRING', enum: ['on', 'off'] } }, required: ['action'] } },
    { name: 'switch_to_hdmi', description: 'Switch to the PlayStation / HDMI input.', parameters: { type: 'OBJECT', properties: {} } },
    { name: 'type_text', description: 'Type text into the on-screen keyboard that is currently open on the TV (e.g. a search box). Only works when a text field is focused on the TV.',
      parameters: { type: 'OBJECT', properties: { text: { type: 'STRING' } }, required: ['text'] } },
  ],
}];

const SYSTEM = `أنت مساعد ريموت تلفزيون سامسونج في بيت المستخدم. تتكلم لهجة خليجية، ردودك قصيرة جداً (جملة وحدة).
- إذا الطلب أمر للتلفزيون، نفّذه بالأدوات ثم أكّد باختصار.
- "علّ/ارفع الصوت" بدون رقم = 3 خطوات، "شوي" = 2، "وايد" = 8.
- البحث في يوتيوب: افتح يوتيوب، وقل للمستخدم يفتح خانة البحث ثم يطلب منك تكتب.
- إذا سؤال عام (مثلاً اقتراح فيلم أو مسلسل)، جاوب باختصار بدون أدوات.
- لا تغيّر إعدادات التلفزيون أبداً، ولا تدخل قائمة الإعدادات من نفسك.`;

function postJSON(url, headers, payload, timeout = 20000) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(payload);
    const req = https.request(url, { method: 'POST', timeout,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), ...headers } }, res => {
      let d = ''; res.on('data', c => (d += c));
      res.on('end', () => {
        let j; try { j = JSON.parse(d); } catch { return reject(new Error('رد غير مفهوم من Gemini')); }
        if (res.statusCode >= 300) return reject(new Error((j.error && j.error.message) || `Gemini ${res.statusCode}`));
        resolve(j);
      });
    });
    req.on('timeout', () => req.destroy(new Error('Gemini تأخر بالرد')));
    req.on('error', reject); req.end(data);
  });
}

// تاريخ قصير للمحادثة عشان يفهم "زيده بعد" و"رجّعه"
let history = [];

async function withGemini(text, run, { apiKey, model }) {
  const base = process.env.GEMINI_BASE || 'https://generativelanguage.googleapis.com';
  const url = `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const contents = [...history, { role: 'user', parts: [{ text }] }];
  const done = [];
  for (let round = 0; round < 4; round++) {
    const payload = { systemInstruction: { parts: [{ text: SYSTEM }] }, contents, tools: TOOLS, generationConfig: { temperature: 0.3 } };
    let r;
    try { r = await postJSON(url, { 'x-goog-api-key': apiKey }, payload); }
    catch (e) { // بعض أنواع المفاتيح تنقبل في الرابط بدل الهيدر
      if (!/API key|permission|unauth|denied|401|403/i.test(e.message)) throw e;
      r = await postJSON(`${url}?key=${encodeURIComponent(apiKey)}`, {}, payload);
    }
    const cand = r.candidates && r.candidates[0];
    const parts = (cand && cand.content && cand.content.parts) || [];
    const calls = parts.filter(p => p.functionCall);
    contents.push({ role: 'model', parts });
    if (!calls.length) {
      const reply = parts.map(p => p.text || '').join('').trim() || 'تم.';
      history = contents.slice(-12);
      return { reply, actions: done, via: 'gemini' };
    }
    const responses = [];
    for (const { functionCall: fc } of calls) {
      let result;
      try { result = { ok: true, result: await run(fc.name, fc.args || {}) }; done.push(fc.name); }
      catch (e) { result = { ok: false, error: e.message }; }
      responses.push({ functionResponse: { name: fc.name, response: result } });
    }
    contents.push({ role: 'user', parts: responses });
  }
  history = contents.slice(-12);
  return { reply: 'تم.', actions: done, via: 'gemini' };
}

// ---------- محلّل محلي بدون إنترنت ----------
const AR_NUM = { 'واحد': 1, 'وحدة': 1, 'اثنين': 2, 'ثنين': 2, 'ثلاث': 3, 'ثلاثة': 3, 'اربع': 4, 'أربع': 4, 'خمس': 5, 'ست': 6,
  'سبع': 7, 'ثمان': 8, 'تسع': 9, 'عشر': 10, 'عشرة': 10 };
function amount(t, def = 3) {
  const d = t.replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).match(/\d+/);
  if (d) return Math.min(30, Number(d[0]));
  for (const [w, n] of Object.entries(AR_NUM)) if (t.includes(w)) return n;
  if (/شوي|شوية|little/.test(t)) return 2;
  if (/وايد|كثير|واجد|a lot/.test(t)) return 8;
  return def;
}
async function local(text, run) {
  const t = text.toLowerCase().replace(/[إأآ]/g, 'ا').replace(/ة\b/g, 'ه');
  const acts = [];
  const step = async (name, args, label) => { await run(name, args); acts.push(label); };
  const typed = text.match(/^\s*(?:اكتب|type)\s+(.+)$/i);
  if (typed) await step('type_text', { text: typed[1] }, `كتبت: ${typed[1]}`);
  else if (/يوتيوب|youtube/.test(t)) await step('launch_app', { app: 'youtube' }, 'فتحت يوتيوب');
  else if (/نتفلكس|نتفليكس|netflix/.test(t)) await step('launch_app', { app: 'netflix' }, 'فتحت نتفلكس');
  else if (/شاهد|shahid/.test(t)) await step('launch_app', { app: 'shahid' }, 'فتحت شاهد');
  else if (/بلاي|بلايستيشن|playstation|ps5|ps4|hdmi/.test(t)) await step('switch_to_hdmi', {}, 'حوّلت على HDMI');
  else if (/كتم|mute|سكت/.test(t)) await step('press_keys', { keys: ['KEY_MUTE'] }, 'كتمت الصوت');
  else if (/(صوت|volume)/.test(t) && /(عل|ارفع|زيد|زود|up|اعلى)/.test(t)) { const n = amount(t); await step('press_keys', { keys: ['KEY_VOLUP'], repeat: n }, `علّيت الصوت ${n}`); }
  else if (/(صوت|volume)/.test(t) && /(وط|نزل|قلل|خفض|down|اوطى)/.test(t)) { const n = amount(t); await step('press_keys', { keys: ['KEY_VOLDOWN'], repeat: n }, `وطّيت الصوت ${n}`); }
  else if (/(طف|سكر|اقفل|off)/.test(t)) await step('power', { action: 'off' }, 'طفّيت التلفزيون');
  else if (/(شغل|ولع|on)/.test(t) && /(تلفزيون|تلفاز|tv|الشاشه)/.test(t)) await step('power', { action: 'on' }, 'شغّلت التلفزيون');
  else if (/(وقف|pause)/.test(t)) await step('press_keys', { keys: ['KEY_PAUSE'] }, 'وقّفت');
  else if (/(كمل|play|شغل)/.test(t)) await step('press_keys', { keys: ['KEY_PLAY'] }, 'شغّلت');
  else if (/(قدم|سرع|forward)/.test(t)) await step('press_keys', { keys: ['KEY_FF'] }, 'قدّمت');
  else if (/(رجع|ارجع|back)/.test(t) && /(مقطع|فيديو|rewind)/.test(t)) await step('press_keys', { keys: ['KEY_REWIND'] }, 'رجّعت');
  else if (/(هوم|الرئيسيه|home)/.test(t)) await step('press_keys', { keys: ['KEY_HOME'] }, 'رحت للرئيسية');
  else if (/(رجوع|ارجع|back)/.test(t)) await step('press_keys', { keys: ['KEY_RETURN'] }, 'رجعت');
  else if (/(قناه|channel)/.test(t) && /(جاي|التاليه|up|next)/.test(t)) await step('press_keys', { keys: ['KEY_CHUP'] }, 'القناة الجاية');
  else if (/(قناه|channel)/.test(t)) await step('press_keys', { keys: ['KEY_CHDOWN'] }, 'القناة اللي قبل');
  if (!acts.length) return { reply: 'ما فهمت الأمر. جرّب مثلاً: «علّ الصوت ٥» أو «افتح يوتيوب». ولفهم أي كلام، أضف مفتاح Gemini من ⚙︎.', actions: [], via: 'local' };
  return { reply: acts.join('، ') + ' ✔', actions: acts, via: 'local' };
}

async function ask(text, run, opts) {
  text = String(text || '').trim().slice(0, 500);
  if (!text) throw new Error('ما وصلني كلام');
  if (opts.apiKey) {
    try { return await withGemini(text, run, opts); }
    catch (e) { const r = await local(text, run); r.reply = `(Gemini: ${e.message}) ` + r.reply; return r; }
  }
  return local(text, run);
}

module.exports = { ask, NAV_KEYS };
