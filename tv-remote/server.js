// ريموت سامسونج المحلي — يشتغل على كمبيوتر البيت ويخدم صفحة للتلفون.
// الربط: واجهة Samsung الرسمية المحلية (Tizen Smart View / WebSocket على المنفذ 8002)
// أول مرة يطلع على التلفزيون طلب "السماح" — يحفظ التوكن بعدها في config.json.
'use strict';

const http = require('http');
const https = require('https');
const dgram = require('dgram');
const fs = require('fs');
const os = require('os');
const path = require('path');
const WebSocket = require('ws');
const assistant = require('./assistant');

const PORT = Number(process.env.PORT) || 8686;
const CONFIG_FILE = path.join(__dirname, 'config.json');
const APP_NAME = 'Redha Remote';

// ---------- الإعدادات ----------
let config = { tvIp: process.env.TV_IP || null, token: null, mac: null, hdmi: 'KEY_HDMI', info: null, geminiKey: null, geminiModel: null };
try { Object.assign(config, JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))); } catch {}
const save = () => fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);

// ---------- أدوات الشبكة ----------
function lanIPv4() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces()))
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push(i);
  return out;
}
function isPrivate(ip) {
  ip = (ip || '').replace(/^::ffff:/, '');
  if (ip === '127.0.0.1' || ip === '::1') return true;
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}
function getJSON(url, timeout = 1500) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout }, res => {
      let d = ''; res.on('data', c => (d += c));
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}
function httpReq(method, url, timeout = 3000) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method, timeout }, res => {
      let d = ''; res.on('data', c => (d += c)); res.on('end', () => resolve({ status: res.statusCode, body: d }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject); req.end();
  });
}

// ---------- 1) اكتشاف التلفزيون ----------
async function probe(ip) {
  try {
    const j = await getJSON(`http://${ip}:8001/api/v2/`);
    if (j && j.device) return { ip, ...j.device, api: 'tizen-v2' };
  } catch {}
  return null;
}
function ssdp(ms = 3000) {
  return new Promise(resolve => {
    const found = new Set();
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    const targets = ['urn:samsung.com:device:RemoteControlReceiver:1', 'urn:dial-multiscreen-org:service:dial:1'];
    sock.on('message', (msg, rinfo) => { if (/samsung/i.test(msg.toString())) found.add(rinfo.address); });
    sock.on('error', () => {});
    sock.bind(() => {
      for (const st of targets) {
        const m = Buffer.from(`M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 2\r\nST: ${st}\r\n\r\n`);
        sock.send(m, 1900, '239.255.255.250');
      }
    });
    setTimeout(() => { try { sock.close(); } catch {} resolve([...found]); }, ms);
  });
}
async function scanSubnet() {
  const hits = [];
  for (const i of lanIPv4()) {
    if (!i.netmask.startsWith('255.255.255')) continue; // /24 فقط عشان السرعة
    const base = i.address.split('.').slice(0, 3).join('.');
    const ips = Array.from({ length: 254 }, (_, k) => `${base}.${k + 1}`);
    for (let k = 0; k < ips.length; k += 64) {
      const r = await Promise.all(ips.slice(k, k + 64).map(probe));
      hits.push(...r.filter(Boolean));
    }
  }
  return hits;
}
async function discover() {
  log('أدور على التلفزيون (SSDP)...');
  let tvs = (await Promise.all((await ssdp()).map(probe))).filter(Boolean);
  if (!tvs.length) { log('SSDP ما رد، أفحص الشبكة المحلية...'); tvs = await scanSubnet(); }
  return tvs.map(t => ({
    ip: t.ip, name: t.name, model: t.modelName, os: t.OS || 'Tizen', mac: t.wifiMac,
    power: t.PowerState, tokenAuth: t.TokenAuthSupport, network: t.networkType, firmware: t.firmwareVersion,
  }));
}

