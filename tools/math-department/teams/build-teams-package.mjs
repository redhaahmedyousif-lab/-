#!/usr/bin/env node
/* يبني حزمة تطبيق Teams لمنصة قسم الرياضيات (manifest.json + أيقونتان في ملف zip).
   الاستخدام:
     node tools/math-department/teams/build-teams-package.mjs \
       --host https://contoso.github.io/repo/math-department/ \
       --client-id 11111111-2222-3333-4444-555555555555 \
       [--app-id <GUID ثابت للتطبيق؛ يُولَّد إن غاب>] [--version 1.0.0] [--out dist]
   --client-id هو تسجيل التطبيق نفسه في Entra (المنصة + خدمة التذكيرات): يُكتب في webApplicationInfo
   لأن إشعارات موجز النشاط لا تقبلها Teams إلا من التطبيق المسجّل فيه. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import zlib from 'node:zlib';

const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? a.concat([[x.slice(2), all[i + 1]]]) : a), []));
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function buildManifest({ host, clientId, appId, version = '1.0.0' }) {
  if (!/^https:\/\/[^/]+\/(.*\/)?$/.test(host || '')) throw new Error('--host يجب أن يكون رابط https وينتهي بـ /');
  if (!GUID.test(clientId || '')) throw new Error('--client-id يجب أن يكون GUID');
  if (!GUID.test(appId || '')) throw new Error('--app-id يجب أن يكون GUID');
  const domain = new URL(host).hostname;
  return {
    $schema: 'https://developer.microsoft.com/en-us/json-schemas/teams/v1.17/MicrosoftTeams.schema.json',
    manifestVersion: '1.17',
    version,
    id: appId,
    developer: { name: 'قسم الرياضيات', websiteUrl: host, privacyUrl: host + 'index.html#settings', termsOfUseUrl: host + 'index.html#settings' },
    name: { short: 'قسم الرياضيات', full: 'منصة قسم الرياضيات' },
    description: {
      short: 'متابعة التكليفات والزيارات الصفية وتقدم المنهج في قسم الرياضيات',
      full: 'منصة قيادة ومتابعة للمعلم الأول لمادة الرياضيات، ومساحة شخصية لكل معلم: التكليفات بحالتها لكل معلم، والزيارات الصفية وملاحظاتها التطويرية، وتقدم المنهج مقابل الخطة الزمنية، وتحليل المهارات، وتوازن الأعباء، ونبض القسم الأسبوعي. البيانات في قوائم SharePoint الخاصة بالقسم وبصلاحياتها.'
    },
    icons: { color: 'color.png', outline: 'outline.png' },
    accentColor: '#2638C9',
    staticTabs: [{ entityId: 'me', name: 'منصة القسم', contentUrl: host + 'index.html?inTeams=1', websiteUrl: host + 'index.html', scopes: ['personal'] }],
    configurableTabs: [{ configurationUrl: host + 'teams-config.html', canUpdateConfiguration: true, scopes: ['team'], context: ['channelTab'] }],
    permissions: ['identity'],
    validDomains: [domain],
    webApplicationInfo: { id: clientId },
    activities: {
      activityTypes: [
        { type: 'dailyDigest', description: 'تذكير يومي بالتكليفات والزيارات', templateText: '{summary}' },
        { type: 'weeklyPulse', description: 'نبض قسم الرياضيات الأسبوعي', templateText: '{summary}' }
      ]
    }
  };
}

/* zip بلا ضغط (STORE): كافٍ لحزمة Teams ولا يحتاج مكتبات */
export function zipStore(files) {
  const parts = [], central = []; let off = 0;
  for (const f of files) {
    const name = Buffer.from(f.name), data = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data), crc = zlib.crc32(data) >>> 0;
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(0, 8); h.writeUInt16LE(0, 10); h.writeUInt16LE(0x21, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(name.length, 26); h.writeUInt16LE(0, 28);
    parts.push(h, name, data);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(0, 10); c.writeUInt16LE(0, 12); c.writeUInt16LE(0x21, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
    central.push(c, name); off += 30 + name.length + data.length;
  }
  const cs = central.reduce((s, b) => s + b.length, 0), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cs, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, ...central, e]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const appId = args['app-id'] || randomUUID();
    const manifest = buildManifest({ host: args.host, clientId: args['client-id'], appId, version: args.version });
    const out = resolve(args.out || join(here, 'dist'));
    mkdirSync(out, { recursive: true });
    const json = JSON.stringify(manifest, null, 2);
    writeFileSync(join(out, 'manifest.json'), json);
    const zip = zipStore([{ name: 'manifest.json', data: json }, { name: 'color.png', data: readFileSync(join(here, 'color.png')) }, { name: 'outline.png', data: readFileSync(join(here, 'outline.png')) }]);
    writeFileSync(join(out, 'mathdept-teams.zip'), zip);
    console.log('الحزمة: ' + join(out, 'mathdept-teams.zip'));
    console.log('معرّف تطبيق Teams: ' + appId + (args['app-id'] ? '' : '  ← احفظه وأعد استخدامه بـ --app-id في التحديثات، وضعه في config.js باسم teamsAppId'));
  } catch (e) { console.error('خطأ: ' + e.message); process.exit(1); }
}
