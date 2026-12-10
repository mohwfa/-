import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { partyDisplayName } from '../../utils/partyLabels';
import { Invoice, InvoiceManualItem, Voucher } from '../../types';
import {
  Printer,
  X,
  ExternalLink,
  Download,
  Copy,
  Check,
  Building,
  CheckCircle2,
  Table2,
  Plus,
  Trash2,
  Save,
} from 'lucide-react';
import {
  printElement,
  openPrintWindow,
  downloadPrintableHtml,
} from '../../utils/printHelper';
import { getPrintStyles } from '../../utils/printStyleHelper';
import {
  DocPage,
  DocHeader,
  DocInfo,
  DocWords,
  DocNote,
  DocSignatures,
  DocFooter,
  DocSectionTitle,
  Money,
  Num,
  formatMoney,
  amountInWords,
  invoiceClosingText,
} from './DocumentParts';
import {
  sanitizeManualItems,
  computeManualItemTotal,
} from '../../utils/invoicePrintItems';

interface PrintSlipModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice?: Invoice;
  voucher?: Voucher;
}

export const PrintSlipModal: React.FC<PrintSlipModalProps> = ({
  isOpen,
  onClose,
  invoice,
  voucher,
}) => {
  const { settings, treasuries, invoices, parties, updateInvoice, addToast } = useApp();
  const [copied, setCopied] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [showManualItemsEditor, setShowManualItemsEditor] = useState(false);
  const [draftManualItems, setDraftManualItems] = useState<InvoiceManualItem[]>([]);

  const activeInvoice = invoice
    ? invoices.find((inv) => inv.id === invoice.id) || invoice
    : undefined;

  useEffect(() => {
    if (isOpen && activeInvoice) {
      setDraftManualItems(
        activeInvoice.manualItems ? activeInvoice.manualItems.map((item) => ({ ...item })) : []
      );
      setShowManualItemsEditor(false);
    }
  }, [isOpen, activeInvoice?.id]);

  if (!isOpen || (!activeInvoice && !voucher)) return null;

  const printStyles = getPrintStyles(settings);

  const isVoucher = Boolean(voucher);
  const isInvoice = Boolean(activeInvoice);
  const voucherPaperSize = settings.printVoucherSize || 'A5_landscape';
  const paperSize = isVoucher ? voucherPaperSize : 'A4';
  const isVoucherA5 = isVoucher && voucherPaperSize === 'A5_landscape';

  const docTitle = activeInvoice
    ? `فاتورة_${activeInvoice.type === 'sale' ? 'مبيعات' : activeInvoice.type === 'purchase' ? 'مشتريات' : 'مصروف'}_${activeInvoice.invoiceNumber}`
    : voucher
    ? `سند_${voucher.type === 'receipt' ? 'قبض' : 'صرف'}_${voucher.voucherNumber}`
    : 'إيصال_مالي_رسمي';

  const handleDirectPrint = () => {
    setIsPrinting(true);
    addToast(
      'info',
      isVoucherA5
        ? 'جارِ تجهيز وإرسال أمر الطباعة بمقاس A5 أفقي...'
        : 'جارِ تجهيز وإرسال أمر الطباعة بمقاس A4...'
    );

    const printed = printElement('printableArea', {
      title: docTitle,
      companyName: settings.companyName,
      paperSize,
    });

    setTimeout(() => {
      setIsPrinting(false);
      if (printed) {
        addToast('success', 'تم استدعاء أمر الطباعة بنجاح');
      }
    }, 700);
  };

  const handleOpenStandalone = () => {
    addToast(
      'info',
      isVoucherA5
        ? 'جارِ فتح السند في نافذة طباعة مستقلة بمقاس A5 أفقي...'
        : 'جارِ فتح المستند في نافذة طباعة مستقلة بمقاس A4...'
    );
    const win = openPrintWindow('printableArea', {
      title: docTitle,
      companyName: settings.companyName,
      paperSize,
      autoPrint: true,
    });
    if (win) {
      addToast('success', 'تم فتح المستند في نافذة مستقلة للطباعة المباشرة');
    } else {
      // Automatic fallback to hidden iframe print if popups are blocked by browser
      printElement('printableArea', {
        title: docTitle,
        companyName: settings.companyName,
        paperSize,
      });
      addToast('info', 'تم تحويل أمر الطباعة تلقائياً للمعاينة المباشرة لتجاوز حظر النوافذ المنبثقة');
    }
  };

  const handleDownloadHtml = () => {
    downloadPrintableHtml('printableArea', docTitle, {
      title: docTitle,
      companyName: settings.companyName,
      paperSize,
    });
    addToast('info', isVoucherA5 ? 'اختر مكان حفظ السند (PDF بمقاس A5 أفقي)' : 'اختر مكان حفظ المستند (PDF بمقاس A4)');
  };

  const handleSaveManualItems = () => {
    if (!activeInvoice) return;
    const cleaned = sanitizeManualItems(draftManualItems);
    setDraftManualItems(cleaned);
    if (activeInvoice.id && activeInvoice.id !== 'temp') {
      updateInvoice(activeInvoice.id, { manualItems: cleaned });
    } else {
      addToast('success', 'تم تجهيز جدول الأصناف للطباعة');
    }
    setShowManualItemsEditor(false);
  };

  const printableManualRows = sanitizeManualItems(draftManualItems);

  const handleCopySummary = () => {
    let summary = '';
    if (activeInvoice) {
      const filledItems = sanitizeManualItems(draftManualItems);
      const itemsText =
        filledItems.length > 0
          ? `\nالأصناف:\n${filledItems
              .map(
                (it, i) =>
                  `- ${it.serial || i + 1}: ${it.name}${
                    it.quantity ? ` | الكمية: ${it.quantity}${it.unit ? ' ' + it.unit : ''}` : ''
                  }${it.unitPrice ? ` | سعر الوحدة: ${it.unitPrice}` : ''} (${it.totalPrice})`
              )
              .join('\n')}`
          : '';
      summary = `مستند: ${activeInvoice.type === 'sale' ? 'فاتورة مبيعات' : activeInvoice.type === 'purchase' ? 'فاتورة مشتريات' : 'فاتورة مصروفات'}
الشركة: ${settings.companyName}
رقم الفاتورة: ${activeInvoice.invoiceNumber}
الجهة / العميل: ${partyDisplayName(activeInvoice.partyId, activeInvoice.partyName, activeInvoice.type)}
التاريخ: ${activeInvoice.date}
الإجمالي: ${activeInvoice.totalAmount} ${settings.currency}
المسدد: ${activeInvoice.paidAmount} ${settings.currency}
المتبقي: ${activeInvoice.totalAmount - activeInvoice.paidAmount} ${settings.currency}${itemsText}
${activeInvoice.notes ? `ملاحظات: ${activeInvoice.notes}` : ''}`;
    } else if (voucher) {
      summary = `مستند: ${voucher.type === 'receipt' ? 'سند قبض مالي' : 'سند صرف مالي'}
الشركة: ${settings.companyName}
رقم السند: ${voucher.voucherNumber}
المبلغ: ${voucher.amount} ${settings.currency}
الجهة: ${voucher.partyName || voucher.employeeName || voucher.partnerName || 'حساب نقدي مباشر'}
التاريخ: ${voucher.date}
${voucher.notes ? `البيان: ${voucher.notes}` : ''}`;
    }

    navigator.clipboard.writeText(summary);
    setCopied(true);
    addToast('success', 'تم نسخ ملخص المستند إلى الحافظة');
    setTimeout(() => setCopied(false), 2000);
  };

  const paymentMethodLabel = (m?: string) =>
    m === 'bank_transfer' ? 'تحويل مصرفي' : m === 'card' ? 'بطاقة' : 'نقداً';

  const partyPhone = activeInvoice ? parties.find((p) => p.id === activeInvoice.partyId)?.phone : undefined;
  const remainingAmount = activeInvoice
    ? Math.max(0, Number(activeInvoice.totalAmount) - Number(activeInvoice.paidAmount || 0))
    : 0;

  // نقداً تكفي وحدها؛ للتحويل والبطاقة نذكر اسم المصرف لأنه يفيد المراجعة
  const paymentLine = (m?: string, treasuryId?: string) =>
    !m || m === 'cash' ? 'نقداً' : `${paymentMethodLabel(m)} - ${getTreasuryName(treasuryId)}`;

  const voucherCounterparty = voucher
    ? (voucher.partyId ? partyDisplayName(voucher.partyId, voucher.partyName, voucher.type) : voucher.partyName) ||
      voucher.employeeName ||
      voucher.partnerName ||
      (voucher.subType === 'direct_deposit'
        ? 'إيداع مباشر في الخزينة'
        : voucher.subType === 'direct_withdrawal'
        ? 'سحب مباشر من الخزينة'
        : 'حساب نقدي')
    : '';
  const voucherSubTypeLabel: Record<string, string> = {
    invoice_payment: 'سداد فاتورة',
    advance_payment: 'دفعة مقدمة',
    direct_deposit: 'إيداع مباشر',
    direct_withdrawal: 'سحب مباشر',
    expense_payment: 'دفع مصروفات',
    supplier_payment: 'سداد مستحقات مورد',
    customer_receipt: 'دفعة من الحساب',
    salary_payout: 'صرف راتب / مستحقات',
    owner_withdrawal: 'سحب المالك / الشريك',
    owner_deposit: 'إيداع (تمويل) من المالك / الشريك',
    other: 'أخرى',
  };
  const voucherReason = voucher
    ? [
        voucher.subType === 'owner_withdrawal' || voucher.subType === 'owner_deposit'
          ? [voucherSubTypeLabel[voucher.subType], voucher.notes?.trim()].filter(Boolean).join(' — ')
          : voucher.notes?.trim() || voucherSubTypeLabel[voucher.subType] || '',
        voucher.referenceInvoiceNumber ? `(الفاتورة رقم ${voucher.referenceInvoiceNumber})` : '',
      ]
        .filter(Boolean)
        .join(' ')
    : '';
  const amountWordsText = voucher ? amountInWords(voucher.amount, settings) : '';

  const getTreasuryName = (id?: string) => {
    return treasuries.find((t) => t.id === id)?.name || 'الخزينة النقدية الرئيسية';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      {/* Dynamic Scoped Page Print Rules based on selected paper size */}
      <style>{`
        @media print {
          @page {
            size: ${isVoucherA5 ? 'A5 landscape !important' : 'A4 portrait !important'};
            margin: ${isVoucherA5 ? '6mm 8mm !important' : '8mm 10mm !important'};
          }
        }
      `}</style>

      <div
        className={`bg-white rounded-3xl shadow-2xl w-full overflow-hidden flex flex-col max-h-[96vh] print-card-container ${
          isVoucherA5 ? 'max-w-4xl' : 'max-w-4xl'
        }`}
      >
        {/* Modal Top Control Bar (Hidden on print) */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 no-print bg-slate-50">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-xs sm:text-sm">
            <Printer className="w-4 h-4 text-emerald-600" />
            <span>
              {isVoucherA5
                ? 'معاينة الطباعة بمقاس A5 أفقي (سند)'
                : 'معاينة الطباعة بمقاس ورقة A4 (فاتورة)'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                isVoucherA5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {isVoucherA5 ? 'A5 أفقي' : 'A4 رأسي'}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Primary Print Button */}
            <button
              type="button"
              onClick={handleDirectPrint}
              disabled={isPrinting}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-sm shadow-emerald-600/30 transition-all cursor-pointer"
              title={isVoucherA5 ? 'طباعة مباشرة بمقاس A5 أفقي' : 'طباعة مباشرة بمقاس A4'}
            >
              <Printer className="w-4 h-4" />
              <span>
                {isPrinting ? 'جارِ الإرسال...' : isVoucherA5 ? 'طباعة سند A5 أفقي' : 'طباعة فاتورة A4'}
              </span>
            </button>

            {/* Toggle Manual Items Table Editor (Invoices only) */}
            {isInvoice && (
              <button
                type="button"
                onClick={() => setShowManualItemsEditor((prev) => !prev)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  showManualItemsEditor
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
                title="إدخال أو تعديل جدول الأصناف يدوياً أو ضبط عدد الصفوف الفارغة للكتابة بالقلم"
              >
                <Table2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>جدول الأصناف اليدوي</span>
              </button>
            )}

            {/* Standalone Window Button */}
            <button
              type="button"
              onClick={handleOpenStandalone}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              title="فتح المستند في نافذة مستقلة للطباعة المباشرة أو حفظ كـ PDF"
            >
              <ExternalLink className="w-3.5 h-3.5 text-slate-300" />
              <span>نافذة مستقلة ({isVoucherA5 ? 'A5' : 'A4'})</span>
            </button>

            {/* Download HTML Button */}
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-xl transition-colors cursor-pointer"
              title="حفظ كملف PDF"
            >
              <Download className="w-4 h-4" />
            </button>

            {/* Copy Summary */}
            <button
              type="button"
              onClick={handleCopySummary}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-xl transition-colors cursor-pointer"
              title="نسخ ملخص المستند"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-xl transition-colors cursor-pointer"
              title="إغلاق النافذة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Paper Size Indicator Banner */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-1.5 text-[11px] text-slate-600 flex items-center justify-between no-print">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              {isVoucherA5 ? (
                <>تم ضبط هذا السند بالمقاس القياسي <strong>A5 أفقي (210×148 مم)</strong>.</>
              ) : (
                <>تم ضبط المستند بمقاس ورقة الطباعة القياسية <strong>A4 (210×297 مم)</strong>.</>
              )}
            </span>
          </div>
          <span className="hidden sm:inline text-slate-400">
            (يمكنك ضبط حجم الشعار وتنسيقات الطباعة يدوياً عبر أيقونة الإعدادات)
          </span>
        </div>

        {/* Inline Manual Items Editor Panel (Outside printableArea, Hidden on print) */}
        {isInvoice && showManualItemsEditor && (
          <div className="bg-emerald-50/60 border-b border-emerald-200 px-4 sm:px-6 py-3 space-y-2.5 no-print max-h-64 overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Table2 className="w-4 h-4 text-emerald-700" />
                <span className="text-xs font-black text-emerald-950">
                  تعبئة جدول الأصناف يدوياً (رقم تسلسلي - الصنف - الكمية - سعر الوحدة - السعر الإجمالي)
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">

                <button
                  type="button"
                  onClick={() =>
                    setDraftManualItems((prev) => [
                      ...prev,
                      { serial: String(prev.length + 1), name: '', quantity: '', unitPrice: '', totalPrice: '' },
                    ])
                  }
                  className="px-2.5 py-1 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة صف</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveManualItems}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ الجدول</span>
                </button>
              </div>
            </div>

            {draftManualItems.length > 0 ? (
              <div className="border border-emerald-200 rounded-xl overflow-x-auto bg-white">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                      <th className="p-1.5 font-bold w-18 text-center">رقم تسلسلي</th>
                      <th className="p-1.5 font-bold min-w-[140px]">الصنف</th>
                      <th className="p-1.5 font-bold w-20 text-center">الكمية</th>
                      <th className="p-1.5 font-bold w-24 text-center">سعر الوحدة</th>
                      <th className="p-1.5 font-bold w-28 text-center">السعر الإجمالي</th>
                      <th className="p-1.5 w-9"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {draftManualItems.map((row, idx) => (
                      <tr key={idx} className="border-b border-slate-100 last:border-b-0">
                        <td className="p-1">
                          <input
                            type="text"
                            aria-label={`معاينة رقم تسلسلي صف ${idx + 1}`}
                            value={row.serial}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftManualItems((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, serial: val } : r))
                              );
                            }}
                            placeholder={String(idx + 1)}
                            className="w-full px-1.5 py-1 rounded border border-slate-200 text-center text-xs"
                          />
                        </td>
                        <td className="p-1">
                          <input
                            type="text"
                            aria-label={`معاينة الصنف صف ${idx + 1}`}
                            value={row.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftManualItems((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, name: val } : r))
                              );
                            }}
                            placeholder="اكتب اسم الصنف يدوياً..."
                            className="w-full px-2 py-1 rounded border border-slate-200 text-xs"
                          />
                        </td>
                        <td className="p-1">
                          <input
                            type="text"
                            aria-label={`معاينة الكمية صف ${idx + 1}`}
                            value={row.quantity || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftManualItems((prev) =>
                                prev.map((r, i) => {
                                  if (i !== idx) return r;
                                  const autoTotal = computeManualItemTotal(val, r.unitPrice);
                                  return {
                                    ...r,
                                    quantity: val,
                                    totalPrice: autoTotal !== null ? autoTotal : r.totalPrice,
                                  };
                                })
                              );
                            }}
                            placeholder="0"
                            className="w-full px-1.5 py-1 rounded border border-slate-200 text-center font-mono text-xs"
                          />
                        </td>
                        <td className="p-1">
                          <input
                            type="text"
                            aria-label={`معاينة سعر الوحدة صف ${idx + 1}`}
                            value={row.unitPrice || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftManualItems((prev) =>
                                prev.map((r, i) => {
                                  if (i !== idx) return r;
                                  const autoTotal = computeManualItemTotal(r.quantity, val);
                                  return {
                                    ...r,
                                    unitPrice: val,
                                    totalPrice: autoTotal !== null ? autoTotal : r.totalPrice,
                                  };
                                })
                              );
                            }}
                            placeholder="0.00"
                            className="w-full px-1.5 py-1 rounded border border-slate-200 text-center font-mono text-xs"
                          />
                        </td>
                        <td className="p-1">
                          <input
                            type="text"
                            aria-label={`معاينة السعر الإجمالي صف ${idx + 1}`}
                            value={row.totalPrice}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraftManualItems((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, totalPrice: val } : r))
                              );
                            }}
                            placeholder="0.00"
                            className="w-full px-1.5 py-1 rounded border border-slate-200 text-center font-mono text-xs"
                          />
                        </td>
                        <td className="p-1 text-center">
                          <button
                            type="button"
                            aria-label={`حذف صف معاينة ${idx + 1}`}
                            onClick={() =>
                              setDraftManualItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-[11px] text-emerald-800">
                لا توجد أصناف مدخلة — لن يظهر جدول الأصناف في الطباعة. الجدول اختياري، ويمكنك إضافة صفوف بالضغط على &quot;إضافة صف&quot;.
              </p>
            )}
          </div>
        )}

        {/* Scrollable Preview Area */}
        <div
          className="p-3 sm:p-6 overflow-y-auto flex-1 bg-slate-100/70 print:p-0 print:bg-white"
          id="printableArea"
        >
          {activeInvoice && (
            <DocPage settings={settings} paper="A4">
              <DocHeader
                settings={settings}
                title={
                  activeInvoice.type === 'sale'
                    ? 'فاتورة مبيعات'
                    : activeInvoice.type === 'purchase'
                    ? 'فاتورة مشتريات'
                    : 'فاتورة مصروفات'
                }
                meta={[
                  { label: 'رقم الفاتورة', value: <Num>{activeInvoice.invoiceNumber}</Num> },
                  { label: 'التاريخ', value: <Num>{activeInvoice.date}</Num> },
                  ...(activeInvoice.type === 'sale' && activeInvoice.bookNumber
                    ? [{ label: 'رقم الدفتر', value: <Num>{activeInvoice.bookNumber}</Num> }]
                    : []),
                ]}
              />

              <DocInfo
                items={[
                  {
                    label: activeInvoice.type === 'sale' ? 'العميل:' : activeInvoice.type === 'purchase' ? 'المورد:' : 'الجهة:',
                    value: partyDisplayName(activeInvoice.partyId, activeInvoice.partyName, activeInvoice.type),
                  },
                  {
                    label: 'حالة السداد:',
                    value:
                      activeInvoice.paymentStatus === 'paid'
                        ? 'مدفوعة بالكامل'
                        : activeInvoice.paymentStatus === 'partial'
                        ? 'مدفوعة جزئياً'
                        : 'آجلة (على الحساب)',
                  },
                  partyPhone && partyPhone !== '-' ? { label: 'الهاتف:', value: <Num>{partyPhone}</Num> } : null,
                  activeInvoice.paidAmount > 0
                    ? {
                        label: 'طريقة السداد:',
                        value: paymentLine(activeInvoice.paymentMethod, activeInvoice.treasuryId),
                      }
                    : null,
                  activeInvoice.type === 'expense' && activeInvoice.expenseCategory
                    ? { label: 'تصنيف المصروف:', value: activeInvoice.expenseCategory }
                    : null,
                ]}
              />

              <div className="sf-amounts">
                <div className="sf-amount-row sf-amount-main">
                  <span>إجمالي الفاتورة</span>
                  <Money value={activeInvoice.totalAmount} currency={settings.currency} />
                </div>
                {activeInvoice.paymentStatus === 'paid' || remainingAmount <= 0.005 ? (
                  <div className="sf-amount-row sf-amount-paid-full">
                    <span>مدفوعة بالكامل</span>
                    <Money value={activeInvoice.paidAmount} currency={settings.currency} />
                  </div>
                ) : (
                  <>
                    {activeInvoice.paidAmount > 0 && (
                      <div className="sf-amount-row">
                        <span>المدفوع</span>
                        <Money value={activeInvoice.paidAmount} currency={settings.currency} />
                      </div>
                    )}
                    <div className="sf-amount-row sf-amount-due">
                      <span>
                        {activeInvoice.type === 'sale' ? 'المتبقي على العميل' : 'المتبقي للمورد / الجهة'}
                      </span>
                      <Money value={remainingAmount} currency={settings.currency} />
                    </div>
                  </>
                )}
              </div>
              <DocWords amount={activeInvoice.totalAmount} settings={settings} />

              {printableManualRows.length > 0 && (
                <>
                  <DocSectionTitle>تفاصيل الأصناف</DocSectionTitle>
                  <table className="sf-table">
                    <thead>
                      <tr>
                        <th className="c" style={{ width: 44 }}>#</th>
                        <th>الصنف / البيان</th>
                        <th className="n" style={{ width: 90 }}>الكمية</th>
                        <th className="n" style={{ width: 100 }}>سعر الوحدة</th>
                        <th className="n" style={{ width: 110 }}>الإجمالي</th>
                      </tr>
                    </thead>
                    <tbody>
                      {printableManualRows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="c"><Num>{row.serial || idx + 1}</Num></td>
                          <td>{row.name}</td>
                          <td className="n"><Num>{row.quantity}</Num>{row.quantity && row.unit ? ` ${row.unit}` : ''}</td>
                          <td className="n"><Num>{row.unitPrice ? formatMoney(row.unitPrice) : ''}</Num></td>
                          <td className="n"><Num>{row.totalPrice ? formatMoney(row.totalPrice) : ''}</Num></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}

              <DocNote label="البيان / الملاحظات" text={activeInvoice.notes} />
              <DocNote text={invoiceClosingText(settings)} variant="boxed" />

              <DocSignatures labels={[printStyles.recipientLabel, printStyles.auditorLabel]} />
              <DocFooter />
            </DocPage>
          )}

          {voucher && (
            <DocPage settings={settings} paper={isVoucherA5 ? 'A5_landscape' : 'A4'}>
              <DocHeader
                settings={settings}
                compact={isVoucherA5}
                title={voucher.type === 'receipt' ? 'سند قبض' : 'سند صرف'}
                meta={[
                  { label: 'رقم السند', value: <Num>{voucher.voucherNumber}</Num> },
                  { label: 'التاريخ', value: <Num>{voucher.date}</Num> },
                ]}
              />

              <div className="sf-bigamount">
                <span className="sf-bigamount-l">المبلغ</span>
                <span className="sf-bigamount-v">
                  <Money value={voucher.amount} currency={settings.currency} />
                </span>
              </div>

              <div className="sf-voucher-body">
                <div>
                  {voucher.type === 'receipt' ? 'استلمنا من السيد/ السادة: ' : 'صرفنا إلى السيد/ السادة: '}
                  <b>{voucherCounterparty}</b>
                </div>
                {settings.showAmountInWords !== false && (
                  <div>
                    مبلغاً وقدره: <b>{amountWordsText}</b>
                  </div>
                )}
                <div>
                  وذلك عن: <b>{voucherReason}</b>
                </div>
                <div>
                  طريقة الدفع: <b>{paymentLine(voucher.paymentMethod, voucher.treasuryId)}</b>
                </div>
              </div>

              <DocSignatures
                labels={
                  voucher.type === 'receipt'
                    ? [printStyles.auditorLabel, 'توقيع الدافع']
                    : [printStyles.auditorLabel, 'توقيع المستلم']
                }
              />
              <DocFooter />
            </DocPage>
          )}
        </div>
      </div>
    </div>
  );
};
