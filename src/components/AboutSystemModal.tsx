import React, { useEffect, useState } from 'react';
import { useLicense } from '../context/LicenseContext';
import {
  Info,
  X,
  Receipt,
  FileCheck2,
  Landmark,
  Users2,
  UserSquare2,
  BarChart3,
  Package,
  Handshake,
  Settings,
  BookOpen,
  Phone,
  MessageCircle,
  Mail,
  FolderOpen,
  History,
  RefreshCw,
  ShieldAlert,
  HardDrive,
  ChevronLeft,
  Lightbulb,
} from 'lucide-react';
import { DEVELOPER } from '../config/developer';
import appIcon from '../assets/sanad-icon.svg';
import { desktopApi, openExternalUrl } from '../utils/storage';
import { useUpdateStatus } from './UpdateBanner';
import { TabType } from './Sidebar';

/** أقسام الدليل السريع: سطر واحد لكل قسم مع الانتقال إليه */
const GUIDE: Array<{ tab: TabType; icon: React.ComponentType<{ className?: string }>; title: string; text: string }> = [
  { tab: 'invoices', icon: Receipt, title: 'الفواتير', text: 'سجّل فاتورة البيع أو الشراء أو المصروف برقم الدفتر والمبلغ وطريقة الدفع (نقداً، آجل، أو جزء).' },
  { tab: 'items', icon: Package, title: 'الأصناف', text: 'أصناف البيع والشراء بوحداتها (قطعة، متر، كرتونة...). تعرف منها آخر سعر شراء وبكم بعت للزبون.' },
  { tab: 'vouchers', icon: FileCheck2, title: 'القبض والدفع', text: 'سند قبض عند استلام مال من زبون، وسند صرف عند الدفع لمورد أو موظف أو لأي غرض.' },
  { tab: 'parties', icon: Users2, title: 'الزبائن والموردون', text: 'رصيد كل حساب (له أو عليه) وكشف حسابه، مع إرساله PDF عبر واتساب.' },
  { tab: 'treasuries', icon: Landmark, title: 'الخزينة والمصارف', text: 'أرصدة الكاش والمصارف، والتحويل بينها، والإيداع والسحب المباشر.' },
  { tab: 'employees', icon: UserSquare2, title: 'الموظفون', text: 'الرواتب والسلف والعمولات وكشف حساب كل موظف.' },
  { tab: 'partners', icon: Handshake, title: 'الشركاء', text: 'سحوبات وإيداعات المالك أو الشركاء، وكشف لكل شريك شهرياً أو سنوياً أو لأي فترة.' },
  { tab: 'reports', icon: BarChart3, title: 'التقارير', text: 'الأرباح والخسائر، الأصناف الأكثر مبيعاً، سحوبات الشركاء، والأرصدة، مع الطباعة والتصدير إلى Excel.' },
];

interface AboutSystemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToTab?: (tab: TabType) => void;
  onOpenCompanySettings?: () => void;
  onOpenBackups?: () => void;
}

