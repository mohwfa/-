/**
 * دوال حساب الأرصدة (نقية وقابلة للاختبار).
 * يستخدمها سياق التطبيق، ويستخدمها إقفال السنة المالية على جزء محدد من الحركات.
 */
import { Employee, EmployeeTransaction, Invoice, Party, Treasury, TreasuryTransfer, Voucher } from '../types';

export interface LedgerData {
  invoices: Invoice[];
  vouchers: Voucher[];
  transfers: TreasuryTransfer[];
  employeeTransactions: EmployeeTransaction[];
}

export type PartyBalance = { debit: number; credit: number; net: number; status: 'debit' | 'credit' | 'balanced' };
export type EmployeeBalance = {
  entitlements: number;
  paidAndDeducted: number;
  net: number;
  status: 'credit' | 'debit' | 'balanced';
};

export function computeTreasuryBalance(treasury: Treasury | undefined, data: LedgerData): number {
  if (!treasury) return 0;
  const treasuryId = treasury.id;
  let balance = Number(treasury.openingBalance) || 0;

  data.invoices.forEach((inv) => {
    if (inv.treasuryId === treasuryId && inv.paidAmount > 0) {
      if (inv.type === 'sale') balance += Number(inv.paidAmount);
      else if (inv.type === 'purchase' || inv.type === 'expense') balance -= Number(inv.paidAmount);
    }
  });

  data.vouchers.forEach((v) => {
    if (v.treasuryId === treasuryId) {
      if (v.type === 'receipt') balance += Number(v.amount);
      else if (v.type === 'payment') balance -= Number(v.amount);
    }
  });

  // حركات موظفين نقدية قديمة غير مرتبطة بسند
  data.employeeTransactions.forEach((tx) => {
    if (tx.treasuryId === treasuryId && !tx.voucherId && (tx.type === 'advance' || tx.type === 'payout')) {
      balance -= Number(tx.amount);
    }
  });

  data.transfers.forEach((tr) => {
    if (tr.toTreasuryId === treasuryId) balance += Number(tr.amount);
    if (tr.fromTreasuryId === treasuryId) balance -= Number(tr.amount);
  });

  return balance;
}

export function computePartyBalance(party: Party | undefined, data: LedgerData): PartyBalance {
  if (!party) return { debit: 0, credit: 0, net: 0, status: 'balanced' };
  let debit = 0;
  let credit = 0;

  if (party.openingBalance > 0) {
    if (party.openingBalanceType === 'debit') debit += Number(party.openingBalance);
    else credit += Number(party.openingBalance);
  }

  data.invoices.forEach((inv) => {
    if (inv.partyId !== party.id) return;
    if (inv.type === 'sale') {
      debit += Number(inv.totalAmount);
      if (inv.paidAmount > 0) credit += Number(inv.paidAmount);
    } else if (inv.type === 'purchase' || inv.type === 'expense') {
      credit += Number(inv.totalAmount);
      if (inv.paidAmount > 0) debit += Number(inv.paidAmount);
    }
  });

  data.vouchers.forEach((v) => {
    if (v.partyId !== party.id) return;
    if (v.type === 'receipt') credit += Number(v.amount);
    else if (v.type === 'payment') debit += Number(v.amount);
  });

  const net = debit - credit;
  const status: PartyBalance['status'] = net > 0.001 ? 'debit' : net < -0.001 ? 'credit' : 'balanced';
  return { debit, credit, net, status };
}

export function computeEmployeeBalance(employee: Employee | undefined, data: LedgerData): EmployeeBalance {
  if (!employee) return { entitlements: 0, paidAndDeducted: 0, net: 0, status: 'balanced' };
  let entitlements = 0; // له
  let paidAndDeducted = 0; // عليه / صُرف له

  if (employee.openingBalance && employee.openingBalance > 0) {
    if (employee.openingBalanceType === 'credit') entitlements += Number(employee.openingBalance);
    else paidAndDeducted += Number(employee.openingBalance);
  }

  const txs = data.employeeTransactions.filter((tx) => tx.employeeId === employee.id);
  txs.forEach((tx) => {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'salary' || tx.type === 'commission' || tx.type === 'bonus') entitlements += amt;
    else if (tx.type === 'advance' || tx.type === 'deduction' || tx.type === 'payout') paidAndDeducted += amt;
  });

  const trackedVoucherIds = new Set(txs.map((tx) => tx.voucherId).filter(Boolean));
  data.vouchers.forEach((v) => {
    if (v.employeeId !== employee.id || trackedVoucherIds.has(v.id)) return;
    if (v.type === 'payment') {
      // سند صرف للموظف غير مسجل كحركة في حسابه
      paidAndDeducted += Number(v.amount);
    } else if (v.type === 'receipt') {
      // سند قبض من الموظف (رد سلفة مثلاً) يخفض ما عليه
      entitlements += Number(v.amount);
    }
  });

  const net = entitlements - paidAndDeducted;
  const status: EmployeeBalance['status'] = net > 0.001 ? 'credit' : net < -0.001 ? 'debit' : 'balanced';
  return { entitlements, paidAndDeducted, net, status };
}

/** نهاية السنة المالية بصيغة YYYY-12-31 (أو null إذا لم تكن السنة رقماً من 4 خانات) */
export function fiscalYearEnd(year: string): string | null {
  return /^\d{4}$/.test(year) ? `${year}-12-31` : null;
}

/** تقسيم الحركات إلى ما يخص السنة المُقفلة (وما قبلها) وما بعدها */
export function splitLedgerByYear(data: LedgerData, year: string): { closed: LedgerData; remaining: LedgerData } {
  const end = fiscalYearEnd(year);
  const inClosed = (date: string | undefined) => !end || !date || date.substring(0, 10) <= end;
  const split = <T extends { date: string }>(items: T[]) => ({
    closed: items.filter((i) => inClosed(i.date)),
    remaining: items.filter((i) => !inClosed(i.date)),
  });
  const inv = split(data.invoices);
  const vou = split(data.vouchers);
  const tr = split(data.transfers);
  const etx = split(data.employeeTransactions);
  return {
    closed: { invoices: inv.closed, vouchers: vou.closed, transfers: tr.closed, employeeTransactions: etx.closed },
    remaining: {
      invoices: inv.remaining,
      vouchers: vou.remaining,
      transfers: tr.remaining,
      employeeTransactions: etx.remaining,
    },
  };
}

/** معرّف فريد للسجلات (لا يتكرر حتى عند إنشاء عدة سجلات في نفس الجزء من الثانية) */
export function newId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').substring(0, 12)
      : Math.random().toString(36).substring(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/** رقم مستند تسلسلي بالبادئة المحددة، مثل PAY-SAL-0007 */
export function nextDocumentNumber(prefix: string, existingNumbers: Array<string | undefined>): string {
  let max = 0;
  const re = new RegExp(`^${prefix.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}-(\\d+)$`);
  existingNumbers.forEach((n) => {
    const m = n ? re.exec(n) : null;
    if (m) max = Math.max(max, parseInt(m[1], 10));
  });
  return `${prefix}-${String(max + 1).padStart(4, '0')}`;
}
