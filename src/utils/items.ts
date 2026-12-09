import { partyDisplayName } from './partyLabels';
import type { FiscalYearArchive, Invoice, InvoiceType, Item, ItemLine, ItemUsage } from '../types';

export const DEFAULT_UNITS = [
  'قطعة',
  'كرتونة',
  'علبة',
  'كيس',
  'كيلو',
  'طن',
  'لتر',
  'متر',
  'متر مربع',
  'متر مكعب',
  'لفة',
  'طقم',
];

export const USAGE_LABELS: Record<ItemUsage, string> = {
  sale: 'مبيعات',
  purchase: 'مشتريات',
  both: 'مبيعات ومشتريات',
};

/** الأصناف المناسبة لنوع الفاتورة؛ المصروفات تعامل كالمشتريات */
export function itemsForInvoiceType(items: Item[], type: InvoiceType): Item[] {
  const want = type === 'sale' ? 'sale' : 'purchase';
  return items.filter((i) => i.usage === 'both' || i.usage === want);
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** تحويل نص رقمي (يقبل الأرقام العربية والفاصلة) إلى رقم، أو NaN */
export function parseNum(v?: string | number): number {
  if (typeof v === 'number') return v;
  if (!v) return NaN;
  const ascii = v
    .trim()
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/,/g, '');
  return ascii === '' ? NaN : Number(ascii);
}

/** استخراج أسطر الأصناف المرتبطة بقائمة الأصناف من الفواتير */
export function extractItemLines(invoices: Invoice[]): ItemLine[] {
  const out: ItemLine[] = [];
  for (const inv of invoices) {
    for (const row of inv.manualItems || []) {
      if (!row.itemId) continue;
      const qty = parseNum(row.quantity);
      const price = parseNum(row.unitPrice);
      const total = parseNum(row.totalPrice);
      const quantity = Number.isFinite(qty) ? qty : 0;
      const unitPrice = Number.isFinite(price) ? price : quantity > 0 && Number.isFinite(total) ? total / quantity : 0;
      out.push({
        itemId: row.itemId,
        itemName: row.name,
        invoiceNumber: inv.invoiceNumber,
        type: inv.type,
        partyId: inv.partyId,
        partyName: partyDisplayName(inv.partyId, inv.partyName, inv.type),
        date: inv.date,
        quantity,
        unit: row.unit,
        unitPrice,
        total: Number.isFinite(total) ? total : quantity * unitPrice,
      });
    }
  }
  return out;
}

/** كل الأسطر: الفواتير الحالية + أسطر السنوات المغلقة */
export function allItemLines(invoices: Invoice[], fiscalYears: FiscalYearArchive[] = []): ItemLine[] {
  return [...extractItemLines(invoices), ...fiscalYears.flatMap((y) => y.itemLines || [])];
}

const byNewest = (a: ItemLine, b: ItemLine) => b.date.localeCompare(a.date);

const sameKind = (line: ItemLine, type: InvoiceType) =>
  type === 'sale' ? line.type === 'sale' : line.type !== 'sale';

export interface LastPrice {
  price: number;
  date: string;
  unit?: string;
  partyName: string;
  /** هل السعر من فواتير نفس الزبون/المورد */
  sameParty: boolean;
}

/**
 * آخر سعر للصنف: في البيع يُفضَّل آخر سعر لنفس الزبون ثم آخر سعر بيع عام؛
 * في الشراء آخر سعر شراء من أي مورد.
 */
export function lastPrice(
  lines: ItemLine[],
  itemId: string,
  type: InvoiceType,
  partyId?: string,
  options: { anyPartyForSale?: boolean } = {}
): LastPrice | null {
  const relevant = lines.filter((l) => l.itemId === itemId && sameKind(l, type) && l.unitPrice > 0).sort(byNewest);
  if (type === 'sale' && partyId) {
    const own = relevant.find((l) => l.partyId === partyId);
    if (own) return { price: own.unitPrice, date: own.date, unit: own.unit, partyName: own.partyName, sameParty: true };
    if (options.anyPartyForSale === false) return null;
  }
  const last = relevant[0];
  return last
    ? { price: last.unitPrice, date: last.date, unit: last.unit, partyName: last.partyName, sameParty: !!partyId && last.partyId === partyId }
    : null;
}

/** تغير سعر الشراء: آخر سعر مقارنة بالسعر الذي قبله */
export function purchasePriceChange(lines: ItemLine[], itemId: string): { last: number; previous: number; pct: number } | null {
  const prices = lines
    .filter((l) => l.itemId === itemId && l.type !== 'sale' && l.unitPrice > 0)
    .sort(byNewest)
    .map((l) => l.unitPrice);
  if (prices.length < 2) return null;
  const [last, previous] = prices;
  return { last, previous, pct: previous ? ((last - previous) / previous) * 100 : 0 };
}

export interface ItemSalesRow {
  itemId: string;
  name: string;
  unit?: string;
  quantity: number;
  total: number;
  invoices: number;
}

/** الأصناف الأكثر مبيعاً خلال فترة (من/إلى بصيغة YYYY-MM-DD، شاملة) */
export function topSellingItems(lines: ItemLine[], from?: string, to?: string): ItemSalesRow[] {
  const map = new Map<string, ItemSalesRow>();
  for (const l of lines) {
    if (l.type !== 'sale') continue;
    if (from && l.date < from) continue;
    if (to && l.date > to) continue;
    const row = map.get(l.itemId) || { itemId: l.itemId, name: l.itemName, unit: l.unit, quantity: 0, total: 0, invoices: 0 };
    row.quantity += l.quantity;
    row.total += l.total;
    row.invoices += 1;
    map.set(l.itemId, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total || b.quantity - a.quantity);
}

/** سجل أسعار صنف (الأحدث أولاً) */
export function priceHistory(lines: ItemLine[], itemId: string, type: InvoiceType): ItemLine[] {
  return lines.filter((l) => l.itemId === itemId && sameKind(l, type)).sort(byNewest);
}

/** أسعار البيع لزبون معيّن، آخر سعر لكل صنف */
export function customerItemPrices(lines: ItemLine[], partyId: string): ItemLine[] {
  const seen = new Set<string>();
  const out: ItemLine[] = [];
  for (const l of lines.filter((x) => x.type === 'sale' && x.partyId === partyId).sort(byNewest)) {
    if (seen.has(l.itemId)) continue;
    seen.add(l.itemId);
    out.push(l);
  }
  return out;
}

/** هل الصنف مستخدم في أي فاتورة */
export function isItemUsed(invoices: Invoice[], itemId: string): boolean {
  return invoices.some((inv) => (inv.manualItems || []).some((r) => r.itemId === itemId));
}
