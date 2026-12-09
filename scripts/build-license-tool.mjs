/**
 * بناء أداة إصدار مفاتيح التفعيل كملف HTML واحد.
 * المفتاح الخاص لا يُحفظ في المستودع؛ مرّر مسار ملفه:
 *   node scripts/build-license-tool.mjs <private.json> [output.html]
 * ملف المفتاح بصيغة: {"d": "<seed base64url>", "x": "<public base64url>"}
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [keyFile, outArg] = process.argv.slice(2);
if (!keyFile) {
  console.error('usage: node scripts/build-license-tool.mjs <private.json> [output.html]');
  process.exit(1);
}
const { d, x } = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
const embeddedPublic = fs.readFileSync(path.join(ROOT, 'electron/licenseKey.ts'), 'utf8').match(/'([A-Za-z0-9_-]{43})'/)?.[1];
if (embeddedPublic !== x) {
  console.error('The private key does not match LICENSE_PUBLIC_KEY in electron/licenseKey.ts');
  process.exit(1);
}

const result = await build({
  entryPoints: [path.join(ROOT, 'tools/license-tool/tool.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  write: false,
  define: { __PRIVATE_KEY__: JSON.stringify(d), __PUBLIC_KEY__: JSON.stringify(x) },
});
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync(path.join(ROOT, 'tools/license-tool/template.html'), 'utf8').replace('/*__SCRIPT__*/', () => script);
const out = outArg || path.join(ROOT, 'dist-tool', 'Sanad-License-Tool.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('License tool written to', out);
