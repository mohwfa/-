import React, { useMemo, useState } from 'react';
import { Handshake, Plus, Pencil, Trash2, FileText, X, ArrowUpCircle, ArrowDownCircle, Printer, Download, FileSpreadsheet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Invoice, Partner, Voucher, VoucherSubType, VoucherType } from '../../types';
import { allPartnerVouchers, monthLabel, partnerStatement, partnersSummary } from '../../utils/partners';
import { calculateFinancialSummary } from '../../utils/fiscalYearHelper';
import { DocPage, DocHeader, DocInfo, DocSummary, DocSectionTitle, DocSignatures, DocFooter, Money, Num } from '../Print/DocumentParts';
import { printElement, downloadPrintableHtml } from '../../utils/printHelper';
import { saveTextFile } from '../../utils/storage';
import { getPrintStyles } from '../../utils/printStyleHelper';

const fmtStr = (n: number) => Number(n.toFixed(2)).toLocaleString('en-US');
/** رقم معزول الاتجاه حتى تظهر إشارة السالب في مكانها الصحيح */
const fmt = (n: number) => <span dir="ltr">{fmtStr(n)}</span>;
const inputCls =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm bg-white';
const today = () => new Date().toISOString().substring(0, 10);

// ───────────────────────── الفترة ─────────────────────────
type Preset = 'this_month' | 'last_month' | 'this_year' | 'all' | 'custom';

export function presetRange(preset: Preset): { from: string; to: string } {
  const d = new Date();
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (preset === 'this_month') return { from: `${y}-${pad(m)}-01`, to: today() };
  if (preset === 'last_month') {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    return { from: `${py}-${pad(pm)}-01`, to: `${py}-${pad(pm)}-${pad(new Date(py, pm, 0).getDate())}` };
  }
  if (preset === 'this_year') return { from: `${y}-01-01`, to: today() };
  return { from: '', to: '' };
}

const PRESETS: Array<{ id: Preset; label: string }> = [
  { id: 'this_month', label: 'هذا الشهر' },
  { id: 'last_month', label: 'الشهر الماضي' },
  { id: 'this_year', label: 'هذه السنة' },
  { id: 'all', label: 'الكل' },
  { id: 'custom', label: 'فترة مخصصة' },
];

const PeriodPicker: React.FC<{
  preset: Preset;
  from: string;
  to: string;
  onChange: (p: Preset, from: string, to: string) => void;
}> = ({ preset, from, to, onChange }) => (
  <div className="flex flex-wrap items-center gap-2">
    <div className="flex flex-wrap gap-1 bg-slate-100 rounded-xl p-1">
      {PRESETS.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => {
            if (p.id === 'custom') return onChange('custom', from || presetRange('this_month').from, to || today());
            const r = presetRange(p.id);
            onChange(p.id, r.from, r.to);
          }}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
            preset === p.id ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {p.label}
        </button>
      ))}
    </div>
    {preset === 'custom' && (
      <div className="flex items-center gap-1.5 text-xs">
        <span className="text-slate-500">من</span>
        <input type="date" value={from} onChange={(e) => onChange('custom', e.target.value, to)} className="px-2 py-1.5 rounded-lg border border-slate-300" />
        <span className="text-slate-500">إلى</span>
        <input type="date" value={to} onChange={(e) => onChange('custom', from, e.target.value)} className="px-2 py-1.5 rounded-lg border border-slate-300" />
      </div>
    )}
  </div>
);

const periodText = (from: string, to: string) => (from || to ? `من ${from || 'البداية'} إلى ${to || today()}` : 'كل الفترات');