// ---------- 2) الربط الرسمي (WebSocket 8002 + توكن) ----------
let ws = null, wsReady = null, pairing = { state: 'idle', msg: '' };
function connect() {
  if (!config.tvIp) return Promise.reject(new Error('ما في تلفزيون محدد بعد'));
  if (ws && ws.readyState === WebSocket.OPEN) return Promise.resolve(ws);
  if (wsReady) return wsReady;
  const name = Buffer.from(APP_NAME).toString('base64');
  const url = `wss://${config.tvIp}:8002/api/v2/channels/samsung.remote.control?name=${name}` +
    (config.token ? `&token=${config.token}` : '');
  if (!config.token) pairing = { state: 'waiting', msg: 'شوف التلفزيون واضغط "السماح / Allow"' };
  wsReady = new Promise((resolve, reject) => {
    const s = new WebSocket(url, { rejectUnauthorized: false, handshakeTimeout: 8000 }); // شهادة التلفزيون ذاتية التوقيع
    const t = setTimeout(() => { s.terminate(); reject(new Error('التلفزيون ما رد — يمكن ما ضغطت سماح')); }, 35000);
    s.on('message', raw => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.event === 'ms.channel.connect') {
        clearTimeout(t);
        if (m.data && m.data.token && m.data.token !== config.token) { config.token = m.data.token; save(); log('تم الربط وحفظ التوكن ✔'); }
        pairing = { state: 'paired', msg: 'مربوط' };
        ws = s; resolve(s);
      } else if (m.event === 'ms.channel.unauthorized') {
        clearTimeout(t); pairing = { state: 'denied', msg: 'التلفزيون رفض الطلب' };
        config.token = null; save(); s.close(); reject(new Error('رُفض الربط من التلفزيون'));
      } else if (m.event === 'ed.installedApp.get') {
        installedApps = (m.data && m.data.data) || [];
      }
    });
    s.on('close', () => { if (ws === s) ws = null; });
    s.on('error', e => { clearTimeout(t); if (pairing.state === 'waiting') pairing = { state: 'error', msg: e.message }; reject(e); });
  }).finally(() => { wsReady = null; });
  return wsReady;
}
async function sendKey(key, cmd = 'Click') {
  const s = await connect();
  s.send(JSON.stringify({ method: 'ms.remote.control',
    params: { Cmd: cmd, DataOfCmd: key, Option: 'false', TypeOfRemote: 'SendRemoteKey' } }));
}

// كتابة نص في لوحة مفاتيح التلفزيون (لما تكون خانة بحث مفتوحة)
async function sendText(text) {
  const s = await connect();
  s.send(JSON.stringify({ method: 'ms.remote.control',
    params: { Cmd: Buffer.from(String(text)).toString('base64'), DataOfCmd: 'base64', TypeOfRemote: 'SendInputString' } }));
  s.send(JSON.stringify({ method: 'ms.remote.control', params: { TypeOfRemote: 'SendInputEnd' } }));
}

// ---------- 3) التطبيقات ----------
let installedApps = [];
const APPS = {
  youtube: { ids: ['111299001912'], match: /youtube/i },
  netflix: { ids: ['3201907018807', '11101200001'], match: /netflix/i },
  shahid:  { ids: [], match: /shahid|شاهد/i }, // يُعرف رقمه من قائمة التطبيقات المثبتة
};
async function refreshApps() {
  const s = await connect();
  s.send(JSON.stringify({ method: 'ms.channel.emit', params: { event: 'ed.installedApp.get', to: 'host' } }));
  await new Promise(r => setTimeout(r, 1200));
  return installedApps;
}
async function launchApp(key) {
  const a = APPS[key]; if (!a) throw new Error('تطبيق غير معروف');
  if (!installedApps.length) await refreshApps().catch(() => {});
  const inst = installedApps.find(x => a.match.test(x.name || ''));
  const ids = [...new Set([inst && inst.appId, ...a.ids].filter(Boolean))];
  if (!ids.length) throw new Error('التطبيق مو مثبت على التلفزيون');
  for (const id of ids) {
    try {
      const r = await httpReq('POST', `http://${config.tvIp}:8001/api/v2/applications/${id}`);
      if (r.status < 300) return id;
    } catch {}
    try { // طريقة بديلة عبر القناة نفسها
      const s = await connect();
      s.send(JSON.stringify({ method: 'ms.channel.emit',
        params: { event: 'ed.apps.launch', to: 'host', data: { appId: id, action_type: inst && inst.app_type === 4 ? 'DEEP_LINK' : 'NATIVE_LAUNCH' } } }));
      return id;
    } catch {}
  }
  throw new Error('ما قدرت أفتح التطبيق');
}

