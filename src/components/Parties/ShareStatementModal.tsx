import React, { useState } from 'react';
import { Party } from '../../types';
import { useApp } from '../../context/AppContext';
import { saveDocumentAsPdf } from '../../utils/printHelper';
import { desktopApi, openExternalUrl } from '../../utils/storage';
import { Share2, X, FileDown, MessageCircle, FolderOpen, CheckCircle2, Info } from 'lucide-react';

interface ShareStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  party: Party | null;
  /** معرّف عنصر كشف الحساب الجاهز للطباعة في الصفحة */
  printableElementId: string;
}

/**
 * مشاركة كشف الحساب مع العميل أو المورد:
 * 1) حفظ الكشف كملف PDF على الجهاز.
 * 2) فتح واتساب برسالة جاهزة تتضمن الرصيد، ثم إرفاق ملف PDF يدوياً.
 */
export const ShareStatementModal: React.FC<ShareStatementModalProps> = ({
  isOpen,
  onClose,
  party,
  printableElementId,
}) => {
  const { settings, getPartyBalance, addToast } = useApp();
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen || !party) return null;

  const balanceInfo = getPartyBalance(party.id);
  const fileName = `كشف_حساب_${party.name}_${new Date().toISOString().substring(0, 10)}`;

  const balanceText =
    balanceInfo.status === 'debit'
      ? `الرصيد المطلوب سداده: ${Math.abs(balanceInfo.net).toLocaleString()} ${settings.currency}`
      : balanceInfo.status === 'credit'
      ? `الرصيد المستحق لكم: ${Math.abs(balanceInfo.net).toLocaleString()} ${settings.currency}`
      : 'الرصيد متوازن وخالص بالكامل (0.00)';

  const handleSavePdf = async () => {
    setIsSaving(true);
    try {
      const res = await saveDocumentAsPdf(printableElementId, fileName, {
        title: `كشف حساب ${party.name}`,
        companyName: settings.companyName,
        paperSize: 'A4',
      });
      if (res.saved) {
        setSavedPath(res.path || null);
        addToast('success', 'تم حفظ كشف الحساب', res.path ? res.path : undefined);
      }
    } catch (err) {
      console.error(err);
      addToast('error', 'تعذر حفظ ملف PDF', String(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleWhatsApp = () => {
    const text = `مرحباً ${party.name}،\nنرفق لكم كشف حسابكم لدى ${settings.companyName} حتى تاريخ ${new Date().toLocaleDateString('ar-EG')}.\n${balanceText}\n\nمع تحيات: ${settings.companyName}`;
    const cleanPhone = (party.phone || '').replace(/[^0-9]/g, '');
    const waUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    openExternalUrl(waUrl);
  };

  const handleClose = () => {
    setSavedPath(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs no-print">
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-teal-50 to-emerald-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-slate-900 text-base sm:text-lg">مشاركة كشف الحساب</h3>
              <p className="text-xs text-teal-800">حفظ الكشف كملف PDF وإرساله للعميل أو المورد</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 text-xs sm:text-sm">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-slate-400">اسم الحساب:</span>
              <div className="font-extrabold text-slate-900">{party.name}</div>
              {party.phone && <div className="text-[11px] text-slate-500">{party.phone}</div>}
            </div>
            <div className="text-left font-bold text-slate-700">{balanceText}</div>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-slate-700">الخطوة 1: حفظ كشف الحساب</div>
            <button
              onClick={handleSavePdf}
              disabled={isSaving}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>{isSaving ? 'جارِ إنشاء الملف...' : desktopApi ? 'حفظ كملف PDF' : 'تنزيل الكشف'}</span>
            </button>
            {savedPath && (
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                <span className="flex items-center gap-1.5 truncate">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="truncate" dir="ltr">{savedPath}</span>
                </span>
                {desktopApi && (
                  <button
                    onClick={() => desktopApi?.showInFolder(savedPath)}
                    className="shrink-0 px-2 py-1 rounded-lg bg-white border border-emerald-200 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>فتح المجلد</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="font-bold text-slate-700">الخطوة 2: الإرسال عبر واتساب</div>
            <button
              onClick={handleWhatsApp}
              className="w-full py-2.5 px-4 bg-[#25D366] hover:bg-[#1ebe5b] text-white rounded-xl font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>فتح محادثة واتساب برسالة جاهزة</span>
            </button>
            <p className="flex items-start gap-1.5 text-[11px] text-slate-500 leading-relaxed">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                واتساب لا يسمح بإرفاق الملفات تلقائياً من البرامج الأخرى. بعد فتح المحادثة اسحب ملف PDF المحفوظ إليها أو
                استخدم زر الإرفاق.
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
