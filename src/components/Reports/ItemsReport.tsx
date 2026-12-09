import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Money, Num } from '../Print/DocumentParts';
import { allItemLines, customerItemPrices, purchasePriceChange, topSellingItems, priceHistory } from '../../utils/items';
import type { ItemLine } from '../../types';
import { CASH_PARTY_ID } from '../../utils/partyLabels';

const fmt = (n: number) => Number(n.toFixed(2)).toLocaleString('en-US');

export function useItemsReport(startDate: string, endDate: string) {
  const { invoices, fiscalYears, items } = useApp();
  const lines = useMemo(() => allItemLines(invoices, fiscalYears), [invoices, fiscalYears]);
  const top = useMemo(() => topSellingItems(lines, startDate, endDate), [lines, startDate, endDate]);
  const purchaseRows = useMemo(
    () =>
      items
        .map((it) => {
          const hist = priceHistory(lines, it.id, 'purchase');
          if (!hist.length) return null;
          return { item: it, last: hist[0], change: purchasePriceChange(lines, it.id) };
        })
        .filter(Boolean) as { item: (typeof items)[number]; last: ItemLine; change: ReturnType<typeof purchasePriceChange> }[],
    [items, lines]
  );
  return { lines, top, purchaseRows };
}

/** عرض تقرير الأصناف على الشاشة */
export const ItemsReportScreen: React.FC<{ startDate: string; endDate: string }> = ({ startDate, endDate }) => {
  const { parties, settings } = useApp();
  const { lines, top, purchaseRows } = useItemsReport(startDate, endDate);
  const customers = parties.filter((p) => p.id !== CASH_PARTY_ID && p.type !== 'supplier');
  const [customerId, setCustomerId] = useState('');
  const customerRows = useMemo(() => (customerId ? customerItemPrices(lines, customerId) : []), [lines, customerId]);
  const totalSales = top.reduce((a, r) => a + r.total, 0);

  const card = 'bg-white rounded-2xl border border-slate-200 p-4 sm:p-5';
  const th = 'py-2 px-3 font-bold text-slate-500 text-xs';
  const td = 'py-2 px-3';

  return (
    <div className="space-y-5">
      <div className={card}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-extrabold text-slate-900">الأصناف الأكثر مبيعاً</h3>
          <span className="text-xs text-slate-500">
            من {startDate} إلى {endDate}
          </span>
        </div>
        {top.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">لا توجد مبيعات بأصناف مسجلة في هذه الفترة.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200">
                <tr>
                  <th className={th}>#</th>
                  <th className={th}>الصنف</th>
                  <th className={th}>الكمية المباعة</th>
                  <th className={th}>عدد الفواتير</th>
                  <th className={th}>قيمة المبيعات</th>
                  <th className={th}>النسبة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {top.map((r, i) => (
                  <tr key={r.itemId}>
                    <td className={`${td} text-slate-400`}>{i + 1}</td>
                    <td className={`${td} font-bold text-slate-900`}>{r.name}</td>
                    <td className={td}>
                      {fmt(r.quantity)} <span className="text-slate-400 text-xs">{r.unit}</span>
                    </td>
                    <td className={td}>{r.invoices}</td>
                    <td className={`${td} font-bold`}>
                      {fmt(r.total)} <span className="text-slate-400 text-xs">{settings.currency}</span>
                    </td>
                    <td className={td}>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${totalSales ? (r.total / totalSales) * 100 : 0}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-500">
                          {totalSales ? ((r.total / totalSales) * 100).toFixed(0) : 0}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className={card}>
          <h3 className="font-extrabold text-slate-900 mb-3">أسعار الشراء وتغيّرها</h3>
          {purchaseRows.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">لا توجد مشتريات بأصناف مسجلة بعد.</p>
          ) : (
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200">
                <tr>
                  <th className={th}>الصنف</th>
                  <th className={th}>آخر سعر</th>
                  <th className={th}>السابق</th>
                  <th className={th}>التغير</th>
                  <th className={th}>آخر مورد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchaseRows.map(({ item, last, change }) => (
                  <tr key={item.id}>
                    <td className={`${td} font-bold text-slate-900`}>{item.name}</td>
                    <td className={td}>
                      {fmt(last.unitPrice)} <span className="text-slate-400 text-xs">/{last.unit || item.unit}</span>
                    </td>
                    <td className={`${td} text-slate-500`}>{change ? fmt(change.previous) : '—'}</td>
                    <td className={td}>
                      {change && Math.abs(change.pct) >= 0.5 ? (
                        <span className={`font-bold ${change.pct > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                          {change.pct > 0 ? '▲' : '▼'} {Math.abs(change.pct).toFixed(1)}%
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className={`${td} text-slate-500 text-xs`}>
                      {last.partyName}
                      <span className="block text-slate-400">{last.date}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="font-extrabold text-slate-900">بكم بعنا للزبون؟</h3>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">اختر الزبون...</option>
              {customers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          {!customerId ? (
            <p className="text-sm text-slate-400 py-6 text-center">اختر زبوناً لعرض آخر سعر بيع لكل صنف اشتراه.</p>
          ) : customerRows.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">لا توجد مبيعات بأصناف لهذا الزبون.</p>
          ) : (
            <table className="w-full text-sm text-right">
              <thead className="border-b border-slate-200">
                <tr>
                  <th className={th}>الصنف</th>
                  <th className={th}>آخر سعر</th>
                  <th className={th}>الكمية</th>
                  <th className={th}>التاريخ</th>
                  <th className={th}>الفاتورة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customerRows.map((l) => (
                  <tr key={l.itemId}>
                    <td className={`${td} font-bold text-slate-900`}>{l.itemName}</td>
                    <td className={`${td} font-bold`}>{fmt(l.unitPrice)}</td>
                    <td className={td}>
                      {fmt(l.quantity)} <span className="text-slate-400 text-xs">{l.unit}</span>
                    </td>
                    <td className={`${td} text-slate-500`}>{l.date}</td>
                    <td className={`${td} font-mono text-xs`}>{l.invoiceNumber}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

/** نسخة الطباعة: الأصناف الأكثر مبيعاً + أسعار الشراء */
export const ItemsReportPrint: React.FC<{ startDate: string; endDate: string }> = ({ startDate, endDate }) => {
  const { top, purchaseRows } = useItemsReport(startDate, endDate);
  return (
    <>
      <table className="sf-table">
        <thead>
          <tr>
            <th className="c" style={{ width: 36 }}>#</th>
            <th>الصنف</th>
            <th className="n" style={{ width: 110 }}>الكمية</th>
            <th className="n" style={{ width: 70 }}>الفواتير</th>
            <th className="n" style={{ width: 120 }}>قيمة المبيعات</th>
          </tr>
        </thead>
        <tbody>
          {top.map((r, i) => (
            <tr key={r.itemId}>
              <td className="c"><Num>{i + 1}</Num></td>
              <td style={{ fontWeight: 600 }}>{r.name}</td>
              <td className="n"><Num>{fmt(r.quantity)}</Num> {r.unit}</td>
              <td className="n"><Num>{r.invoices}</Num></td>
              <td className="n"><Money value={r.total} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {purchaseRows.length > 0 && (
        <table className="sf-table" style={{ marginTop: 14 }}>
          <thead>
            <tr>
              <th>الصنف (أسعار الشراء)</th>
              <th className="n" style={{ width: 100 }}>آخر سعر</th>
              <th className="n" style={{ width: 100 }}>السابق</th>
              <th className="n" style={{ width: 80 }}>التغير</th>
              <th style={{ width: 140 }}>آخر مورد</th>
            </tr>
          </thead>
          <tbody>
            {purchaseRows.map(({ item, last, change }) => (
              <tr key={item.id}>
                <td style={{ fontWeight: 600 }}>{item.name}</td>
                <td className="n"><Money value={last.unitPrice} /></td>
                <td className="n">{change ? <Money value={change.previous} /> : '—'}</td>
                <td className="n"><Num>{change ? `${change.pct > 0 ? '+' : ''}${change.pct.toFixed(1)}%` : '—'}</Num></td>
                <td>{last.partyName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
};

/** نص CSV لتقرير الأصناف */
export function itemsReportCsv(top: ReturnType<typeof topSellingItems>, currency: string): string {
  let csv = `الصنف,الكمية,الوحدة,عدد الفواتير,قيمة المبيعات (${currency})\n`;
  top.forEach((r) => {
    csv += `"${r.name}",${r.quantity},"${r.unit || ''}",${r.invoices},${r.total}\n`;
  });
  return csv;
}