export const AboutSystemModal: React.FC<AboutSystemModalProps> = ({
  isOpen,
  onClose,
  onNavigateToTab,
  onOpenCompanySettings,
  onOpenBackups,
}) => {
  const [activeSection, setActiveSection] = useState<'app' | 'guide'>('app');
  const license = useLicense();
  const [info, setInfo] = useState<{ version: string; dataFile: string; backupDir: string } | null>(null);
  const updateStatus = useUpdateStatus();

  useEffect(() => {
    if (isOpen && desktopApi) desktopApi.getInfo().then(setInfo).catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const devPhoneDisplay = DEVELOPER.phone ? `+${DEVELOPER.phone}` : '';
  const updateText = (() => {
    switch (updateStatus.state) {
      case 'checking':
        return 'جارٍ التحقق من وجود تحديث...';
      case 'none':
        return 'لديك أحدث إصدار.';
      case 'available':
        return `يوجد إصدار جديد (${updateStatus.version})، جارٍ تنزيله...`;
      case 'downloading':
        return `جارٍ تنزيل الإصدار ${updateStatus.version}: ${updateStatus.percent}%`;
      case 'ready':
        return `الإصدار ${updateStatus.version} جاهز، أعد تشغيل البرنامج لتثبيته.`;
      case 'error':
        return 'تعذر التحقق من التحديثات (تأكد من الاتصال بالإنترنت).';
      case 'unsupported':
        return 'التحديث التلقائي يعمل في النسخة المثبّتة فقط.';
      default:
        return '';
    }
  })();

  const handleNavigate = (tab: TabType) => {
    if (onNavigateToTab) {
      onNavigateToTab(tab);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-3xl w-full flex flex-col max-h-[92vh] overflow-hidden text-right">
        <div className="p-4 sm:p-5 bg-slate-900 text-white flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5">
            <img src={appIcon} alt="" className="w-11 h-11 shrink-0" />
            <div>
              <h2 className="text-lg font-black text-white">سَنَد</h2>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                برنامج محاسبة بسيط للفواتير والسندات والخزينة، يعمل على جهازك دون إنترنت.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer shrink-0"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 pt-3 flex gap-2 overflow-x-auto shrink-0">
          <button
            onClick={() => setActiveSection('app')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
              activeSection === 'app'
                ? 'bg-white text-emerald-800 border-emerald-600 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 border-transparent hover:bg-slate-100'
            }`}
          >
            <Info className="w-4 h-4 text-emerald-600" />
            <span>عن البرنامج والدعم</span>
          </button>
          <button
            onClick={() => setActiveSection('guide')}
            className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
              activeSection === 'guide'
                ? 'bg-white text-emerald-800 border-emerald-600 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 border-transparent hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-4 h-4 text-emerald-600" />
            <span>دليل سريع</span>
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 text-slate-700 flex-1 text-xs sm:text-sm">
          {activeSection === 'app' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {(DEVELOPER.name || DEVELOPER.phone) && (
                <div className="p-4 rounded-2xl border border-emerald-200 bg-gradient-to-l from-emerald-50 to-white flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex-1">
                    <div className="text-[11px] font-bold text-emerald-700">{DEVELOPER.title}</div>
                    {DEVELOPER.name && <div className="text-base font-black text-slate-900 mt-0.5">{DEVELOPER.name}</div>}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-slate-600">
                      {devPhoneDisplay && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5" />
                          <span dir="ltr" className="font-mono font-bold">{devPhoneDisplay}</span>
                        </span>
                      )}
                      {DEVELOPER.email && (
                        <span className="flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5" />
                          <span dir="ltr">{DEVELOPER.email}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {DEVELOPER.phone && DEVELOPER.whatsapp && (
                      <button
                        type="button"
                        onClick={() =>
                          openExternalUrl(
                            `https://wa.me/${DEVELOPER.phone}?text=${encodeURIComponent('مرحباً، أحتاج مساعدة بخصوص برنامج سند')}`
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>تواصل عبر واتساب</span>
                      </button>
                    )}
                    {DEVELOPER.email && (
                      <button
                        type="button"
                        onClick={() => openExternalUrl(`mailto:${DEVELOPER.email}`)}
                        className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Mail className="w-4 h-4" />
                        <span>بريد</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <RefreshCw className="w-4 h-4 text-emerald-600" />
                    <span>الإصدار والتحديثات</span>
                  </div>
                  <div className="text-xs text-slate-600">
                    الإصدار الحالي: <span className="font-mono font-bold text-slate-900">{info?.version || '—'}</span>
                  </div>
                  {updateText && <div className="text-[11px] text-slate-500">{updateText}</div>}
                  {license.status?.deviceCode ? (
                    <div className="text-xs text-slate-600 flex items-center gap-2">
                      <span>
                        الترخيص:{' '}
                        <b className={license.status?.state === 'licensed' ? 'text-emerald-700' : 'text-amber-700'}>
                          {license.status?.state === 'licensed'
                            ? 'مفعّل (دائم)'
                            : license.status?.state === 'trial'
                            ? `نسخة تجريبية — متبقٍ ${license.status.daysLeft} يوماً أو ${license.status.invoicesLeft} فاتورة`
                            : 'انتهت التجربة (للعرض فقط)'}
                        </b>
                      </span>
                      <button
                        type="button"
                        onClick={license.openActivation}
                        className="font-bold text-emerald-700 hover:underline cursor-pointer"
                      >
                        {license.status?.state === 'licensed' ? 'التفاصيل' : 'تفعيل'}
                      </button>
                    </div>
                  ) : null}
                  {desktopApi && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => desktopApi?.checkForUpdates()}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        التحقق من التحديثات
                      </button>
                      {updateStatus.state === 'ready' && (
                        <button
                          type="button"
                          onClick={() => desktopApi?.installUpdate()}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                        >
                          إعادة التشغيل والتحديث
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 text-emerald-600" />
                    <span>البيانات والنسخ الاحتياطية</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    تُحفظ البيانات على هذا الجهاز فقط، مع نسخة احتياطية تلقائية كل يوم (آخر 30 نسخة).
                  </p>
                  {info && (
                    <div className="text-[10px] font-mono text-slate-500 break-all" dir="ltr" style={{ textAlign: 'right' }}>
                      {info.dataFile}
                    </div>
                  )}
                  {desktopApi && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {onOpenBackups && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenBackups();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>النسخ والاستعادة</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => desktopApi?.openBackupFolder()}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>فتح مجلد النسخ</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <details className="p-4 rounded-2xl border border-amber-200 bg-amber-50/70 group">
                <summary className="font-bold text-amber-950 text-xs cursor-pointer flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  <span>تثبيت البرنامج على جهاز جديد: تحذير ويندوز الأزرق</span>
                </summary>
                <p className="text-xs text-amber-900 mt-2 leading-relaxed">
                  قد تظهر نافذة <strong>«Windows protected your PC»</strong> لأن البرنامج غير موقّع رقمياً، وهي لا تعني وجود خطر.
                  اضغط <strong>More info</strong> (مزيد من المعلومات) ثم <strong>Run anyway</strong> (تشغيل على أي حال). حمّل البرنامج
                  من المصدر الرسمي فقط.
                </p>
              </details>
            </div>
          )}

          {activeSection === 'guide' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <p className="text-xs text-slate-600 leading-relaxed">
                سَنَد مصمَّم للمحلات والشركات التي تكتب فواتيرها في دفتر ورقي: تُدخل رقم الفاتورة والمبلغ، والبرنامج يحسب الأرصدة
                والخزينة والأرباح تلقائياً. اضغط على أي قسم للانتقال إليه.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {GUIDE.map((g) => (
                  <button
                    key={g.tab + g.title}
                    type="button"
                    onClick={() => handleNavigate(g.tab)}
                    className="p-3.5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors flex items-start gap-3 text-right cursor-pointer"
                  >
                    <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <g.icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="font-bold text-slate-900 block text-xs">{g.title}</span>
                      <span className="text-[11px] text-slate-500 leading-relaxed block mt-0.5">{g.text}</span>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-300 shrink-0 mt-2" />
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-1.5">
                <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-amber-500" />
                  <span>نصائح سريعة</span>
                </div>
                <ul className="text-[11px] text-slate-600 leading-relaxed list-disc pr-5 space-y-0.5">
                  <li>زر <b>«+ جديد»</b> أعلى الشاشة يفتح أي فاتورة أو سند من أي مكان.</li>
                  <li>سحوبات المالك والشركاء تُسجَّل من «سحب المالك» ولا تُحسب مصروفاً ولا تُنقص الأرباح.</li>
                  <li>الطباعة: الفواتير والكشوف A4، والسندات A5 أفقي. يمكن حفظ أي مستند PDF وإرساله عبر واتساب.</li>
                  <li>من الإعدادات: الشعار ولون الهوية، المستخدمون وصلاحياتهم، الوضع الداكن، وإقفال السنة.</li>
                  <li>البيانات على جهازك فقط مع نسخة احتياطية تلقائية يومية. خذ نسخة على فلاشة من وقت لآخر.</li>
                </ul>
              </div>

              {onOpenCompanySettings && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenCompanySettings();
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>فتح الإعدادات</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500 font-medium">
            سَنَد{info?.version ? ` • الإصدار ${info.version}` : ''}
            {DEVELOPER.name ? ` • تطوير: ${DEVELOPER.name}` : ''}
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
