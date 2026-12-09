// يولّد ملف المظهر الداكن src/theme-dark.css من أصناف الألوان المستخدمة فعلاً في الواجهة.
// الفكرة: الواجهة مكتوبة بأصناف Tailwind فاتحة (bg-white, text-slate-900, bg-emerald-50 ...)،
// فنضيف لكل صنف منها بديلاً داكناً يعمل فقط عندما يكون على <html> الصنف "dark".
// الطباعة لا تتأثر لأنها تُنشأ في مستند منفصل بدون هذا الصنف.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const OUT = path.join(SRC, 'theme-dark.css');

const COLORS = ['emerald', 'teal', 'amber', 'rose', 'red', 'blue', 'indigo', 'purple', 'orange', 'yellow', 'green', 'sky', 'cyan', 'violet', 'pink', 'lime', 'fuchsia'];
const VARIANTS = { '': (s) => s, 'hover:': (s) => `${s}:hover`, 'focus:': (s) => `${s}:focus`, 'group-hover:': (s) => `.group:hover ${s}` };

const CARD = '#131c2e'; // بديل bg-white (البطاقات)
const PAGE = '#0b1220'; // خلفية الصفحة

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return /\.(tsx|ts)$/.test(e.name) ? [p] : [];
  });
}

const tokenRe = new RegExp(
  String.raw`(?<![\w:/-])((?:hover:|focus:|group-hover:)?)(bg|text|border|divide|from|via|to|ring)-(white|slate|${COLORS.join('|')})(?:-(\d{2,3}))?(?:\/(\d{1,3}))?(?![\w/-])`,
  'g'
);

const tokens = new Map();
for (const file of walk(SRC)) {
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(tokenRe)) tokens.set(m[0], m);
}

const esc = (cls) => cls.replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`);
const withOpacity = (value, op) => (op ? `color-mix(in srgb, ${value} ${op}%, transparent)` : value);
const mix = (color, pct, base = CARD) => `color-mix(in oklch, var(--color-${color}-500) ${pct}%, ${base})`;

/** يحدد اللون الداكن البديل، أو null إذا كان الصنف يبقى كما هو */
function darkValue(kind, color, shade, op) {
  const n = Number(shade);
  if (color === 'white') {
    if (kind === 'bg' || kind === 'from' || kind === 'via' || kind === 'to') {
      if (op && Number(op) <= 30) return null; // تأثيرات زجاجية فوق خلفيات ملونة
      return CARD;
    }
    return null; // نص وحدود بيضاء تبقى بيضاء
  }
  if (color === 'slate') {
    if (kind === 'text') {
      const map = { 400: 400, 500: 400, 600: 300, 700: 200, 800: 100, 900: 100, 950: 50 };
      return map[n] ? `var(--color-slate-${map[n]})` : null;
    }
    if (kind === 'bg' || kind === 'from' || kind === 'via' || kind === 'to') {
      // الدرجات الداكنة (أزرار مختارة بنص أبيض) تُفتَّح قليلاً لتتميز عن خلفية البطاقات
      const map = { 50: '#0f182a', 100: PAGE, 200: '#1e293b', 300: '#334155', 800: '#475569', 900: '#3b4a63', 950: '#334155' };
      if (kind === 'bg' && map[n]) return map[n];
      return n <= 300 ? map[n] : null;
    }
    if (kind === 'border' || kind === 'divide' || kind === 'ring') {
      const map = { 50: '#1a2436', 100: '#1e293b', 200: '#263248', 300: '#334155' };
      return map[n] || null;
    }
    return null;
  }
  // الألوان: الدرجات الفاتحة تصبح صبغة داكنة، والنصوص الداكنة تصبح فاتحة
  if (kind === 'bg' || kind === 'from' || kind === 'via' || kind === 'to') {
    const pct = { 50: 10, 100: 16, 200: 26, 300: 40 }[n];
    return pct ? mix(color, pct) : null;
  }
  if (kind === 'text') {
    const map = { 600: 400, 700: 400, 800: 300, 900: 200, 950: 100 }[n];
    return map ? `var(--color-${color}-${map})` : null;
  }
  if (kind === 'border' || kind === 'divide' || kind === 'ring') {
    const pct = { 50: 18, 100: 22, 200: 32, 300: 45 }[n];
    return pct ? mix(color, pct) : null;
  }
  return null;
}

const rules = [];
for (const [token, m] of [...tokens].sort((a, b) => a[0].localeCompare(b[0]))) {
  const [, variant, kind, color, shade, op] = m;
  const value = darkValue(kind, color, shade, op);
  if (!value) continue;
  const v = withOpacity(value, op);
  const base = `.${esc(token)}`;
  let sel = `:root.dark ${VARIANTS[variant](base)}`;
  let decl;
  if (kind === 'bg') decl = `background-color: ${v}`;
  else if (kind === 'text') decl = `color: ${v}`;
  else if (kind === 'border') decl = `border-color: ${v}`;
  else if (kind === 'divide') {
    sel = `${sel} > :not(:last-child)`;
    decl = `border-color: ${v}`;
  } else if (kind === 'ring') decl = `--tw-ring-color: ${v}`;
  else decl = `--tw-gradient-${kind}: ${v}`;
  rules.push(`${sel} { ${decl}; }`);
}

const header = `/* ملف مولَّد تلقائياً بواسطة scripts/gen-dark-css.mjs — لا تعدّله يدوياً */
:root.dark { color-scheme: dark; }
:root.dark body { background-color: ${PAGE}; color: var(--color-slate-200); }
:root.dark input:not([type='checkbox']):not([type='radio']):not([type='color']),
:root.dark select,
:root.dark textarea { background-color: #0f182a; color: var(--color-slate-100); }
:root.dark ::placeholder { color: var(--color-slate-500); }
`;

fs.writeFileSync(OUT, `${header}\n${rules.join('\n')}\n`);
console.log(`theme-dark.css: ${rules.length} rules`);