// ───────────────────────── البيانات المشتركة ─────────────────────────
export function usePartnersData(from: string, to: string) {
  const { vouchers, fiscalYears, partners, invoices } = useApp();
  const pv = useMemo(() => allPartnerVouchers(vouchers, fiscalYears), [vouchers, fiscalYears]);
  const summary = useMemo(() => partnersSummary(pv, partners, from || undefined, to || undefined), [pv, partners, from, to]);
  const all = useMemo(() => partnerStatement(pv, 'all', from || undefined, to || undefined), [pv, from, to]);
  // صافي الربح لنفس الفترة (فواتير السنة الحالية والسنوات المقفلة)
  const netProfit = useMemo(() => {
    const seen = new Set<string>();
    const list: Invoice[] = [];
    const add = (inv: Invoice) => {
      if (seen.has(inv.id)) return;
      if ((from && inv.date < from) || (to && inv.date > to)) return;
      seen.add(inv.id);
      list.push(inv);
    };
    invoices.forEach(add);
    fiscalYears.forEach((fy) => (fy.invoices || []).forEach(add));
    return calculateFinancialSummary(list).netProfit;
  }, [invoices, fiscalYears, from, to]);
  return { pv, summary, all, netProfit };
}

// ───────────────────────── نموذج الشريك ─────────────────────────
const PartnerForm: React.FC<{ partner?: Partner | null; onClose: () => void }> = ({ partner, onClose }) => {
  const { partners, addPartner, updatePartner, addToast } = useApp();
  const [name, setName] = useState(partner?.name || '');
  const [phone, setPhone] = useState(partner?.phone || '');
  const [share, setShare] = useState(partner?.sharePercent != null ? String(partner.sharePercent) : '');
  const [notes, setNotes] = useState(partner?.notes || '');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return addToast('error', 'اكتب اسم الشريك');
    if (partners.some((p) => p.id !== partner?.id && p.name.trim() === n)) return addToast('error', 'يوجد شريك بنفس الاسم');
    const pct = share.trim() === '' ? undefined : Number(share);
    if (pct !== undefined && (isNaN(pct) || pct < 0 || pct > 100)) return addToast('error', 'نسبة الشراكة بين 0 و 100');
    const data = { name: n, phone: phone.trim() || undefined, sharePercent: pct, notes: notes.trim() || undefined };
    if (partner) updatePartner(partner.id, data);
    else addPartner(data);
    addToast('success', partner ? 'تم حفظ التعديل' : 'تمت إضافة الشريك');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-extrabold text-slate-900">{partner ? 'تعديل الشريك' : 'إضافة مالك / شريك'}</h3>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الاسم *</label>
            <input autoFocus className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">الهاتف</label>
              <input className={inputCls} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">نسبة الشراكة % (اختياري)</label>
              <input className={inputCls} inputMode="decimal" value={share} onChange={(e) => setShare(e.target.value)} placeholder="مثال: 50" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات</label>
            <input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <div className="px-5 py-4 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 cursor-pointer">
            إلغاء
          </button>
          <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer">
            حفظ
          </button>
        </div>
      </form>
    </div>
  );
};

