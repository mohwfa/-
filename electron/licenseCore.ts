/**
 * منطق الترخيص المشترك بين البرنامج وأداة إصدار المفاتيح (بدون أي اعتماد على Node).
 *
 * رمز الجهاز: 15 حرفاً من Crockford Base32 مستخرجة من بصمة الجهاز + حرف تحقق،
 * تُعرض كأربع مجموعات: XXXX-XXXX-XXXX-XXXX. حرف التحقق يكشف أخطاء النسخ قبل إصدار المفتاح.
 *
 * مفتاح التفعيل: توقيع Ed25519 (64 بايت) على الرسالة `sanad-license-v1|<رمز الجهاز>|perm`
 * مرمّزاً بـ base64url (86 حرفاً).
 */

export const BASE32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const DATA_CHARS = 15;

/** توحيد الرمز: أحرف كبيرة، إزالة الفواصل، وتصحيح الأحرف الملتبسة (O→0، I/L→1) */
export function normalizeDeviceCode(code: string): string {
  return code
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/U/g, 'V');
}

export function checksumChar(data: string): string {
  let sum = 0;
  for (let i = 0; i < data.length; i++) sum = (sum * 7 + BASE32.indexOf(data[i]) * (i + 3)) % 32;
  return BASE32[sum];
}

/** إنشاء رمز الجهاز من بايتات البصمة (يكفي 10 بايتات) */
export function deviceCodeFromBytes(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5 && out.length < DATA_CHARS) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    if (out.length >= DATA_CHARS) break;
  }
  const full = out + checksumChar(out);
  return formatDeviceCode(full);
}

export function formatDeviceCode(code: string): string {
  const n = normalizeDeviceCode(code);
  return n.match(/.{1,4}/g)?.join('-') || n;
}

/** هل الرمز صحيح الصيغة وحرف التحقق مطابق */
export function isValidDeviceCode(code: string): boolean {
  const n = normalizeDeviceCode(code);
  if (n.length !== DATA_CHARS + 1) return false;
  if ([...n].some((c) => !BASE32.includes(c))) return false;
  return checksumChar(n.slice(0, DATA_CHARS)) === n[DATA_CHARS];
}

export function licenseMessage(deviceCode: string): string {
  return `sanad-license-v1|${normalizeDeviceCode(deviceCode)}|perm`;
}

/** تنظيف المفتاح الملصوق (مسافات، أسطر، علامات اقتباس) */
export function cleanLicenseKey(key: string): string {
  return key.replace(/[\s"'«»]/g, '').replace(/^SANAD[:-]?/i, '');
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function toBase64Url(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
  }
  const rest = bytes.length - i;
  if (rest === 1) {
    const n = bytes[i] << 16;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
  } else if (rest === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63];
  }
  return out;
}

export function fromBase64Url(s: string): Uint8Array {
  const clean = s.replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const out: number[] = [];
  let value = 0;
  let bits = 0;
  for (const c of clean) {
    const v = B64.indexOf(c);
    if (v < 0) throw new Error('invalid base64');
    value = (value << 6) | v;
    bits += 6;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

/** شروط الفترة التجريبية */
export const TRIAL_DAYS = 14;
export const TRIAL_INVOICES = 14;

export interface TrialState {
  firstRunAt: string; // ISO
  lastSeenAt: string; // ISO
  invoiceCount: number;
}

export interface TrialInfo {
  expired: boolean;
  daysLeft: number;
  invoicesLeft: number;
  clockTampered: boolean;
}

const DAY = 24 * 60 * 60 * 1000;

/** حساب حالة التجربة؛ الرجوع بالتاريخ أكثر من يوم يُعدّ تلاعباً فتنتهي التجربة */
export function computeTrial(state: TrialState, now: Date): TrialInfo {
  const first = new Date(state.firstRunAt).getTime();
  const last = new Date(state.lastSeenAt).getTime();
  const t = now.getTime();
  const clockTampered = t < last - DAY;
  const elapsedDays = Math.floor((Math.max(t, last) - first) / DAY);
  const daysLeft = Math.max(0, TRIAL_DAYS - elapsedDays);
  const invoicesLeft = Math.max(0, TRIAL_INVOICES - state.invoiceCount);
  return { expired: clockTampered || daysLeft === 0 || invoicesLeft === 0, daysLeft, invoicesLeft, clockTampered };
}

/** دمج حالتين (الملف والسجل): أقدم بداية، أحدث ظهور، أكبر عدد فواتير */
export function mergeTrial(a: TrialState | null, b: TrialState | null): TrialState | null {
  if (!a) return b;
  if (!b) return a;
  return {
    firstRunAt: a.firstRunAt < b.firstRunAt ? a.firstRunAt : b.firstRunAt,
    lastSeenAt: a.lastSeenAt > b.lastSeenAt ? a.lastSeenAt : b.lastSeenAt,
    invoiceCount: Math.max(a.invoiceCount, b.invoiceCount),
  };
}
