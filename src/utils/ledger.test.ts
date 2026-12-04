import { test } from 'node:test';
import assert from 'node:assert';
import {
  computeEmployeeBalance,
  computePartyBalance,
  computeTreasuryBalance,
  newId,
  nextDocumentNumber,
  splitLedgerByYear,
  LedgerData,
} from './ledger';
import { Employee, Invoice, Party, Treasury, Voucher } from '../types';

const party = { id: 'p1', name: 'ع', type: 'customer', phone: '', address: '', openingBalance: 0, openingBalanceType: 'debit', createdAt: '2025-01-01' } as Party;
const treasury = { id: 't1', name: 'خ', type: 'cash', openingBalance: -50, createdAt: '2025-01-01' } as Treasury;
const emp = { id: 'e1', name: 'م', baseSalary: 1000, status: 'active', createdAt: '2025-01-01' } as Employee;

const inv = (id: string, date: string, total: number, paid = 0): Invoice =>
  ({ id, invoiceNumber: id, type: 'sale', partyId: 'p1', partyName: 'ع', date, totalAmount: total, paidAmount: paid, paymentStatus: paid ? 'partial' : 'credit', treasuryId: paid ? 't1' : undefined } as Invoice);

const empty: LedgerData = { invoices: [], vouchers: [], transfers: [], employeeTransactions: [] };

test('fiscal split keeps transactions dated after year end out of rolled balances', () => {
  const data: LedgerData = { ...empty, invoices: [inv('a', '2025-12-31', 100, 40), inv('b', '2026-01-02', 70)] };
  const { closed, remaining } = splitLedgerByYear(data, '2025');
  assert.deepStrictEqual(closed.invoices.map((i) => i.id), ['a']);
  assert.deepStrictEqual(remaining.invoices.map((i) => i.id), ['b']);
  assert.strictEqual(computePartyBalance(party, closed).net, 60);
  assert.strictEqual(computeTreasuryBalance(treasury, closed), -10);
});

test('employee receipt voucher (advance repayment) reduces what the employee owes', () => {
  const vouchers = [
    { id: 'v1', type: 'payment', employeeId: 'e1', amount: 300, date: '2026-01-01' },
    { id: 'v2', type: 'receipt', employeeId: 'e1', amount: 100, date: '2026-01-05' },
  ] as Voucher[];
  const b = computeEmployeeBalance(emp, { ...empty, vouchers });
  assert.strictEqual(b.net, -200);
  assert.strictEqual(b.status, 'debit');
});

test('voucher payments tracked by an employee transaction are not double counted', () => {
  const vouchers = [{ id: 'v1', type: 'payment', employeeId: 'e1', amount: 300, date: '2026-01-01' }] as Voucher[];
  const employeeTransactions = [
    { id: 'x', employeeId: 'e1', employeeName: 'م', type: 'payout', amount: 300, date: '2026-01-01', month: '2026-01', voucherId: 'v1', createdAt: '', createdBy: '' },
  ] as LedgerData['employeeTransactions'];
  assert.strictEqual(computeEmployeeBalance(emp, { ...empty, vouchers, employeeTransactions }).net, -300);
});

test('nextDocumentNumber is sequential per prefix', () => {
  assert.strictEqual(nextDocumentNumber('PAY-SAL', []), 'PAY-SAL-0001');
  assert.strictEqual(nextDocumentNumber('PAY-SAL', ['PAY-SAL-0009', 'PAY-SAL-0002', 'DEP-0050', undefined]), 'PAY-SAL-0010');
});

test('newId does not collide in a tight loop', () => {
  const ids = new Set(Array.from({ length: 2000 }, () => newId('inv')));
  assert.strictEqual(ids.size, 2000);
});
