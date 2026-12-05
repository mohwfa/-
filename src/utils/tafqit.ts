/**
 * تفقيط: كتابة المبالغ بالحروف العربية
 * مثال: 1500.5 → "فقط ألف وخمسمائة دينار ليبي وخمسمائة درهم لا غير"
 */

const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
const TEENS = [
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];
const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

/** الأعداد من 0 إلى 999 */
function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (h) parts.push(HUNDREDS[h]);
  if (rest) {
    if (rest < 10) parts.push(ONES[rest]);
    else if (rest < 20) parts.push(TEENS[rest - 10]);
    else {
      const o = rest % 10;
      const t = Math.floor(rest / 10);
      parts.push(o ? `${ONES[o]} و${TENS[t]}` : TENS[t]);
    }
  }
  return parts.join(' و');
}

/** صيغة المجموعة (ألف / مليون / مليار) حسب العدد */
function scaleWord(n: number, single: string, dual: string, plural: string): string {
  if (n === 1) return single;
  if (n === 2) return dual;
  const last2 = n % 100;
  const word = last2 >= 3 && last2 <= 10 ? plural : single;
  return `${below1000(n)} ${word}`;
}

const SCALES: Array<[number, string, string, string]> = [
  [1_000_000_000, 'مليار', 'ملياران', 'مليارات'],
  [1_000_000, 'مليون', 'مليونان', 'ملايين'],
  [1_000, 'ألف', 'ألفان', 'آلاف'],
];

/** كتابة عدد صحيح بالحروف */
export function numberToArabicWords(value: number): string {
  let n = Math.floor(Math.abs(value));
  if (n === 0) return 'صفر';
  const parts: string[] = [];
  for (const [size, single, dual, plural] of SCALES) {
    const count = Math.floor(n / size);
    if (count) {
      parts.push(scaleWord(count, single, dual, plural));
      n %= size;
    }
  }
  if (n) parts.push(below1000(n));
  return parts.join(' و');
}

export interface TafqitOptions {
  currencyName?: string; // مثل: دينار ليبي
  fractionName?: string; // مثل: درهم
  fractionUnits?: number; // عدد الأجزاء في الوحدة: 1000 للدينار الليبي، 100 لمعظم العملات
}

/** المبلغ كاملاً بالحروف مع العملة */
export function amountToArabicWords(amount: number, options: TafqitOptions = {}): string {
  const currencyName = options.currencyName?.trim() || 'دينار';
  const fractionName = options.fractionName?.trim() || '';
  const units = options.fractionUnits && options.fractionUnits > 1 ? Math.round(options.fractionUnits) : 100;

  const abs = Math.abs(Number(amount) || 0);
  let whole = Math.floor(abs);
  let fraction = Math.round((abs - whole) * units);
  if (fraction >= units) {
    whole += 1;
    fraction = 0;
  }

  let text = `فقط ${numberToArabicWords(whole)} ${currencyName}`;
  if (fraction > 0 && fractionName) {
    text += ` و${numberToArabicWords(fraction)} ${fractionName}`;
  }
  return `${text} لا غير`;
}

/** القيم الافتراضية للعملة حسب رمزها */
export function defaultCurrencyWords(currencySymbol: string): Required<TafqitOptions> {
  const s = (currencySymbol || '').trim();
  if (s === 'د.ل' || s.toUpperCase() === 'LYD') return { currencyName: 'دينار ليبي', fractionName: 'درهم', fractionUnits: 1000 };
  if (s === 'ر.س' || s.toUpperCase() === 'SAR') return { currencyName: 'ريال سعودي', fractionName: 'هللة', fractionUnits: 100 };
  if (s === 'د.إ' || s.toUpperCase() === 'AED') return { currencyName: 'درهم إماراتي', fractionName: 'فلس', fractionUnits: 100 };
  if (s === 'ج.م' || s.toUpperCase() === 'EGP') return { currencyName: 'جنيه مصري', fractionName: 'قرش', fractionUnits: 100 };
  if (s === 'د.ت' || s.toUpperCase() === 'TND') return { currencyName: 'دينار تونسي', fractionName: 'مليم', fractionUnits: 1000 };
  if (s === '$' || s.toUpperCase() === 'USD') return { currencyName: 'دولار أمريكي', fractionName: 'سنت', fractionUnits: 100 };
  if (s === '€' || s.toUpperCase() === 'EUR') return { currencyName: 'يورو', fractionName: 'سنت', fractionUnits: 100 };
  return { currencyName: s || 'دينار', fractionName: '', fractionUnits: 100 };
}