// ---------- التشغيل والطفي ----------
function wakeOnLan(mac) {
  return new Promise((resolve, reject) => {
    const hex = (mac || '').replace(/[^0-9a-f]/gi, '');
    if (hex.length !== 12) return reject(new Error('ما عندي MAC التلفزيون'));
    const pkt = Buffer.concat([Buffer.alloc(6, 0xff), ...Array(16).fill(Buffer.from(hex, 'hex'))]);
    const s = dgram.createSocket('udp4');
    s.bind(() => {
      s.setBroadcast(true);
      const targets = ['255.255.255.255', ...lanIPv4().map(i => i.address.replace(/\.\d+$/, '.255'))];
      let n = 0;
      for (let k = 0; k < 3; k++) for (const t of targets) for (const p of [9, 7])
        s.send(pkt, p, t, () => { if (++n === 3 * targets.length * 2) { s.close(); resolve(); } });
    });
  });
}
async function powerState() {
  try { const j = await getJSON(`http://${config.tvIp}:8001/api/v2/`, 1200); return (j.device && j.device.PowerState) || 'on'; }
  catch { return 'off'; }
}
async function power(action) {
  const st = await powerState();
  if (action === 'toggle') action = st === 'on' ? 'off' : 'on';
  if (action === 'on') {
    if (st === 'on') return 'on';
    if (st === 'standby') { await sendKey('KEY_POWER').catch(() => wakeOnLan(config.mac)); return 'on'; }
    await wakeOnLan(config.mac); return 'waking';
  }
  if (st !== 'on') return st;
  await sendKey('KEY_POWER'); return 'off';
}

// ---------- 4) HDMI ----------
async function hdmi() {
  // KEY_HDMI يتنقل بين مداخل HDMI؛ لو حددت منفذ (KEY_HDMI1..4) يروح له مباشرة.
  await sendKey(config.hdmi || 'KEY_HDMI');
}

// ---------- الخادم ----------
const ALLOWED_KEYS = new Set(assistant.NAV_KEYS);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// كل الأوامر اللي يقدر المساعد ينفذها (نفس أزرار الصفحة)
async function runAction(name, a) {
  if (name === 'press_keys') {
    const keys = (a.keys || []).filter(k => ALLOWED_KEYS.has(k));
    if (!keys.length) throw new Error('ما في أزرار صالحة');
    const n = Math.max(1, Math.min(30, Number(a.repeat) || 1));
    for (let i = 0; i < n; i++) for (const k of keys) { await sendKey(k); await sleep(150); }
    return `pressed ${keys.join(',')} x${n}`;
  }
  if (name === 'launch_app') return `launched ${await launchApp(a.app)}`;
  if (name === 'power') return `state ${await power(a.action === 'on' ? 'on' : 'off')}`;
  if (name === 'switch_to_hdmi') { await hdmi(); return 'hdmi'; }
  if (name === 'type_text') { await sendText(String(a.text || '').slice(0, 200)); return 'typed'; }
  throw new Error('أمر غير معروف: ' + name);
}
const geminiOpts = () => ({ apiKey: process.env.GEMINI_API_KEY || config.geminiKey,
  model: process.env.GEMINI_MODEL || config.geminiModel || 'gemini-flash-latest' });

function body(req) {
  return new Promise(r => { let d = ''; req.on('data', c => (d += c)); req.on('end', () => { try { r(JSON.parse(d || '{}')); } catch { r({}); } }); });
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };

