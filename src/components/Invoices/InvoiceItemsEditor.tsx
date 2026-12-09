import React, { useMemo } from 'react';
import { Plus, Trash2, TrendingDown, TrendingUp, BookmarkPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { InvoiceManualItem, InvoiceType } from '../../types';
import { computeManualItemTotal } from '../../utils/invoicePrintItems';
import { CASH_PARTY_ID } from '../../utils/partyLabels';
import { allItemLines, DEFAULT_UNITS, itemsForInvoiceType, lastPrice, parseNum } from '../../utils/items';

interface Props {
  type: InvoiceType;
  partyId: string;
  rows: InvoiceManualItem[];
  onChange: (rows: InvoiceManualItem[]) => void;
  /** الفاتورة الجاري تعديلها، لاستبعادها من سجل الأسعار */
  excludeInvoiceId?: string;
}

const fmt = (n: number) => Number(n.toFixed(2)).toLocaleString('en-US');

export const InvoiceItemsEditor: React.FC<Props> = ({ type, partyId, rows, onChange, excludeInvoiceId }) => {
  const { items, invoices, fiscalYears, settings, addItem, addToast } = useApp();
  const units = settings.units && settings.units.length ? settings.units : DEFAULT_UNITS;
  const available = useMemo(() => itemsForInvoiceType(items, type), [items, type]);
  const lines = useMemo(
    () => allItemLines(excludeInvoiceId ? invoices.filter((i) => i.id !== excludeInvoiceId) : invoices, fiscalYears),
    [invoices, fiscalYears, excludeInvoiceId]
  );
  const realParty = partyId && partyId !== CASH_PARTY_ID ? partyId : undefined;
  const listId = `items-list-${type}`;

  const update = (idx: number, patch: Partial<InvoiceManualItem>) => {
    onChange(
      rows.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if ('quantity' in patch || 'unitPrice' in patch) {
          const auto = computeManualItemTotal(next.quantity, next.unitPrice);
          if (auto !== null) next.totalPrice = auto;
        }
        return next;
      })
    );
  };

  const suggestedPrice = (itemId: string) => lastPrice(lines, itemId, type, realParty)?.price;

  const onNameChange = (idx: number, name: string) => {
    const match = available.find((it) => it.name.trim() === name.trim());
    const row = rows[idx];
    if (match) {
      const price = row.unitPrice ? undefined : suggestedPrice(match.id);
      update(idx, {
        name: match.name,
        itemId: match.id,
        unit: match.unit,
        ...(price !== undefined ? { unitPrice: String(price) } : {}),
      });
    } else {
      update(idx, { name, itemId: undefined });
    }
  };

  const saveAsItem = (idx: number) => {
    const row = rows[idx];
    const name = row.name.trim();
    if (!name) return;
    const existing = items.find((it) => it.name.trim() === name);
    const item =
      existing ||
      addItem({ name, unit: row.unit || units[0], usage: type === 'sale' ? 'sale' : 'purchase' });
    update(idx, { itemId: item.id, unit: row.unit || item.unit });
    if (!existing) addToast('success', 'تمت إضافة الصنف إلى القائمة', name);
  };

  const addRow = () =>
    onChange([...rows, { serial: String(rows.length + 1), name: '', quantity: '1', unitPrice: '', totalPrice: '', unit: units[0] }]);

  const hint = (row: InvoiceManualItem) => {
    if (!row.itemId) return null;
    const lp = lastPrice(lines, row.itemId, type, realParty);
    if (!lp) return <span className="text-slate-400">لا يوجد سعر سابق لهذا الصنف</span>;
    const current = parseNum(row.unitPrice);
    const diff = Number.isFinite(current) && lp.price > 0 ? ((current - lp.price) / lp.price) * 100 : 0;
    const who =
      type === 'sale' ? (lp.sameParty ? 'لهذا الزبون' : `(${lp.partyName})`) : lp.partyName ? `من ${lp.partyName}` : '';
    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="text-slate-500">
          آخر سعر {type === 'sale' ? 'بيع' : 'شراء'} {who}: <b className="text-slate-700">{fmt(lp.price)}</b> يوم {lp.date}
        </span>
        {Math.abs(diff) >= 0.5 && (
          <span className={`inline-flex items-center gap-0.5 font-bold ${diff > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
            {diff > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {diff > 0 ? 'أعلى' : 'أقل'} بـ {Math.abs(diff).toFixed(0)}%
          </span>
        )}
      </span>
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-700">الأصناف</span>
        <button
          type="button"
          onClick={addRow}
          className="px-2.5 py-1 text-emerald-700 hover:bg-emerald-50 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          إضافة صنف
        </button>
      </div>

      <datalist id={listId}>
        {available.map((it) => (
          <option key={it.id} value={it.name} />
        ))}
      </datalist>

      {rows.length > 0 && (
        <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
          <div className="hidden sm:grid grid-cols-[1fr_70px_100px_90px_90px_32px] gap-2 px-2.5 py-1.5 text-[11px] font-bold text-slate-500 bg-slate-50 rounded-t-xl">
            <span>الصنف</span>
            <span className="text-center">الكمية</span>
            <span className="text-center">الوحدة</span>
            <span className="text-center">السعر</span>
            <span className="text-center">الإجمالي</span>
            <span />
          </div>
          {rows.map((row, idx) => {
            const unitOptions = row.unit && !units.includes(row.unit) ? [row.unit, ...units] : units;
            return (
              <div key={idx} className="px-2.5 py-2 space-y-1">
                <div className="grid grid-cols-2 sm:grid-cols-[1fr_70px_100px_90px_90px_32px] gap-2 items-center">
                  <div className="col-span-2 sm:col-span-1 relative">
                    <input
                      type="text"
                      list={listId}
                      aria-label={`الصنف ${idx + 1}`}
                      value={row.name}
                      onChange={(e) => onNameChange(idx, e.target.value)}
                      placeholder="اكتب اسم الصنف..."
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                        row.itemId ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200'
                      }`}
                    />
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`الكمية ${idx + 1}`}
                    value={row.quantity || ''}
                    onChange={(e) => update(idx, { quantity: e.target.value })}
                    placeholder="0"
                    className="w-full px-1.5 py-1.5 rounded-lg border border-slate-200 text-center font-mono text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <select
                    aria-label={`الوحدة ${idx + 1}`}
                    value={row.unit || ''}
                    onChange={(e) => update(idx, { unit: e.target.value })}
                    className="w-full px-1.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                  >
                    <option value="">—</option>
                    {unitOptions.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`السعر ${idx + 1}`}
                    value={row.unitPrice || ''}
                    onChange={(e) => update(idx, { unitPrice: e.target.value })}
                    placeholder="0.00"
                    className="w-full px-1.5 py-1.5 rounded-lg border border-slate-200 text-center font-mono text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`الإجمالي ${idx + 1}`}
                    value={row.totalPrice}
                    onChange={(e) => update(idx, { totalPrice: e.target.value })}
                    placeholder="0.00"
                    className="w-full px-1.5 py-1.5 rounded-lg border border-slate-200 text-center font-mono text-xs font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    aria-label={`حذف الصنف ${idx + 1}`}
                    onClick={() => onChange(rows.filter((_, i) => i !== idx))}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer justify-self-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[11px] min-h-[14px]">
                  {row.itemId
                    ? hint(row)
                    : row.name.trim() && (
                        <button
                          type="button"
                          onClick={() => saveAsItem(idx)}
                          className="inline-flex items-center gap-1 text-emerald-700 font-bold hover:underline cursor-pointer"
                        >
                          <BookmarkPlus className="w-3 h-3" />
                          حفظ «{row.name.trim()}» في قائمة الأصناف
                        </button>
                      )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