// ───────────────────────── كشف الشريك ─────────────────────────
const StatementModal: React.FC<{
  initialPartnerId: string | 'all';
  preset: Preset;
  from: string;
  to: string;
  onClose: () => void;
}> = (props) => {
  const { partners, settings, currentUser, addToast } = useApp();
  const printStyles = getPrintStyles(settings);
  const [partnerId, setPartnerId] = useState<string | 'all'>(props.initialPartnerId);
  const [preset, setPreset] = useState<Preset>(props.preset);
  const [from, setFrom] = useState(props.from);
  const [to, setTo] = useState(props.to);
  const { pv } = usePartnersData(from, to);
  const st = useMemo(() => partnerStatement(pv, partnerId, from || undefined, to || undefined), [pv, partnerId, from, to]);
  const partner = partners.find((p) => p.id === partnerId);
  const title = partner ? `كشف حساب الشريك: ${partner.name}` : 'كشف سحوبات وإيداعات الشركاء';
  const fileName = `كشف_${partner ? partner.name : 'الشركاء'}_${from || 'الكل'}_${to || today()}`;
  const showPartnerCol = partnerId === 'all' && partners.length > 1;

  const exportCsv = () => {
    let csv = '﻿';
    csv += `${title} - ${settings.companyName}\n${periodText(from, to)}\n\n`;
    csv += `التاريخ,رقم السند,${showPartnerCol ? 'الشريك,' : ''}البيان,سحب,إيداع,صافي السحوبات\n`;
    st.rows.forEach((r) => {
      csv += `${r.voucher.date},"${r.voucher.voucherNumber}",${showPartnerCol ? `"${r.voucher.partnerName || ''}",` : ''}"${(r.voucher.notes || '').replace(/"/g, '""')}",${r.withdrawal || ''},${r.deposit || ''},${r.runningNet}\n`;
    });
    csv += `\nالإجمالي,,${showPartnerCol ? ',' : ''},${st.totals.withdrawals},${st.totals.deposits},${st.totals.net}\n\n`;
    csv += `الشهر,السحوبات,الإيداعات,الصافي\n`;
    st.months.forEach((m) => (csv += `"${monthLabel(m.month)}",${m.withdrawals},${m.deposits},${m.withdrawals - m.deposits}\n`));
    saveTextFile(csv, fileName, 'csv').then((r) => r.saved && addToast('success', 'تم تصدير الكشف', r.path));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <style>{`@media print { @page { size: A4 portrait !important; margin: 8mm 10mm !important; } }`}</style>
      <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col max-h-[94vh] print-card-container">
        <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-3 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={partnerId}
                onChange={(e) => setPartnerId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold bg-white"
              >
                {partners.length > 1 && <option value="all">كل الشركاء</option>}
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => printElement('partnerPrintableArea', { title: fileName, companyName: settings.companyName, paperSize: 'A4' })}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> طباعة
              </button>
              <button
                onClick={() => downloadPrintableHtml('partnerPrintableArea', fileName, { title: fileName, companyName: settings.companyName, paperSize: 'A4' })}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" /> PDF
              </button>
              <button
                onClick={exportCsv}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" /> Excel
              </button>
              <button onClick={props.onClose} className="p-2 text-slate-400 hover:text-slate-700 rounded-xl cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <PeriodPicker
            preset={preset}
            from={from}
            to={to}
            onChange={(p, f, t) => {
              setPreset(p);
              setFrom(f);
              setTo(t);
            }}
          />
        </div>

        <div id="partnerPrintableArea" className="p-3 sm:p-6 overflow-y-auto flex-1 bg-slate-100/70 print:p-0 print:bg-white">
          <DocPage settings={settings} paper="A4">
            <DocHeader
              settings={settings}
              title={partner ? 'كشف حساب شريك' : 'كشف سحوبات الشركاء'}
              meta={[{ label: 'الفترة', value: periodText(from, to) }]}
            />
            {partner && (
              <DocInfo
                items={[
                  { label: 'الشريك:', value: partner.name },
                  partner.sharePercent != null ? { label: 'نسبة الشراكة:', value: <Num>{`${partner.sharePercent}%`}</Num> } : null,
                  partner.phone ? { label: 'الهاتف:', value: <Num>{partner.phone}</Num> } : null,
                ]}
              />
            )}
            <DocSummary
              items={[
                { label: 'إجمالي السحوبات', value: <Money value={st.totals.withdrawals} />, tone: 'danger' },
                { label: 'إجمالي الإيداعات', value: <Money value={st.totals.deposits} />, tone: 'success' },
                { label: 'صافي السحوبات', value: <Money value={st.totals.net} />, tone: 'accent' },
              ]}
            />
            <table className="sf-table">
              <thead>
                <tr>
                  <th style={{ width: 86 }}>التاريخ</th>
                  <th style={{ width: 100 }}>رقم السند</th>
                  {showPartnerCol && <th style={{ width: 110 }}>الشريك</th>}
                  <th>البيان</th>
                  <th className="n" style={{ width: 90 }}>سحب</th>
                  <th className="n" style={{ width: 90 }}>إيداع</th>
                  <th className="n" style={{ width: 100 }}>الصافي</th>
                </tr>
              </thead>
              <tbody>
                {st.rows.length === 0 ? (
                  <tr>
                    <td colSpan={showPartnerCol ? 7 : 6} className="c" style={{ padding: 18, color: '#6b7280' }}>
                      لا توجد سحوبات أو إيداعات في هذه الفترة
                    </td>
                  </tr>
                ) : (
                  st.rows.map((r) => (
                    <tr key={r.voucher.id}>
                      <td><Num>{r.voucher.date}</Num></td>
                      <td><Num>{r.voucher.voucherNumber}</Num></td>
                      {showPartnerCol && <td>{r.voucher.partnerName}</td>}
                      <td>{r.voucher.notes || (r.withdrawal ? 'سحب' : 'إيداع')}</td>
                      <td className="n">{r.withdrawal ? <Money value={r.withdrawal} /> : ''}</td>
                      <td className="n">{r.deposit ? <Money value={r.deposit} /> : ''}</td>
                      <td className="n"><Money value={r.runningNet} /></td>
                    </tr>
                  ))
                )}
                {st.rows.length > 0 && (
                  <tr className="sf-total">
                    <td colSpan={showPartnerCol ? 4 : 3}>الإجمالي</td>
                    <td className="n"><Money value={st.totals.withdrawals} /></td>
                    <td className="n"><Money value={st.totals.deposits} /></td>
                    <td className="n"><Money value={st.totals.net} /></td>
                  </tr>
                )}
              </tbody>
            </table>

            {st.months.length > 1 && (
              <>
                <DocSectionTitle>الملخص الشهري</DocSectionTitle>
                <table className="sf-table">
                  <thead>
                    <tr>
                      <th>الشهر</th>
                      <th className="n" style={{ width: 120 }}>السحوبات</th>
                      <th className="n" style={{ width: 120 }}>الإيداعات</th>
                      <th className="n" style={{ width: 120 }}>الصافي</th>
                    </tr>
                  </thead>
                  <tbody>
                    {st.months.map((m) => (
                      <tr key={m.month}>
                        <td>{monthLabel(m.month)}</td>
                        <td className="n"><Money value={m.withdrawals} /></td>
                        <td className="n"><Money value={m.deposits} /></td>
                        <td className="n"><Money value={m.withdrawals - m.deposits} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
            <DocSignatures
              labels={[printStyles.auditorLabel, partner ? 'توقيع الشريك' : 'اعتماد الإدارة']}
              names={[currentUser.fullName, partner?.name]}
            />
            <DocFooter note={settings.statementFooterNote} />
          </DocPage>
        </div>
      </div>
    </div>
  );
};

// ───────────────────────── الصفحة ─────────────────────────
export const PartnerList: React.FC<{
  onNewVoucher: (type: VoucherType, subType: VoucherSubType) => void;
  onPrintVoucher: (v: Voucher) => void;
}> = ({ onNewVoucher, onPrintVoucher }) => {
  const { partners, deletePartner, currentUser, settings } = useApp();
  const perms = currentUser.permissions;
  const [preset, setPreset] = useState<Preset>('this_year');
  const [{ from, to }, setRange] = useState(presetRange('this_year'));
  const [editing, setEditing] = useState<Partner | null | undefined>(undefined);
  const [statementFor, setStatementFor] = useState<string | 'all' | null>(null);
  const { summary, all, netProfit } = usePartnersData(from, to);
  const recent = [...all.rows].reverse().slice(0, 8);
  const cur = settings.currency;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
            <Handshake className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900">{partners.length > 1 ? 'الشركاء' : 'المالك'}</h2>
            <p className="text-xs text-slate-500">سحوبات المالك والشركاء لا تُحسب مصروفاً ولا تُنقص الأرباح</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {perms.canManageVouchers && (
            <>
              <button
                onClick={() => onNewVoucher('payment', 'owner_withdrawal')}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowUpCircle className="w-4 h-4" /> سحب
              </button>
              <button
                onClick={() => onNewVoucher('receipt', 'owner_deposit')}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowDownCircle className="w-4 h-4" /> إيداع (تمويل)
              </button>
            </>
          )}
          {partners.length > 0 && (
            <button
              onClick={() => setStatementFor(partners.length > 1 ? 'all' : partners[0].id)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-4 h-4" /> كشف
            </button>
          )}
          {perms.canManageVouchers && (
            <button
              onClick={() => setEditing(null)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> إضافة شريك
            </button>
          )}
        </div>
      </div>

      <PeriodPicker
        preset={preset}
        from={from}
        to={to}
        onChange={(p, f, t) => {
          setPreset(p);
          setRange({ from: f, to: t });
        }}
      />

      {partners.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <Handshake className="w-10 h-10 mx-auto text-slate-300" />
          <p className="mt-3 font-bold text-slate-700">لم تُسجَّل أسماء المالك أو الشركاء بعد</p>
          <p className="text-sm text-slate-500 mt-1">أضف المالك (أو الشركاء) لتسجيل سحوباتهم واستخراج كشوفاتهم.</p>
          {perms.canManageVouchers && (
            <button
              onClick={() => setEditing(null)}
              className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer"
            >
              إضافة المالك
            </button>
          )}
        </div>
      ) : (
        <>
          {/* ملخص الفترة */}
          <div className={`grid grid-cols-1 ${perms.canViewProfitAndLoss ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">صافي سحوبات {partners.length > 1 ? 'الشركاء' : 'المالك'}</div>
              <div className="text-2xl font-black text-slate-900 mt-1">
                {fmt(all.totals.net)} <span className="text-xs font-normal text-slate-400">{cur}</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                سحوبات {fmt(all.totals.withdrawals)} · إيداعات {fmt(all.totals.deposits)}
              </div>
            </div>
            {perms.canViewProfitAndLoss && (
              <>
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="text-xs text-slate-500">صافي الربح في نفس الفترة</div>
                  <div className={`text-2xl font-black mt-1 ${netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {fmt(netProfit)} <span className="text-xs font-normal text-slate-400">{cur}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">المبيعات − المشتريات والمصروفات</div>
                </div>
                <div
                  className={`rounded-2xl border p-4 ${
                    all.totals.net > netProfit ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="text-xs text-slate-500">الربح المتبقي في المنشأة</div>
                  <div className={`text-2xl font-black mt-1 ${netProfit - all.totals.net >= 0 ? 'text-slate-900' : 'text-amber-700'}`}>
                    {fmt(netProfit - all.totals.net)} <span className="text-xs font-normal text-slate-400">{cur}</span>
                  </div>
                  <div className="text-[11px] mt-1 text-slate-500">
                    {all.totals.net > netProfit ? 'السحوبات أكبر من الربح في هذه الفترة' : 'الربح بعد خصم صافي السحوبات'}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* بطاقات الشركاء */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {summary.map(({ partner, totals }) => (
              <div key={partner.id} className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-slate-900">{partner.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {[partner.sharePercent != null ? `الشراكة ${partner.sharePercent}%` : '', partner.phone || ''].filter(Boolean).join(' · ') || '—'}
                    </div>
                  </div>
                  {perms.canManageVouchers && (
                    <div className="flex gap-1">
                      <button onClick={() => setEditing(partner)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer" title="تعديل">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => window.confirm(`حذف «${partner.name}»؟`) && deletePartner(partner.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                  <div className="rounded-xl bg-slate-50 py-2">
                    <div className="text-[10px] text-slate-500">سحوبات</div>
                    <div className="font-black text-slate-900 text-sm">{fmt(totals.withdrawals)}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 py-2">
                    <div className="text-[10px] text-slate-500">إيداعات</div>
                    <div className="font-black text-slate-900 text-sm">{fmt(totals.deposits)}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 py-2">
                    <div className="text-[10px] text-emerald-700">الصافي</div>
                    <div className="font-black text-emerald-800 text-sm">{fmt(totals.net)}</div>
                  </div>
                </div>
                <button
                  onClick={() => setStatementFor(partner.id)}
                  className="mt-3 w-full py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-4 h-4" /> كشف الحساب
                </button>
              </div>
            ))}
          </div>

          {/* آخر الحركات */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <h3 className="font-extrabold text-slate-900 mb-3 text-sm">آخر الحركات في الفترة</h3>
            {recent.length === 0 ? (
              <p className="text-sm text-slate-400 py-4 text-center">لا توجد سحوبات أو إيداعات في هذه الفترة.</p>
            ) : (
              <table className="w-full text-sm text-right">
                <thead className="border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-2 px-2 font-bold">التاريخ</th>
                    <th className="py-2 px-2 font-bold">الشريك</th>
                    <th className="py-2 px-2 font-bold">النوع</th>
                    <th className="py-2 px-2 font-bold">المبلغ</th>
                    <th className="py-2 px-2 font-bold">البيان</th>
                    <th />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recent.map((r) => (
                    <tr key={r.voucher.id}>
                      <td className="py-2 px-2 text-slate-500">{r.voucher.date}</td>
                      <td className="py-2 px-2 font-bold text-slate-800">{r.voucher.partnerName}</td>
                      <td className="py-2 px-2">
                        <span className={`text-xs font-bold ${r.withdrawal ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {r.withdrawal ? 'سحب' : 'إيداع'}
                        </span>
                      </td>
                      <td className="py-2 px-2 font-bold">
                        {fmt(r.withdrawal || r.deposit)} <span className="text-xs text-slate-400 font-normal">{cur}</span>
                      </td>
                      <td className="py-2 px-2 text-slate-500 text-xs">{r.voucher.notes}</td>
                      <td className="py-2 px-2 text-left">
                        <button onClick={() => onPrintVoucher(r.voucher)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer" title="طباعة السند">
                          <Printer className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="text-[11px] text-slate-400 mt-3">لتعديل أو حذف حركة، افتح «القبض والدفع» وابحث باسم الشريك.</p>
          </div>
        </>
      )}

      {editing !== undefined && <PartnerForm partner={editing} onClose={() => setEditing(undefined)} />}
      {statementFor && (
        <StatementModal initialPartnerId={statementFor} preset={preset} from={from} to={to} onClose={() => setStatementFor(null)} />
      )}
    </div>
  );
};

// ───────────────────────── تقرير الشركاء (لصفحة التقارير) ─────────────────────────
export const PartnersReportScreen: React.FC<{ startDate: string; endDate: string }> = ({ startDate, endDate }) => {
  const { settings, currentUser } = useApp();
  const { summary, all, netProfit } = usePartnersData(startDate, endDate);
  const th = 'py-2 px-3 font-bold text-slate-500 text-xs';
  const td = 'py-2 px-3';
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-extrabold text-slate-900">سحوبات وإيداعات الشركاء</h3>
        <span className="text-xs text-slate-500">من {startDate} إلى {endDate}</span>
      </div>
      {summary.length === 0 ? (
        <p className="text-sm text-slate-400 py-6 text-center">لم تُسجَّل أسماء الشركاء بعد. أضفهم من صفحة «الشركاء».</p>
      ) : (
        <table className="w-full text-sm text-right">
          <thead className="border-b border-slate-200">
            <tr>
              <th className={th}>الشريك</th>
              <th className={th}>النسبة</th>
              <th className={th}>السحوبات</th>
              <th className={th}>الإيداعات</th>
              <th className={th}>صافي السحوبات</th>
              <th className={th}>عدد الحركات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {summary.map(({ partner, totals }) => (
              <tr key={partner.id}>
                <td className={`${td} font-bold text-slate-900`}>{partner.name}</td>
                <td className={td}>{partner.sharePercent != null ? `${partner.sharePercent}%` : '—'}</td>
                <td className={td}>{fmt(totals.withdrawals)}</td>
                <td className={td}>{fmt(totals.deposits)}</td>
                <td className={`${td} font-bold`}>{fmt(totals.net)} <span className="text-xs text-slate-400">{settings.currency}</span></td>
                <td className={td}>{totals.count}</td>
              </tr>
            ))}
            <tr className="bg-slate-50 font-black">
              <td className={td} colSpan={2}>الإجمالي</td>
              <td className={td}>{fmt(all.totals.withdrawals)}</td>
              <td className={td}>{fmt(all.totals.deposits)}</td>
              <td className={td}>{fmt(all.totals.net)}</td>
              <td className={td}>{all.totals.count}</td>
            </tr>
          </tbody>
        </table>
      )}
      {currentUser.permissions.canViewProfitAndLoss && summary.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div className="rounded-xl bg-slate-50 p-3">صافي الربح: <b>{fmt(netProfit)}</b></div>
          <div className="rounded-xl bg-slate-50 p-3">صافي السحوبات: <b>{fmt(all.totals.net)}</b></div>
          <div className={`rounded-xl p-3 ${netProfit - all.totals.net < 0 ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'}`}>
            المتبقي في المنشأة: <b>{fmt(netProfit - all.totals.net)}</b>
          </div>
        </div>
      )}
    </div>
  );
};

export const PartnersReportPrint: React.FC<{ startDate: string; endDate: string }> = ({ startDate, endDate }) => {
  const { currentUser } = useApp();
  const { summary, all, netProfit } = usePartnersData(startDate, endDate);
  return (
    <>
      {currentUser.permissions.canViewProfitAndLoss && (
        <DocSummary
          items={[
            { label: 'صافي الربح', value: <Money value={netProfit} /> },
            { label: 'صافي سحوبات الشركاء', value: <Money value={all.totals.net} />, tone: 'danger' },
            { label: 'المتبقي في المنشأة', value: <Money value={netProfit - all.totals.net} />, tone: 'accent' },
          ]}
        />
      )}
      <table className="sf-table">
        <thead>
          <tr>
            <th>الشريك</th>
            <th className="n" style={{ width: 70 }}>النسبة</th>
            <th className="n" style={{ width: 110 }}>السحوبات</th>
            <th className="n" style={{ width: 110 }}>الإيداعات</th>
            <th className="n" style={{ width: 120 }}>صافي السحوبات</th>
          </tr>
        </thead>
        <tbody>
          {summary.map(({ partner, totals }) => (
            <tr key={partner.id}>
              <td style={{ fontWeight: 600 }}>{partner.name}</td>
              <td className="n"><Num>{partner.sharePercent != null ? `${partner.sharePercent}%` : '—'}</Num></td>
              <td className="n"><Money value={totals.withdrawals} /></td>
              <td className="n"><Money value={totals.deposits} /></td>
              <td className="n"><Money value={totals.net} /></td>
            </tr>
          ))}
          <tr className="sf-total">
            <td colSpan={2}>الإجمالي</td>
            <td className="n"><Money value={all.totals.withdrawals} /></td>
            <td className="n"><Money value={all.totals.deposits} /></td>
            <td className="n"><Money value={all.totals.net} /></td>
          </tr>
        </tbody>
      </table>
    </>
  );
};

export function partnersReportCsv(summary: ReturnType<typeof partnersSummary>, currency: string): string {
  let csv = `الشريك,النسبة,السحوبات (${currency}),الإيداعات,صافي السحوبات,عدد الحركات\n`;
  summary.forEach(({ partner, totals }) => {
    csv += `"${partner.name}",${partner.sharePercent ?? ''},${totals.withdrawals},${totals.deposits},${totals.net},${totals.count}\n`;
  });
  return csv;
}
