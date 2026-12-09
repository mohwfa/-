import { test } from 'node:test';
import assert from 'node:assert';
import type { Invoice } from '../types';
import {
  extractItemLines,
  lastPrice,
  parseNum,
  purchasePriceChange,
  topSellingItems,
  customerItemPrices,
  itemsForInvoiceType,
  allItemLines,
} from './items';

const inv = (over: Partial<Invoice>): Invoice =>
  ({
    id: Math.random().toString(36),
    invoiceNumber: 'X',
    type: 'sale',
    partyId: 'c1',
    partyName: 'زبون 1',
    date: '2026-01-01',
    totalAmount: 0,
    paidAmount: 0,
    paymentStatus: 'paid',
    createdAt: '',
    createdBy: '',
    manualItems: [],
    ...over,
  }) as Invoice;

const row = (itemId: string | undefined, q: string, p: string, unit = 'قطعة') => ({
  serial: '1',
  name: itemId || 'حر',
  itemId,
  quantity: q,
  unitPrice: p,
  totalPrice: String(Number(q) * Number(p)),
  unit,
});

const invoices: Invoice[] = [
  inv({ invoiceNumber: 'S1', date: '2026-01-05', manualItems: [row('a', '2', '100'), row(undefined, '1', '5')] }),
  inv({ invoiceNumber: 'S2', date: '2026-02-05', partyId: 'c2', partyName: 'زبون 2', manualItems: [row('a', '1', '120'), row('b', '10', '3')] }),
  inv({ invoiceNumber: 'P1', type: 'purchase', partyId: 's1', date: '2026-01-02', manualItems: [row('a', '5', '80')] }),
  inv({ invoiceNumber: 'P2', type: 'purchase', partyId: 's1', date: '2026-03-02', manualItems: [row('a', '5', '88')] }),
];

test('parseNum accepts Arabic digits and separators', () => {
  assert.strictEqual(parseNum('١٢٫٥'), 12.5);
  assert.strictEqual(parseNum('1,250'), 1250);
  assert.ok(Number.isNaN(parseNum('')));
});

test('extractItemLines skips free-text rows', () => {
  const lines = extractItemLines(invoices);
  assert.strictEqual(lines.length, 5);
  assert.ok(lines.every((l) => l.itemId));
});

test('lastPrice prefers same customer, then any customer', () => {
  const lines = extractItemLines(invoices);
  assert.strictEqual(lastPrice(lines, 'a', 'sale', 'c1')?.price, 100);
  assert.strictEqual(lastPrice(lines, 'a', 'sale', 'c1')?.sameParty, true);
  assert.strictEqual(lastPrice(lines, 'a', 'sale', 'c9')?.price, 120);
  assert.strictEqual(lastPrice(lines, 'a', 'sale', 'c9')?.sameParty, false);
  assert.strictEqual(lastPrice(lines, 'a', 'purchase')?.price, 88);
  assert.strictEqual(lastPrice(lines, 'zzz', 'sale'), null);
});

test('purchasePriceChange compares last two purchase prices', () => {
  const ch = purchasePriceChange(extractItemLines(invoices), 'a');
  assert.ok(ch);
  assert.strictEqual(ch!.last, 88);
  assert.strictEqual(ch!.previous, 80);
  assert.strictEqual(Math.round(ch!.pct), 10);
  assert.strictEqual(purchasePriceChange(extractItemLines(invoices), 'b'), null);
});

test('topSellingItems aggregates sales only within the period', () => {
  const lines = extractItemLines(invoices);
  const all = topSellingItems(lines);
  assert.deepStrictEqual(all.map((r) => [r.itemId, r.quantity, r.total]), [
    ['a', 3, 320],
    ['b', 10, 30],
  ]);
  const feb = topSellingItems(lines, '2026-02-01', '2026-02-28');
  assert.deepStrictEqual(feb.map((r) => r.itemId), ['a', 'b']);
  assert.strictEqual(feb[0].total, 120);
});

test('customerItemPrices returns the latest price per item for one customer', () => {
  const rows = customerItemPrices(extractItemLines(invoices), 'c2');
  assert.deepStrictEqual(rows.map((r) => [r.itemId, r.unitPrice]), [
    ['a', 120],
    ['b', 3],
  ]);
});

test('itemsForInvoiceType filters by usage; expenses use purchase items', () => {
  const items = [
    { id: '1', name: 'x', unit: 'قطعة', usage: 'sale' as const, createdAt: '' },
    { id: '2', name: 'y', unit: 'قطعة', usage: 'purchase' as const, createdAt: '' },
    { id: '3', name: 'z', unit: 'قطعة', usage: 'both' as const, createdAt: '' },
  ];
  assert.deepStrictEqual(itemsForInvoiceType(items, 'sale').map((i) => i.id), ['1', '3']);
  assert.deepStrictEqual(itemsForInvoiceType(items, 'expense').map((i) => i.id), ['2', '3']);
});

test('allItemLines includes archived fiscal-year lines', () => {
  const archived = extractItemLines([invoices[0]]);
  const lines = allItemLines([], [{ itemLines: archived } as never]);
  assert.strictEqual(lines.length, 1);
});
