import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Party } from '../../types';
import {
  Users2,
  X,
  Printer,
  Phone,
  MapPin,
  CheckCircle2,
  Clock,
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
import { Download, Share2 } from 'lucide-react';
import { ShareStatementModal } from './ShareStatementModal';

interface PartyStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  party: Party | null;
  /** فتح نافذة المشاركة مباشرة عند عرض الكشف */
  openShareOnMount?: boolean;
}

export const PartyStatementModal: React.FC<PartyStatementModalProps> = ({
  isOpen,
  onClose,
  party,
  openShareOnMount = false,
}) => {
  const { getPartyStatement, getPartyBalance, settings, currentUser, addToast } = useApp();
  const printStyles = getPrintStyles(settings);
  const [isShareModalOpen, setIsShareModalOpen] = React.useState(false);
  React.useEffect(() => {
    if (isOpen && openShareOnMount) setIsShareModalOpen(true);
  }, [isOpen, openShareOnMount, party?.id]);

  const statement = useMemo(() => {
    if (!party) return [];
    return getPartyStatement(party.id);
  }, [party, getPartyStatement]);

  const balanceInfo = useMemo(() => {
    if (!party) return { debit: 0, credit: 0, net: 0, status: 'balanced' as const };
    return getPartyBalance(party.id);
  }, [party, getPartyBalance]);

  if (!isOpen || !party) return null;

  const handlePrint = () => {
    addToast('info', 'جارِ تجهيز كشف الحساب للطباعة بمقاس A4...');
    const printed = printElement('partyPrintableArea', {
      title: `كشف_حساب_${party.name}`,
      companyName: settings.companyName,
      paperSize: 'A4',
    });
    if (printed) {
      addToast('success', 'تم استدعاء أمر الطباعة بنجاح');
    }
  };

  const handleOpenStandalone = () => {
    addToast('info', 'جارِ فتح كشف الحساب في نافذة طباعة مستقلة...');
    const win = openPrintWindow('partyPrintableArea', {
      title: `كشف_حساب_${party.name}`,
      companyName: settings.companyName,
      paperSize: 'A4',
      autoPrint: true,
    });
    if (win) {
      addToast('success', 'تم فتح كشف الحساب في نافذة مستقلة للطباعة بمقاس A4');
    } else {
      printElement('partyPrintableArea', {
        title: `كشف_حساب_${party.name}`,
        companyName: settings.companyName,
        paperSize: 'A4',
      });
      addToast('info', 'تم تحويل أمر الطباعة تلقائياً للمعاينة المباشرة لتجاوز حظر النوافذ');
    }
  };

  const handleDownloadHtml = () => {
    downloadPrintableHtml('partyPrintableArea', `كشف_حساب_${party.name}`, {
      title: `كشف_حساب_${party.name}`,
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
            <div className="w-10 h-10 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center font-bold">
              <Users2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900">{party.name}</h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                  {party.type === 'customer'
                    ? 'عميل'
                    : party.type === 'supplier'
                    ? 'مورد'
                    : 'حساب عام (عميل ومورد)'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                  مقاس A4
                </span>
              </div>
              <p className="text-xs text-slate-500">
                كشف حساب أستاذ تفصيلي بحركات الفواتير الورقية والسندات والرصيد التراكمي
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setIsShareModalOpen(true)}
              className="px-3.5 py-2 bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              title="حفظ كشف الحساب PDF وإرساله للعميل أو المورد"
            >
              <Share2 className="w-4 h-4 text-teal-600" />
              <span>مشاركة كشف الحساب (PDF)</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة كشف الحساب (A4)</span>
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

        {/* Printable Content (Formatted for A4) */}
        <div
          id="partyPrintableArea"
          className="p-3 sm:p-6 overflow-y-auto flex-1 bg-slate-100/70 print:p-0 print:bg-white"
        >
          <DocPage settings={settings} paper="A4">
            <DocHeader
              settings={settings}
              title="كشف حساب"
              meta={[
                { label: 'الفترة', value: 'كل الحركات' },
                { label: 'حتى تاريخ', value: <Num>{new Date().toISOString().substring(0, 10)}</Num> },
              ]}
            />
            <DocInfo
              items={[
                { label: 'الحساب:', value: party.name },
                {
                  label: 'النوع:',
                  value: party.type === 'customer' ? 'عميل' : party.type === 'supplier' ? 'مورد' : 'عميل ومورد',
                },
                party.phone && party.phone !== '-' ? { label: 'الهاتف:', value: <Num>{party.phone}</Num> } : null,
                party.address ? { label: 'العنوان:', value: party.address } : null,
              ]}
            />
            <DocSummary
              items={[
                { label: 'إجمالي المدين (عليه)', value: <Money value={balanceInfo.debit} /> },
                { label: 'إجمالي الدائن (له)', value: <Money value={balanceInfo.credit} /> },
                {
                  label: 'الرصيد النهائي',
                  value: <BalanceText value={balanceInfo.net} positiveMeans="عليه" currency={settings.currency} />,
                  tone: balanceInfo.status === 'debit' ? 'danger' : balanceInfo.status === 'credit' ? 'success' : 'accent',
                },
              ]}
            />
            <table className="sf-table">
              <thead>
                <tr>
                  <th style={{ width: 86 }}>التاريخ</th>
                  <th>البيان</th>
                  <th style={{ width: 96 }}>المرجع</th>
                  <th className="n" style={{ width: 86 }}>مدين</th>
                  <th className="n" style={{ width: 86 }}>دائن</th>
                  <th className="n" style={{ width: 116 }}>الرصيد</th>
                </tr>
              </thead>
              <tbody>
                {statement.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="c" style={{ padding: 18, color: '#6b7280' }}>
                      لا توجد حركات على هذا الحساب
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
                      <td className="n"><BalanceText value={item.balance} positiveMeans="عليه" /></td>
                    </tr>
                  ))
                )}
                {statement.length > 0 && (
                  <tr className="sf-total">
                    <td colSpan={3}>الإجمالي</td>
                    <td className="n"><Money value={balanceInfo.debit} /></td>
                    <td className="n"><Money value={balanceInfo.credit} /></td>
                    <td className="n"><BalanceText value={balanceInfo.net} positiveMeans="عليه" /></td>
                  </tr>
                )}
              </tbody>
            </table>
            <DocSignatures
              labels={[printStyles.auditorLabel, 'مصادقة صاحب الحساب']}
              names={[currentUser.fullName, party.name]}
            />
            <DocFooter note={settings.statementFooterNote} />
          </DocPage>
        </div>

        {/* Modal Footer (Screen Only) */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end no-print">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>

      <ShareStatementModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        party={party}
        printableElementId="partyPrintableArea"
      />
    </div>
  );
};