const server = http.createServer(async (req, res) => {
  // 5) واي فاي البيت بس: أي طلب من خارج الشبكة المحلية ينرفض
  if (!isPrivate(req.socket.remoteAddress)) { res.writeHead(403); return res.end('home network only'); }
  const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.headers['x-remote'] !== '1') return send(403, { error: 'bad origin' });
      const p = url.pathname.slice(5);
      if (p === 'status') return send(200, { tv: config.info, ip: config.tvIp, paired: !!config.token, pairing, hdmi: config.hdmi, gemini: !!geminiOpts().apiKey,
        power: config.tvIp ? await powerState() : null });
      if (p === 'discover') return send(200, { tvs: await discover() });
      const b = await body(req);
      if (p === 'select') {
        const t = await probe(b.ip); if (!t) return send(404, { error: 'ما لقيت تلفزيون على هالعنوان' });
        if (config.tvIp !== b.ip) { config.token = null; if (ws) ws.close(); }
        Object.assign(config, { tvIp: b.ip, mac: t.wifiMac || config.mac,
          info: { name: t.name, model: t.modelName, os: t.OS || 'Tizen', firmware: t.firmwareVersion } });
        save(); return send(200, { ok: true, info: config.info });
      }
      if (p === 'pair') { connect().catch(() => {}); return send(200, { pairing }); }
      if (p === 'key') { if (!ALLOWED_KEYS.has(b.key)) return send(400, { error: 'زر غير مسموح' }); await sendKey(b.key); return send(200, { ok: true }); }
      if (p === 'power') return send(200, { state: await power(b.action || 'toggle') });
      if (p === 'app') return send(200, { appId: await launchApp(b.app) });
      if (p === 'hdmi') { await hdmi(); return send(200, { ok: true }); }
      if (p === 'hdmi-port') {
        if (!/^KEY_HDMI[1-4]?$/.test(b.key || '')) return send(400, { error: 'منفذ غير صالح' });
        config.hdmi = b.key; save(); return send(200, { ok: true });
      }
      if (p === 'text') { await sendText(String(b.text || '').slice(0, 200)); return send(200, { ok: true }); }
      if (p === 'ask') return send(200, await assistant.ask(b.text, runAction, geminiOpts()));
      if (p === 'gemini-key') {
        const k = String(b.key || '').trim();
        if (k && !/^[A-Za-z0-9._\-]{20,300}$/.test(k)) return send(400, { error: 'شكل المفتاح غلط' });
        config.geminiKey = k || null; save(); return send(200, { ok: true, gemini: !!k });
      }
      if (p === 'apps') return send(200, { apps: (await refreshApps()).map(a => ({ id: a.appId, name: a.name })) });
      return send(404, { error: 'not found' });
    }
    // ملفات الصفحة
    const file = path.join(__dirname, 'public', url.pathname === '/' ? 'index.html' : path.normalize(url.pathname).replace(/^(\.\.[/\\])+/, ''));
    if (!file.startsWith(path.join(__dirname, 'public'))) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(data);
    });
  } catch (e) { send(500, { error: e.message }); }
});

server.on('error', e => {
  if (e.code === 'EADDRINUSE') {
    console.log(`\n✖ في نسخة ثانية من الريموت شغالة على المنفذ ${PORT} (يمكن النسخة القديمة).`);
    console.log('  سكّر كل النوافذ السوداء الثانية، وبعدين شغّل هذي مرة ثانية.\n');
  } else console.log('✖', e.message);
  process.exit(1);
});
server.listen(PORT, '0.0.0.0', async () => {
  console.log('\n📺  ريموت سامسونج شغال (نسخة 2: مساعد + صوت + أزرار إضافية)');
  for (const i of lanIPv4()) console.log(`    افتح من تلفونك (نفس الواي فاي):  http://${i.address}:${PORT}`);
  console.log('');
  if (!config.tvIp) {
    const tvs = await discover().catch(() => []);
    if (tvs.length) {
      console.log('لقيت:'); tvs.forEach(t => console.log(`   • ${t.name} — ${t.model} — نظام ${t.os} — ${t.ip} — الحالة: ${t.power || '?'}`));
      if (tvs.length === 1) {
        const t = tvs[0];
        Object.assign(config, { tvIp: t.ip, mac: t.mac, info: { name: t.name, model: t.model, os: t.os, firmware: t.firmware } }); save();
      }
    } else console.log('ما لقيت تلفزيون. تأكد إنه شغال وعلى نفس الشبكة، أو شغّل:  TV_IP=192.168.x.x npm start');
  }
  if (config.tvIp && !config.token) {
    console.log(`\n👉 أطلب الربط من ${config.tvIp} — شوف شاشة التلفزيون واضغط "السماح" (Allow)…`);
    connect().then(() => console.log('✔ مربوط. التوكن محفوظ في config.json')).catch(e => console.log('✖', e.message));
  }
});
