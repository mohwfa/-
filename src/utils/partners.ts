import type { FiscalYearArchive, Partner, Voucher } from '../types';

export const PARTNER_SUBTYPES = ['owner_withdrawal', 'owner_deposit'] as const;

export const isPartnerVoucher = (v: Voucher): boolean =>
  v.subType === 'owner_withdrawal' || v.subType === 'owner_deposit';

/** سندات المالك/الشركاء في السنة الحالية والسنوات المقفلة (بدون تكرار) */
export function allPartnerVouchers(vouchers: Voucher[], fiscalYears: FiscalYearArchive[] = []): Voucher[] {
  const seen = new Set<string>();
  const out: Voucher[] = [];
  const add = (v: Voucher) => {
    if (!isPartnerVoucher(v) || seen.has(v.id)) return;
    seen.add(v.id);
    out.push(v);
  };
  vouchers.forEach(add);
  fiscalYears.forEach((fy) => (fy.vouchers || []).forEach(add));
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
}

export interface PartnerStatementRow {
  voucher: Voucher;
  withdrawal: number;
  deposit: number;
  /** صافي السحوبات التراكمي ضمن الفترة (السحب يزيده والإيداع ينقصه) */
  runningNet: number;
}

export interface PartnerTotals {
  withdrawals: number;
  deposits: number;
  /** صافي السحوبات = السحوبات − الإيداعات */
  net: number;
  count: number;
}

export interface MonthTotals {
  month: string; // YYYY-MM
  withdrawals: number;
  deposits: number;
}

const inRange = (date: string, from?: string, to?: string) => (!from || date >= from) && (!to || date <= to);
const round = (n: number) => Math.round(n * 100) / 100;

/** كشف المالك/الشريك لفترة. partnerId = 'all' لكل الشركاء */
export function partnerStatement(
  partnerVouchers: Voucher[],
  partnerId: string | 'all',
  from?: string,
  to?: string
): { rows: PartnerStatementRow[]; totals: PartnerTotals; months: MonthTotals[] } {
  const rows: PartnerStatementRow[] = [];
  const months = new Map<string, MonthTotals>();
  let w = 0;
  let d = 0;
  for (const v of partnerVouchers) {
    if (!isPartnerVoucher(v)) continue;
    if (partnerId !== 'all' && v.partnerId !== partnerId) continue;
    if (!inRange(v.date, from, to)) continue;
    const amt = Number(v.amount) || 0;
    const withdrawal = v.subType === 'owner_withdrawal' ? amt : 0;
    const deposit = v.subType === 'owner_deposit' ? amt : 0;
    w += withdrawal;
    d += deposit;
    rows.push({ voucher: v, withdrawal, deposit, runningNet: round(w - d) });
    const key = v.date.substring(0, 7);
    const m = months.get(key) || { month: key, withdrawals: 0, deposits: 0 };
    m.withdrawals = round(m.withdrawals + withdrawal);
    m.deposits = round(m.deposits + deposit);
    months.set(key, m);
  }
  return {
    rows,
    totals: { withdrawals: round(w), deposits: round(d), net: round(w - d), count: rows.length },
    months: [...months.values()].sort((a, b) => a.month.localeCompare(b.month)),
  };
}

/** إجماليات كل شريك في الفترة */
export function partnersSummary(
  partnerVouchers: Voucher[],
  partners: Partner[],
  from?: string,
  to?: string
): Array<{ partner: Partner; totals: PartnerTotals }> {
  return partners.map((p) => ({ partner: p, totals: partnerStatement(partnerVouchers, p.id, from, to).totals }));
}

export const isPartnerUsed = (vouchers: Voucher[], fiscalYears: FiscalYearArchive[], partnerId: string) =>
  allPartnerVouchers(vouchers, fiscalYears).some((v) => v.partnerId === partnerId);

const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const monthLabel = (ym: string) => {
  const [y, m] = ym.split('-');
  return `${MONTHS_AR[Number(m) - 1] || m} ${y}`;
};

/** تقسيم نص أسماء الشركاء (مفصولة بفاصلة عربية أو إنجليزية أو سطر جديد) */
export const parsePartnerNames = (text: string): string[] =>
  [...new Set(text.split(/[,،\n]/).map((s) => s.trim()).filter(Boolean))];
