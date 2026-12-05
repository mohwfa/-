import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Employee } from '../../types';
import {
  UserSquare2,
  X,
  Printer,
  Calendar,
  DollarSign,
  TrendingUp,
  Percent,
  PlusCircle,
  Clock,
  Briefcase,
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

const EMPLOYEE_TX_LABELS: Record<string, string> = {
  salary: 'استحقاق راتب',
  commission: 'نسبة من فاتورة',
  bonus: 'مكافأة',
  advance: 'سلفة',
  deduction: 'خصم / جزاء',
  payout: 'صرف مستحقات',
};

interface EmployeeStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: Employee | null;
}

export const EmployeeStatementModal: React.FC<EmployeeStatementModalProps> = ({
  isOpen,
  onClose,
  employee,
}) => {
  const {
    getEmployeeStatement,
    deleteEmployeeTransaction,
    settings,
    currentUser,
    addToast,
  } = useApp();

  const printStyles = getPrintStyles(settings);

  const [selectedMonth, setSelectedMonth] = useState('');

  const statement = useMemo(() => {
    if (!employee) {
      return {
        employee: null,
        baseSalary: 0,
        totalSalariesAccrued: 0,
        totalCommissions: 0,
        totalBonuses: 0,
        totalAdvances: 0,
        totalDeductions: 0,
        totalPayouts: 0,
        netDue: 0,
        transactions: [],
      };
    }
    return getEmployeeStatement(employee.id, selectedMonth || undefined);
  }, [employee, selectedMonth, getEmployeeStatement]);

  const printTransactions = [...statement.transactions].sort(
    (a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || '')
  );

  if (!isOpen || !employee) return null;

  const handlePrint = () => {
    addToast('info', 'جارِ تجهيز كشف حساب الموظف للطباعة بمقاس A4...');
    const printed = printElement('employeePrintableArea', {
      title: `كشف_حساب_${employee.name}`,
      companyName: settings.companyName,
      paperSize: 'A4',
    });
    if (printed) {
      addToast('success', 'تم استدعاء أمر الطباعة بنجاح');
    }
  };

  const handleOpenStandalone = () => {
    addToast('info', 'جارِ فتح كشف الحساب في نافذة طباعة مستقلة...');
    const win = openPrintWindow('employeePrintableArea', {
      title: `كشف_حساب_${employee.name}`,
      companyName: settings.companyName,
      paperSize: 'A4',
      autoPrint: true,
    });
    if (win) {
      addToast('success', 'تم فتح كشف الحساب في نافذة مستقلة للطباعة بمقاس A4');
    } else {
      // Fallback to direct iframe print if popup blocker intervened
      printElement('employeePrintableArea', {
        title: `كشف_حساب_${employee.name}`,
        companyName: settings.companyName,
        paperSize: 'A4',
      });
      addToast('info', 'تم تحويل أمر الطباعة تلقائياً للمعاينة المباشرة لتجاوز حظر النوافذ');
    }
  };

  const handleDownloadHtml = () => {
    downloadPrintableHtml('employeePrintableArea', `كشف_حساب_${employee.name}`, {
      title: `كشف_حساب_${employee.name}`,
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
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <UserSquare2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900">{employee.name}</h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                  {employee.jobTitle}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                  مقاس A4
                </span>
              </div>
              <p className="text-xs text-slate-500">
                كشف حساب تفصيلي: الراتب، نسب الفواتير، السلف، الخصومات والمكافآت
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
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
          id="employeePrintableArea"
          className="p-3 sm:p-6 overflow-y-auto flex-1 bg-slate-100/70 print:p-0 print:bg-white"
        >
          <div className="no-print max-w-[210mm] mx-auto mb-3 flex flex-wrap items-center gap-2 bg-white p-3 rounded-xl border border-slate-200 text-xs">
            <span className="font-bold text-slate-700">تصفية حسب شهر الاستحقاق:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold"
            />
            {selectedMonth && (
              <button
                onClick={() => setSelectedMonth('')}
                className="font-bold text-rose-600 hover:underline cursor-pointer"
              >
                كل الفترات
              </button>
            )}
          </div>
          <DocPage settings={settings} paper="A4">
            <DocHeader
              settings={settings}
              title="كشف حساب موظف"
              meta={[
                { label: 'الفترة', value: selectedMonth ? <Num>{selectedMonth}</Num> : 'كل الفترات' },
                { label: 'حتى تاريخ', value: <Num>{new Date().toISOString().substring(0, 10)}</Num> },
              ]}
            />
            <DocInfo
              items={[
                { label: 'الموظف:', value: employee.name },
                employee.jobTitle ? { label: 'الوظيفة:', value: employee.jobTitle } : null,
                { label: 'الراتب الأساسي:', value: <Money value={employee.baseSalary} currency={settings.currency} /> },
                employee.phone ? { label: 'الهاتف:', value: <Num>{employee.phone}</Num> } : null,
              ]}
            />
            <DocSummary
              items={[
                {
                  label: 'المستحقات (رواتب ونسب ومكافآت)',
                  value: (
                    <Money value={statement.totalSalariesAccrued + statement.totalCommissions + statement.totalBonuses} />
                  ),
                },
                {
                  label: 'المصروف له والخصومات والسلف',
                  value: <Money value={statement.totalPayouts + statement.totalDeductions + statement.totalAdvances} />,
                },
                {
                  label: selectedMonth ? 'صافي الشهر' : 'الرصيد الحالي',
                  value: <BalanceText value={statement.netDue} positiveMeans="له" currency={settings.currency} />,
                  tone: statement.netDue < -0.005 ? 'danger' : 'accent',
                },
              ]}
            />
            <table className="sf-table">
              <thead>
                <tr>
                  <th style={{ width: 86 }}>التاريخ</th>
                  <th style={{ width: 120 }}>نوع القيد</th>
                  <th>البيان</th>
                  <th style={{ width: 70 }}>الشهر</th>
                  <th className="n" style={{ width: 90 }}>له</th>
                  <th className="n" style={{ width: 90 }}>عليه / صُرف</th>
                  <th className="no-print" style={{ width: 36 }}></th>
                </tr>
              </thead>
              <tbody>
                {printTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="c" style={{ padding: 18, color: '#6b7280' }}>
                      لا توجد قيود لهذا الموظف
                    </td>
                  </tr>
                ) : (
                  printTransactions.map((tx) => {
                    const isCredit = tx.type === 'salary' || tx.type === 'commission' || tx.type === 'bonus';
                    return (
                      <tr key={tx.id}>
                        <td><Num>{tx.date}</Num></td>
                        <td style={{ fontWeight: 600 }}>{EMPLOYEE_TX_LABELS[tx.type] || 'قيد'}</td>
                        <td>
                          {tx.notes || ''}
                          {tx.invoiceNumber ? (
                            <span style={{ color: '#6b7280' }}>
                              {' '}
                              (فاتورة <Num>{tx.invoiceNumber}</Num>)
                            </span>
                          ) : null}
                        </td>
                        <td><Num>{tx.month}</Num></td>
                        <td className="n">{isCredit ? <Money value={tx.amount} /> : ''}</td>
                        <td className="n">{!isCredit ? <Money value={tx.amount} /> : ''}</td>
                        <td className="c no-print">
                          <button
                            onClick={() => {
                              if (confirm('هل أنت متأكد من حذف هذه المعاملة من سجل الموظف؟')) {
                                deleteEmployeeTransaction(tx.id);
                              }
                            }}
                            className="text-slate-400 hover:text-rose-600 px-1 rounded cursor-pointer"
                            title="حذف القيد"
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            <DocSignatures
              labels={[printStyles.auditorLabel, 'توقيع الموظف بالاستلام']}
              names={[currentUser.fullName, employee.name]}
            />
            <DocFooter />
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
    </div>
  );
};
