import React, { useState } from 'react';
import { KeyRound, Copy, Check, MessageCircle, X, ShieldCheck, Clock, Lock } from 'lucide-react';
import { useLicense } from '../../context/LicenseContext';
import { useApp } from '../../context/AppContext';
import { DEVELOPER } from '../../config/developer';
import { desktopApi } from '../../utils/storage';

const openUrl = (url: string) => (desktopApi ? desktopApi.openExternal(url) : window.open(url, '_blank'));

/** شريط حالة التجربة أعلى الشاشة */
export const LicenseBanner: React.FC = () => {
  const { status, openActivation } = useLicense();
  if (!status || status.state === 'licensed') return null;

  if (status.state === 'expired') {
    return (
      <div className="no-print bg-rose-600 text-white text-sm">
        <div className="max-w-[1920px] mx-auto px-4 py-2 flex items-center gap-3">
          <Lock className="w-4 h-4 shrink-0" />
          <span className="font-bold">
            {status.clockTampered ? 'تم اكتشاف تغيير في تاريخ الجهاز.' : 'انتهت الفترة التجريبية.'}
          </span>
          <span className="text-rose-100 hidden sm:inline">البرنامج الآن للعرض والطباعة فقط، وبياناتك محفوظة كما هي.</span>
          <button
            type="button"
            onClick={openActivation}
            className="mr-auto px-3 py-1 rounded-lg bg-white text-rose-700 font-bold flex items-center gap-1.5 cursor-pointer hover:bg-rose-50"
          >
            <KeyRound className="w-3.5 h-3.5" />
            تفعيل البرنامج
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="no-print bg-amber-50 border-b border-amber-200 text-amber-900 text-sm">
      <div className="max-w-[1920px] mx-auto px-4 py-1.5 flex items-center gap-3">
        <Clock className="w-4 h-4 shrink-0 text-amber-600" />
        <span>
          نسخة تجريبية: متبقٍ <b>{status.daysLeft}</b> {status.daysLeft === 1 ? 'يوم' : 'يوماً'} أو <b>{status.invoicesLeft}</b> فاتورة، أيهما أقرب.
        </span>
        <button
          type="button"
          onClick={openActivation}
          className="mr-auto px-3 py-1 rounded-lg bg-amber-600 text-white font-bold flex items-center gap-1.5 cursor-pointer hover:bg-amber-700"
        >
          <KeyRound className="w-3.5 h-3.5" />
          تفعيل البرنامج
        </button>
      </div>
    </div>
  );
};

/** نافذة التفعيل: رمز الجهاز + إدخال المفتاح */
export const ActivationModal: React.FC = () => {
  const { status, isActivationOpen, closeActivation, activate } = useLicense();
  const { settings, addToast } = useApp();
  const [key, setKey] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!isActivationOpen || !status) return null;

  const copyCode = () => {
    navigator.clipboard.writeText(status.deviceCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const sendWhatsApp = () => {
    const msg = `السلام عليكم، أرغب في تفعيل برنامج سند.\nالمنشأة: ${settings.companyName || '-'}\nرمز الجهاز: ${status.deviceCode}`;
    openUrl(`https://wa.me/${DEVELOPER.phone}?text=${encodeURIComponent(msg)}`);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!key.trim()) return setError('الصق مفتاح التفعيل أولاً.');
    setBusy(true);
    const ok = await activate(key);
    setBusy(false);
    if (ok) {
      addToast('success', 'تم تفعيل البرنامج بنجاح', 'شكراً لك! النسخة الآن كاملة ودائمة على هذا الجهاز.');
      setKey('');
      closeActivation();
    } else {
      setError('المفتاح غير صحيح أو أنه لجهاز آخر. تأكد من نسخه كاملاً.');
    }
  };

  const licensed = status.state === 'licensed';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs no-print">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-extrabold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-emerald-600" />
            تفعيل البرنامج
          </h3>
          <button onClick={closeActivation} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {licensed ? (
          <div className="p-6 text-center space-y-2">
            <ShieldCheck className="w-12 h-12 text-emerald-600 mx-auto" />
            <p className="font-bold text-slate-900">البرنامج مفعّل بترخيص دائم على هذا الجهاز.</p>
            {status.activatedAt && (
              <p className="text-sm text-slate-500">تاريخ التفعيل: {status.activatedAt.substring(0, 10)}</p>
            )}
          </div>
        ) : (
          <form onSubmit={submit} className="p-5 space-y-5">
            <div>
              <div className="text-sm font-bold text-slate-700 mb-1">١. أرسل رمز هذا الجهاز للمطوّر</div>
              <div className="flex items-center gap-2">
                <div
                  dir="ltr"
                  className="flex-1 text-center font-mono text-xl font-bold tracking-wider text-slate-900 bg-slate-50 border border-slate-200 rounded-xl py-3 select-all"
                >
                  {status.deviceCode}
                </div>
                <button
                  type="button"
                  onClick={copyCode}
                  title="نسخ الرمز"
                  className="p-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  {copied ? <Check className="w-5 h-5 text-emerald-600" /> : <Copy className="w-5 h-5" />}
                </button>
              </div>
              {DEVELOPER.phone && (
                <button
                  type="button"
                  onClick={sendWhatsApp}
                  className="mt-2 w-full py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1fb858] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  إرسال الرمز عبر واتساب إلى {DEVELOPER.name}
                </button>
              )}
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">٢. الصق مفتاح التفعيل الذي يصلك</label>
              <textarea
                dir="ltr"
                rows={3}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="مثال: Xy3k...."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {error && <p className="text-sm text-rose-600 mt-1">{error}</p>}
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                {status.state === 'trial'
                  ? `متبقٍ في التجربة: ${status.daysLeft} يوماً أو ${status.invoicesLeft} فاتورة.`
                  : 'التفعيل دائم ومرتبط بهذا الجهاز.'}
              </p>
              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                تفعيل
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
