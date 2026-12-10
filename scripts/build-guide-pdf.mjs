// يبني نسخة PDF من دليل المستخدم (README.md) بخط Cairo وصور الشاشات.
// الاستخدام: node scripts/build-guide-pdf.mjs [out.pdf]
// يحتاج Playwright مع Chromium (npx playwright install chromium عند الحاجة).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { Marked } from 'marked';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(process.argv[2] || join(root, 'docs', 'Sanad-User-Guide.pdf'));
const require = createRequire(import.meta.url);
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

// نفس طريقة GitHub في توليد معرّفات العناوين حتى تعمل روابط المحتويات
const slug = (text) =>
  text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s/g, '-');

let md = readFileSync(join(root, 'README.md'), 'utf8')
  .split('\n')
  .filter((l) => !l.includes('Sanad-User-Guide.pdf') && !l.includes('DEVELOPMENT.md'))
  .join('\n');
// العنوان الأول يصبح صفحة الغلاف
md = md.replace(/^# .*\n/, '');

const marked = new Marked({
  renderer: {
    heading({ tokens, depth }) {
      const text = this.parser.parseInline(tokens);
      return `<h${depth} id="${slug(text)}">${text}</h${depth}>\n`;
    },
    image({ href, text }) {
      const src = href.startsWith('http') ? href : pathToFileURL(join(root, href)).href;
      return `<figure><img src="${src}" alt="${text}"><figcaption>${text}</figcaption></figure>`;
    },
  },
});
const body = marked.parse(md);

const font = (w) =>
  readFileSync(require.resolve(`@fontsource/cairo/files/cairo-arabic-${w}-normal.woff2`)).toString('base64');
const icon = readFileSync(join(root, 'src', 'assets', 'sanad-icon.svg')).toString('base64');
const today = new Date().toISOString().substring(0, 10);

const html = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>دليل استخدام سَنَد</title>
<style>
@font-face { font-family: Cairo; font-weight: 400; src: url(data:font/woff2;base64,${font(400)}) format('woff2'); }
@font-face { font-family: Cairo; font-weight: 700; src: url(data:font/woff2;base64,${font(700)}) format('woff2'); }
@font-face { font-family: Cairo; font-weight: 800; src: url(data:font/woff2;base64,${font(800)}) format('woff2'); }
:root { --accent: #047857; --ink: #0f172a; --muted: #64748b; --line: #e2e8f0; }
* { box-sizing: border-box; }
body { font-family: Cairo, sans-serif; color: var(--ink); font-size: 11.5pt; line-height: 1.85; margin: 0; }
.cover { height: 257mm; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; break-after: page; }
.cover img { width: 110px; height: 110px; }
.cover h1 { font-size: 34pt; font-weight: 800; margin: 18px 0 4px; color: var(--accent); }
.cover .sub { font-size: 15pt; font-weight: 700; }
.cover .desc { color: var(--muted); max-width: 120mm; margin-top: 14px; }
.cover .meta { margin-top: 40px; color: var(--muted); font-size: 10pt; }
h2 { font-size: 17pt; font-weight: 800; color: var(--accent); border-bottom: 2px solid var(--accent); padding-bottom: 4px; margin: 0 0 10px; break-before: page; }
h2#المحتويات { break-before: auto; }
h3 { font-size: 13pt; font-weight: 800; margin: 18px 0 6px; }
p { margin: 6px 0; }
a { color: var(--accent); text-decoration: none; }
ul, ol { padding-right: 22px; margin: 6px 0; }
li { margin: 2px 0; }
strong { font-weight: 800; }
code { font-family: Consolas, 'Courier New', Cairo, monospace; background: #f1f5f9; padding: 0 4px; border-radius: 4px; direction: ltr; unicode-bidi: embed; font-size: 0.92em; }
blockquote { margin: 10px 0; padding: 8px 14px; background: #f0fdf4; border-right: 4px solid var(--accent); border-radius: 6px; }
hr { border: 0; border-top: 1px solid var(--line); margin: 16px 0; }
figure { margin: 12px 0 14px; break-inside: avoid; text-align: center; }
figure img { max-width: 100%; max-height: 105mm; border: 1px solid var(--line); border-radius: 8px; }
figcaption { color: var(--muted); font-size: 9pt; margin-top: 2px; }
</style></head><body>
<section class="cover">
  <img src="data:image/svg+xml;base64,${icon}" alt="">
  <h1>سَنَد</h1>
  <div class="sub">دليل استخدام البرنامج</div>
  <div class="desc">برنامج محاسبة بسيط لويندوز للفواتير والسندات والخزينة والزبائن والموردين والموظفين والشركاء.</div>
  <div class="meta">الإصدار ${pkg.version} · ${today}</div>
</section>
${body}
</body></html>`;

const { chromium } = require('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
const tmp = join(root, 'docs', '.guide.html');
writeFileSync(tmp, html);
await page.goto(pathToFileURL(tmp).href, { waitUntil: 'networkidle' });
mkdirSync(dirname(out), { recursive: true });
await page.pdf({
  path: out,
  format: 'A4',
  printBackground: true,
  margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' },
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate:
    '<div style="width:100%;font-size:8pt;color:#94a3b8;text-align:center;font-family:sans-serif"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
});
await browser.close();
(await import('node:fs')).rmSync(tmp);
console.log('PDF:', out);
