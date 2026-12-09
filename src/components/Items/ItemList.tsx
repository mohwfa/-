import React, { useMemo, useState } from 'react';
import { Package, Plus, Search, Pencil, Trash2, History, Ruler, X, TrendingUp, TrendingDown } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Item, ItemUsage } from '../../types';
import {
  allItemLines,
  DEFAULT_UNITS,
  lastPrice,
  priceHistory,
  purchasePriceChange,
  USAGE_LABELS,
} from '../../utils/items';

const fmt = (n: number) => Number(n.toFixed(2)).toLocaleString('en-US');
const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm bg-white';

const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({
  title,
  onClose,
  children,
  wide,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
    <div className={`bg-white rounded-2xl shadow-2xl w-full ${wide ? 'max-w-2xl' : 'max-w-md'} max-h-[90vh] flex flex-col`}>
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <h3 className="font-extrabold text-slate-900">{title}</h3>
        <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="p-5 overflow-y-auto">{children}</div>
    </div>
  </div>
);

/** نافذة إضافة/تعديل صنف */
const ItemForm: React.FC<{ item?: Item | null; onClose: () => void }> = ({ item, onClose }) => {
  const { items, settings, addItem, updateItem, updateSettings, addToast } = useApp();
  const units = settings.units && settings.units.length ? settings.units : DEFAULT_UNITS;
  const [name, setName] = useState(item?.name || '');
  const [unit, setUnit] = useState(item?.unit || units[0]);
  const [newUnit, setNewUnit] = useState('');
  const [usage, setUsage] = useState<ItemUsage>(item?.usage || 'both');
  const [notes, setNotes] = useState(item?.notes || '');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return addToast('error', 'اكتب اسم الصنف');
    if (items.some((i) => i.id !== item?.id && i.name.trim() === n)) return addToast('error', 'يوجد صنف بنفس الاسم');
    let finalUnit = unit;
    if (unit === '__new') {
      finalUnit = newUnit.trim();
      if (!finalUnit) return addToast('error', 'اكتب اسم الوحدة الجديدة');
      if (!units.includes(finalUnit)) updateSettings({ units: [...units, finalUnit] });
    }
    if (item) {
      updateItem(item.id, { name: n, unit: finalUnit, usage, notes: notes.trim() || undefined });
      addToast('success', 'تم حفظ الصنف');
    } else {
      addItem({ name: n, unit: finalUnit, usage, notes: notes.trim() || undefined });
      addToast('success', 'تمت إضافة الصنف', n);
    }
    onClose();
  };

  return (
    <Modal title={item ? 'تعديل صنف' : 'صنف جديد'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم الصنف</label>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="مثال: بلاط 60×60" />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">الوحدة</label>
          <select value={unit} onChange={(e) => setUnit(e.target.value)} className={inputCls}>
            {(item?.unit && !units.includes(item.unit) ? [item.unit, ...units] : units).map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
            <option value="__new">+ وحدة جديدة...</option>
          </select>
          {unit === '__new' && (
            <input
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              className={`${inputCls} mt-2`}
              placeholder="مثال: متر طولي"
            />
          )}
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">يظهر في</label>
          <div className="grid grid-cols-3 gap-2">
            {(['sale', 'purchase', 'both'] as ItemUsage[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUsage(u)}
                className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  usage === u ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {u === 'both' ? 'الاثنين' : USAGE_LABELS[u]}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">ملاحظات (اختياري)</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm text-slate-600 hover:bg-slate-100 cursor-pointer">
            إلغاء
          </button>
          <button type="submit" className="px-5 py-2 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer">
            حفظ
          </button>
        </div>
      </form>
    </Modal>
  );
};

/** إدارة وحدات القياس */
const UnitsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { settings, items, updateSettings, addToast } = useApp();
  const units = settings.units && settings.units.length ? settings.units : DEFAULT_UNITS;
  const [newUnit, setNewUnit] = useState('');

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const u = newUnit.trim();
    if (!u) return;
    if (units.includes(u)) return addToast('error', 'الوحدة موجودة مسبقاً');
    updateSettings({ units: [...units, u] });
    setNewUnit('');
  };
  const remove = (u: string) => {
    const used = items.filter((i) => i.unit === u).length;
    if (used) return addToast('error', 'لا يمكن حذف هذه الوحدة', `مستخدمة في ${used} صنف`);
    updateSettings({ units: units.filter((x) => x !== u) });
  };

  return (
    <Modal title="وحدات القياس" onClose={onClose}>
      <form onSubmit={add} className="flex gap-2 mb-4">
        <input value={newUnit} onChange={(e) => setNewUnit(e.target.value)} className={inputCls} placeholder="وحدة جديدة، مثال: متر طولي" />
        <button type="submit" className="px-4 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer shrink-0">
          إضافة
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        {units.map((u) => (
          <span key={u} className="inline-flex items-center gap-1.5 pr-3 pl-1.5 py-1 rounded-full bg-slate-100 text-sm text-slate-700">
            {u}
            <button onClick={() => remove(u)} title="حذف" className="p-0.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-white cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </span>
        ))}
      </div>
    </Modal>
  );
};

/** سجل أسعار صنف */
const PriceHistoryModal: React.FC<{ item: Item; onClose: () => void }> = ({ item, onClose }) => {
  const { invoices, fiscalYears, settings } = useApp();
  const lines = useMemo(() => allItemLines(invoices, fiscalYears), [invoices, fiscalYears]);
  const [kind, setKind] = useState<'sale' | 'purchase'>(item.usage === 'purchase' ? 'purchase' : 'sale');
  const rows = priceHistory(lines, item.id, kind);

  return (
    <Modal title={`سجل أسعار: ${item.name}`} onClose={onClose} wide>
      <div className="inline-flex p-1 bg-slate-100 rounded-xl mb-4 text-sm">
        {(['sale', 'purchase'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setKind(k)}
            className={`px-4 py-1.5 rounded-lg font-bold cursor-pointer ${kind === k ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'}`}
          >
            {k === 'sale' ? 'أسعار البيع' : 'أسعار الشراء'}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400 py-8 text-center">لا توجد فواتير بهذا الصنف بعد.</p>
      ) : (
        <table className="w-full text-sm text-right">
          <thead className="border-b border-slate-200 text-xs text-slate-500">
            <tr>
              <th className="py-2 px-2">التاريخ</th>
              <th className="py-2 px-2">{kind === 'sale' ? 'الزبون' : 'المورد'}</th>
              <th className="py-2 px-2">الكمية</th>
              <th className="py-2 px-2">السعر</th>
              <th className="py-2 px-2">الفاتورة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((l, i) => {
              const prev = rows[i + 1];
              const up = prev && l.unitPrice > prev.unitPrice;
              const down = prev && l.unitPrice < prev.unitPrice;
              return (
                <tr key={i}>
                  <td className="py-2 px-2 text-slate-500">{l.date}</td>
                  <td className="py-2 px-2">{l.partyName}</td>
                  <td className="py-2 px-2">
                    {fmt(l.quantity)} <span className="text-xs text-slate-400">{l.unit}</span>
                  </td>
                  <td className="py-2 px-2 font-bold">
                    <span className="inline-flex items-center gap-1">
                      {fmt(l.unitPrice)} <span className="text-xs font-normal text-slate-400">{settings.currency}</span>
                      {up && <TrendingUp className="w-3.5 h-3.5 text-rose-500" />}
                      {down && <TrendingDown className="w-3.5 h-3.5 text-emerald-500" />}
                    </span>
                  </td>
                  <td className="py-2 px-2 font-mono text-xs">{l.invoiceNumber}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Modal>
  );
};

export const ItemList: React.FC = () => {
  const { items, invoices, fiscalYears, settings, deleteItem, currentUser } = useApp();
  const canEdit = currentUser.permissions.canManageInvoices;
  const lines = useMemo(() => allItemLines(invoices, fiscalYears), [invoices, fiscalYears]);
  const [tab, setTab] = useState<'all' | 'sale' | 'purchase'>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Item | null | undefined>(undefined);
  const [history, setHistory] = useState<Item | null>(null);
  const [showUnits, setShowUnits] = useState(false);

  const filtered = items
    .filter((i) => tab === 'all' || i.usage === tab || i.usage === 'both')
    .filter((i) => !search.trim() || i.name.includes(search.trim()))
    .sort((a, b) => a.name.localeCompare(b.name, 'ar'));

  const count = (k: 'sale' | 'purchase') => items.filter((i) => i.usage === k || i.usage === 'both').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
          <Package className="w-6 h-6 text-slate-400" />
          <span>الأصناف</span>
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowUnits(true)}
            className="px-3.5 py-2.5 rounded-xl text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
          >
            <Ruler className="w-4 h-4" />
            الوحدات
          </button>
          {canEdit && (
            <button
              onClick={() => setEditing(null)}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              صنف جديد
            </button>
          )}
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div className="inline-flex p-1 bg-slate-100 rounded-xl text-xs font-bold">
            {(
              [
                ['all', `الكل (${items.length})`],
                ['sale', `مبيعات (${count('sale')})`],
                ['purchase', `مشتريات (${count('purchase')})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`px-3.5 py-1.5 rounded-lg cursor-pointer ${tab === k ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم الصنف..."
              className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-400">
            {items.length === 0
              ? 'لا توجد أصناف بعد. أضف صنفاً من زر «صنف جديد» أو مباشرة من داخل الفاتورة.'
              : 'لا توجد نتائج مطابقة.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-bold">الصنف</th>
                  <th className="py-3 px-4 font-bold">الوحدة</th>
                  <th className="py-3 px-4 font-bold">يظهر في</th>
                  <th className="py-3 px-4 font-bold">آخر سعر بيع</th>
                  <th className="py-3 px-4 font-bold">آخر سعر شراء</th>
                  <th className="py-3 px-4 font-bold w-32"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((it) => {
                  const sale = it.usage !== 'purchase' ? lastPrice(lines, it.id, 'sale') : null;
                  const buy = it.usage !== 'sale' ? lastPrice(lines, it.id, 'purchase') : null;
                  const change = it.usage !== 'sale' ? purchasePriceChange(lines, it.id) : null;
                  return (
                    <tr key={it.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{it.name}</div>
                        {it.notes && <div className="text-xs text-slate-400">{it.notes}</div>}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{it.unit}</td>
                      <td className="py-3 px-4 text-slate-500 text-xs">{USAGE_LABELS[it.usage]}</td>
                      <td className="py-3 px-4">
                        {sale ? (
                          <>
                            <b>{fmt(sale.price)}</b> <span className="text-xs text-slate-400">{settings.currency}</span>
                          </>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {buy ? (
                          <span className="inline-flex items-center gap-1.5">
                            <b>{fmt(buy.price)}</b> <span className="text-xs text-slate-400">{settings.currency}</span>
                            {change && Math.abs(change.pct) >= 0.5 && (
                              <span className={`text-xs font-bold ${change.pct > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                {change.pct > 0 ? '▲' : '▼'} {Math.abs(change.pct).toFixed(0)}%
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setHistory(it)}
                            title="سجل الأسعار"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                          >
                            <History className="w-4 h-4" />
                          </button>
                          {canEdit && (
                            <>
                              <button
                                onClick={() => setEditing(it)}
                                title="تعديل"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => confirm(`حذف الصنف «${it.name}»؟`) && deleteItem(it.id)}
                                title="حذف"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing !== undefined && <ItemForm item={editing} onClose={() => setEditing(undefined)} />}
      {history && <PriceHistoryModal item={history} onClose={() => setHistory(null)} />}
      {showUnits && <UnitsModal onClose={() => setShowUnits(false)} />}
    </div>
  );
};
