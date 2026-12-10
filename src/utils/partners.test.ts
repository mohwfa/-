import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allPartnerVouchers, partnerStatement, partnersSummary, parsePartnerNames, isPartnerUsed, monthLabel } from './partners';
import type { FiscalYearArchive, Partner, Voucher } from '../types';

const v = (id: string, subType: Voucher['subType'], partnerId: string, amount: number, date: string): Voucher => ({
  id,
  voucherNumber: id,
  type: subType === 'owner_deposit' ? 'receipt' : 'payment',
  subType,
  partyType: 'partner',
  partnerId,
  partnerName: partnerId,
  amount,
  paymentMethod: 'cash',
  treasuryId: 't1',
  date,
  createdBy: 'x',
  createdAt: `${date}T00:00:00Z`,
});

const current = [
  v('a', 'owner_withdrawal', 'p1', 1000, '2026-02-03'),
  v('b', 'owner_withdrawal', 'p1', 500, '2026-02-20'),
  v('c', 'owner_deposit', 'p1', 300, '2026-03-01'),
  v('d', 'owner_withdrawal', 'p2', 700, '2026-03-05'),
  v('e', 'supplier_payment', 'p1', 9999, '2026-03-05'),
];
const archived = { vouchers: [v('z', 'owner_withdrawal', 'p1', 200, '2025-12-15')] } as unknown as FiscalYearArchive;

test('allPartnerVouchers merges archives, skips other vouchers, sorts by date', () => {
  const all = allPartnerVouchers(current, [archived]);
  assert.deepEqual(all.map((x) => x.id), ['z', 'a', 'b', 'c', 'd']);
});

test('partnerStatement totals, running net and monthly summary', () => {
  const all = allPartnerVouchers(current, [archived]);
  const s = partnerStatement(all, 'p1', '2026-01-01', '2026-12-31');
  assert.equal(s.totals.withdrawals, 1500);
  assert.equal(s.totals.deposits, 300);
  assert.equal(s.totals.net, 1200);
  assert.deepEqual(s.rows.map((r) => r.runningNet), [1000, 1500, 1200]);
  assert.deepEqual(s.months, [
    { month: '2026-02', withdrawals: 1500, deposits: 0 },
    { month: '2026-03', withdrawals: 0, deposits: 300 },
  ]);
});

test('partnerStatement all partners and no range', () => {
  const s = partnerStatement(allPartnerVouchers(current, [archived]), 'all');
  assert.equal(s.totals.withdrawals, 2400);
  assert.equal(s.totals.count, 5);
});

test('partnersSummary per partner', () => {
  const partners = [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }] as Partner[];
  const rows = partnersSummary(allPartnerVouchers(current), partners, '2026-03-01', '2026-03-31');
  assert.deepEqual(rows.map((r) => r.totals.net), [-300, 700]);
});

test('helpers', () => {
  assert.deepEqual(parsePartnerNames('محمد، علي , محمد\nسالم'), ['محمد', 'علي', 'سالم']);
  assert.equal(isPartnerUsed([], [archived], 'p1'), true);
  assert.equal(isPartnerUsed(current, [], 'p3'), false);
  assert.equal(monthLabel('2026-03'), 'مارس 2026');
});
