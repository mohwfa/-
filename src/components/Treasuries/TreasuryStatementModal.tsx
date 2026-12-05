import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Treasury } from '../../types';
import {
  Landmark,
  X,
  Printer,
  Banknote,
  CreditCard,
  ArrowDownLeft,
  ArrowUpRight,
  ExternalLink,
  Building,
} from 'lucide-react';
import { printElement, openPrintWindow, downloadPrintableHtml } from '../../utils/printHelper';
import {
  DocPage,
  DocHeader,
  DocInfo,
  DocSummary,
  DocSignatures,
  DocFooter,
  BalanceText,
  Money,
  Num,
} from '../Print/DocumentParts';
import { getPrintStyles } from '../../utils/printStyleHelper';
import { Download } from 'lucide-react';

interface TreasuryStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  treasury: Treasury | null;
}

export const TreasuryStatementModal: React.FC<TreasuryStatementModalProps> = ({
  isOpen,
  onClose,
  treasury,
}) => {
  const { getTreasuryStatement, getTreasuryBalance, settings, currentUser, addToast } = useApp();
  const printStyles = getPrintStyles(settings);

  const statement = useMemo(() => {
    if (!treasury) return [];
    return getTreasuryStatement(treasury.id);
  }, [treasury, getTreasuryStatement]);

  const currentBalance = useMemo(() => {
    if (!treasury) return 0;
    return getTreasuryBalance(treasury.id);
  }, [treasury, getTreasuryBalance]);

  const totalIn = statement.reduce((sum, it) => sum + (Number(it.debit) || 0), 0);
  const totalOut = statement.reduce((sum, it) => sum + (Number(it.credit) || 0), 0);

  if (!isOpen || !treasury) return null;

  const handlePrint = () => {
    addToast('info', 'جارِ تجهيز كشف الحركات للطباعة بمقاس A4...');
    const printed = printElement('treasuryPrintableArea', {
      title: `كشف_حركات_${treasury.name}`,
      companyName: settings.companyName,
      paperSize: 'A4',
    });
    if (printed) {
      addToast('success', 'تم استدعاء أمر الطباعة بنجاح');
    }
  };

  const handleOpenStandalone = () => {
    addToast('info', 'جارِ فتح كشف السيولة في نافذة طباعة مستقلة...');
    const win = openPrintWindow('treasuryPrintableArea', {
      title: `كشف_حركات_${treasury.name}`,
      companyName: settings.companyName,
      paperSize: 'A4',
      autoPrint: true,
    });
    if (win) {
      addToast('success', 'تم فتح كشف الحساب في نافذة مستقلة للطباعة بمقاس A4');
    } else {
      printElement('treasuryPrintableArea', {
        title: `كشف_حركات_${treasury.name}`,
        companyName: settings.companyName,
        paperSize: 'A4',
      });
      addToast('info', 'تم تحويل أمر الطباعة تلقائياً للمعاينة المباشرة لتجاوز حظر النوافذ');
    }
  };

  const handleDownloadHtml = () => {
    downloadPrintableHtml('treasuryPrintableArea', `كشف_حركات_${treasury.name}`, {
      title: `كشف_حركات_${treasury.name}`,
      companyName: settings.companyName,
      paperSize: 'A4',
    });
    addToast('info', 'اختر مكان حفظ ملف PDF');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      {/* Scoped A4 Portrait Page Print Rule */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait !important;
            margin: 8mm 10mm !important;
          }
        }
      `}</style>

      <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col max-h-[94vh] print-card-container">
        {/* Header (Screen Only) */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50 no-print">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              {treasury.type === 'cash' ? <Banknote className="w-5 h-5" /> : <CreditCard className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900">{treasury.name}</h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                  {treasury.type === 'cash' ? 'خزينة نقدية (صندوق)' : 'حساب مصرفي'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                  مقاس A4
                </span>
              </div>
              <p className="text-xs text-slate-500">
                كشف حركات تفصيلي بالوارد والصادر والرصيد التراكمي المستمر
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={handlePrint}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة كشف الحركات (A4)</span>
            </button>
            <button
              onClick={handleOpenStandalone}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="فتح في نافذة مستقلة للطباعة دون قيود المتصفح"
            >
              <ExternalLink className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden sm:inline">نافذة مستقلة (A4)</span>
            </button>
            <button
              onClick={handleDownloadHtml}
              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-xl transition-colors cursor-pointer"
              title="حفظ كملف PDF"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Area (Formatted for A4) */}
        <div
          id="treasuryPrintableArea"
          className="p-3 sm:p-6 overflow-y-auto flex-1 bg-slate-100/70 print:p-0 print:bg-white"
        >
          <DocPage settings={settings} paper="A4">
            <DocHeader
              settings={settings}
              title="كشف حركة خزينة"
              meta={[
                { label: 'الفترة', value: 'كل الحركات' },
                { label: 'حتى تاريخ', value: <Num>{new Date().toISOString().substring(0, 10)}</Num> },
              ]}
            />
            <DocInfo
              items={[
                { label: 'الخزينة / الحساب:', value: treasury.name },
                { label: 'النوع:', value: treasury.type === 'cash' ? 'خزينة نقدية' : 'حساب مصرفي' },
                treasury.accountNumber ? { label: 'رقم الحساب:', value: <Num>{treasury.accountNumber}</Num> } : null,
              ]}
            />
            <DocSummary
              items={[
                { label: 'إجمالي الوارد', value: <Money value={totalIn} /> },
                { label: 'إجمالي الصادر', value: <Money value={totalOut} /> },
                {
                  label: 'الرصيد الحالي',
                  value: <Money value={currentBalance} currency={settings.currency} />,
                  tone: currentBalance < 0 ? 'danger' : 'accent',
                },
              ]}
            />
            <table className="sf-table">
              <thead>
                <tr>
                  <th style={{ width: 86 }}>التاريخ</th>
                  <th>البيان</th>
                  <th style={{ width: 96 }}>المرجع</th>
                  <th className="n" style={{ width: 90 }}>وارد</th>
                  <th className="n" style={{ width: 90 }}>صادر</th>
                  <th className="n" style={{ width: 104 }}>الرصيد</th>
                </tr>
              </thead>
              <tbody>
                {statement.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="c" style={{ padding: 18, color: '#6b7280' }}>
                      لا توجد حركات على هذه الخزينة
                    </td>
                  </tr>
                ) : (
                  statement.map((item) => (
                    <tr key={item.id} className={item.id === 'opening' ? 'sf-opening' : undefined}>
                      <td><Num>{item.date.substring(0, 10)}</Num></td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.type}</div>
                        {item.description && item.description !== item.type && (
                          <div style={{ color: '#6b7280', fontSize: '0.92em' }}>{item.description}</div>
                        )}
                      </td>
                      <td><Num>{item.refNumber !== '-' ? item.refNumber : ''}</Num></td>
                      <td className="n">{item.debit > 0 ? <Money value={item.debit} /> : ''}</td>
                      <td className="n">{item.credit > 0 ? <Money value={item.credit} /> : ''}</td>
                      <td className="n"><Money value={item.balance} /></td>
                    </tr>
                  ))
                )}
                {statement.length > 0 && (
                  <tr className="sf-total">
                    <td colSpan={3}>الإجمالي</td>
                    <td className="n"><Money value={totalIn} /></td>
                    <td className="n"><Money value={totalOut} /></td>
                    <td className="n"><Money value={currentBalance} /></td>
                  </tr>
                )}
              </tbody>
            </table>
            <DocSignatures labels={['أمين الخزينة', printStyles.auditorLabel]} names={[undefined, currentUser.fullName]} />
            <DocFooter />
          </DocPage>
        </div>

        {/* Footer (Screen Only) */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end no-print">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
