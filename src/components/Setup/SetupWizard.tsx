import { parsePartnerNames } from '../../utils/partners';
/**
 * معالج الإعداد الأول: يظهر عند تثبيت البرنامج لأول مرة.
 * يتيح البدء بمؤسسة جديدة نظيفة، أو تحميل بيانات تجريبية للتجربة والعرض.
 */
import React, { useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, ImagePlus, PlayCircle, Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { createDemoBundle, createFreshBundle } from '../../utils/storage';
import appIcon from '../../assets/sanad-icon.svg';
import { BRAND_PRESETS, DEFAULT_BRAND_COLOR } from '../Print/DocumentParts';

const CURRENCIES = [
  { symbol: 'د.ل', label: 'دينار ليبي (د.ل)' },
  { symbol: 'د.ت', label: 'دينار تونسي (د.ت)' },
  { symbol: 'ج.م', label: 'جنيه مصري (ج.م)' },
  { symbol: 'ر.س', label: 'ريال سعودي (ر.س)' },
  { symbol: 'د.إ', label: 'درهم إماراتي (د.إ)' },
  { symbol: 'USD', label: 'دولار أمريكي (USD)' },
  { symbol: 'EUR', label: 'يورو (EUR)' },
];

const STEPS = ['بيانات المنشأة', 'حساب المدير', 'الهوية والخزينة'];

const inputCls =
  'w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500';
const labelCls = 'block text-xs font-bold text-slate-700 mb-1';

export const SetupWizard: React.FC = () => {
  const { completeSetup, addToast } = useApp();
  const [step, setStep] = useState(-1); // -1 = شاشة الترحيب
  const [busy, setBusy] = useState(false);

  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [currency, setCurrency] = useState('د.ل');
  const [logoUrl, setLogoUrl] = useState<string | undefined>();
  const [ownerNames, setOwnerNames] = useState('');

  const [adminName, setAdminName] = useState('');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');

  const [brandColor, setBrandColor] = useState(DEFAULT_BRAND_COLOR);
  const [openingCash, setOpeningCash] = useState('');

  const fileRef = useRef<HTMLInputElement>(null);

  const onLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (ev) => setLogoUrl(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const validate = (): string | null => {
    if (step === 0 && !companyName.trim()) return 'يرجى كتابة اسم المنشأة';
    if (step === 1) {
      if (!adminName.trim()) return 'يرجى كتابة اسم المدير';
      if (!/^[a-zA-Z0-9_.-]{3,}$/.test(username.trim()))
        return 'اسم الدخول بالحروف الإنجليزية أو الأرقام، 3 أحرف على الأقل';
      if (password.length < 4) return 'كلمة المرور 4 أحرف على الأقل';
      if (password !== password2) return 'كلمتا المرور غير متطابقتين';
    }
    return null;
  };

  const next = () => {
    const err = validate();
    if (err) {
      addToast('error', err);
      return;
    }
    setStep((s) => s + 1);
  };

  const finish = async () => {
    setBusy(true);
    try {
      const b = createFreshBundle();
      const admin = { ...b.currentUser, fullName: adminName.trim(), username: username.trim(), password };
      b.users = [admin];
      b.currentUser = admin;
      b.settings = {
        ...b.settings,
        companyName: companyName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        email: email.trim(),
        currency,
        logoUrl,
        brandColor,
        setupCompleted: true,
      };
      b.partners = parsePartnerNames(ownerNames).map((name, i) => ({
        id: `partner_${Date.now()}_${i}`,
        name,
        createdAt: new Date().toISOString().substring(0, 10),
      }));
      const cash = Number(openingCash) || 0;
      b.treasuries = b.treasuries.map((t) => ({ ...t, openingBalance: cash }));
      await completeSetup(b);
      addToast('success', `مرحباً بك في ${companyName.trim()}`, 'تم إعداد البرنامج ويمكنك البدء بإدخال الفواتير والسندات');
    } catch (err) {
      console.error(err);
      addToast('error', 'تعذر حفظ الإعداد، حاول مرة أخرى');
      setBusy(false);
    }
  };

  const loadDemo = async () => {
    setBusy(true);
    try {
      await completeSetup(createDemoBundle());
      addToast('info', 'تم تحميل بيانات تجريبية', 'كلمة مرور المستخدم admin هي 123. للبدء الفعلي استخدم "تصفير المنظومة" من الإعدادات.');
    } catch (err) {
      console.error(err);
      addToast('error', 'تعذر تحميل البيانات التجريبية');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-emerald-50 flex items-center justify-center p-4 text-right">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="p-6 bg-gradient-to-l from-emerald-800 to-teal-700 text-white">
          <div className="flex items-center gap-3">
            <img src={appIcon} alt="" className="w-12 h-12 drop-shadow" />
            <div>
              <h1 className="text-xl font-black">سَنَد</h1>
              <p className="text-xs text-emerald-100 mt-0.5">سندك في إدارة حساباتك — إعداد البرنامج لأول مرة</p>
            </div>
          </div>
          {step >= 0 && (
            <div className="flex items-center gap-2 mt-5">
              {STEPS.map((label, i) => (
                <div key={label} className="flex-1">
                  <div className={`h-1.5 rounded-full ${i <= step ? 'bg-white' : 'bg-white/25'}`} />
                  <div className={`text-[11px] mt-1.5 font-bold ${i === step ? 'text-white' : 'text-emerald-100/70'}`}>
                    {i + 1}. {label}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 space-y-4">
          {step === -1 && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                أهلاً بك. اختر طريقة البدء، ويمكنك تعديل كل البيانات لاحقاً من الإعدادات.
              </p>
              <button
                type="button"
                onClick={() => setStep(0)}
                className="w-full p-4 rounded-2xl border-2 border-emerald-500 bg-emerald-50/60 hover:bg-emerald-50 text-right flex items-center gap-4 cursor-pointer transition-colors"
              >
                <Sparkles className="w-7 h-7 text-emerald-600 shrink-0" />
                <span>
                  <span className="block font-black text-slate-900">إعداد مؤسسة جديدة</span>
                  <span className="block text-xs text-slate-600 mt-0.5">
                    ابدأ بنسخة نظيفة: اسم المنشأة والشعار والعملة وحساب المدير
                  </span>
                </span>
                <ChevronLeft className="w-5 h-5 text-emerald-600 mr-auto" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={loadDemo}
                className="w-full p-4 rounded-2xl border border-slate-200 hover:bg-slate-50 text-right flex items-center gap-4 cursor-pointer transition-colors disabled:opacity-50"
              >
                <PlayCircle className="w-7 h-7 text-slate-500 shrink-0" />
                <span>
                  <span className="block font-bold text-slate-900">تجربة البرنامج ببيانات تجريبية</span>
                  <span className="block text-xs text-slate-500 mt-0.5">
                    عملاء وفواتير وسندات وهمية للتعرف على البرنامج (يمكن تصفيرها لاحقاً)
                  </span>
                </span>
              </button>
            </div>
          )}

          {step === 0 && (
            <div className="space-y-4">
              <div>
                <label className={labelCls}>اسم المنشأة / الشركة *</label>
                <input autoFocus className={inputCls} value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="مثال: شركة النور للتجارة" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>رقم الهاتف</label>
                  <input className={inputCls} dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="091xxxxxxx" />
                </div>
                <div>
                  <label className={labelCls}>البريد الإلكتروني</label>
                  <input className={inputCls} dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="info@example.com" />
                </div>
              </div>
              <div>
                <label className={labelCls}>المالك أو الشركاء (اختياري)</label>
                <input className={inputCls} value={ownerNames} onChange={(e) => setOwnerNames(e.target.value)} placeholder="مثال: أحمد سالم، خالد عمر" />
                <p className="text-[11px] text-slate-500 mt-1">لتسجيل سحوباتهم. إن كانوا أكثر من واحد افصل بينهم بفاصلة.</p>
              </div>
              <div>
                <label className={labelCls}>العنوان</label>
                <input className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="المدينة - الشارع" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className={labelCls}>العملة</label>
                  <select className={inputCls} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    {CURRENCIES.map((c) => (
                      <option key={c.symbol} value={c.symbol}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>الشعار (اختياري)</label>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onLogo} />
                  <div className="flex items-center gap-2">
                    {logoUrl && (
                      <img src={logoUrl} alt="" className="w-11 h-11 object-contain rounded-lg border border-slate-200 p-0.5" />
                    )}
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="flex-1 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-600 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span>{logoUrl ? 'تغيير الشعار' : 'اختيار صورة'}</span>
                    </button>
                    {logoUrl && (
                      <button type="button" onClick={() => setLogoUrl(undefined)} className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer" title="إزالة">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <p className="text-xs text-slate-500">
                هذا الحساب له كل الصلاحيات، ويمكنك إضافة مستخدمين آخرين (محاسب، كاشير...) لاحقاً.
              </p>
              <div>
                <label className={labelCls}>اسم المدير الكامل *</label>
                <input autoFocus className={inputCls} value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="يظهر في خانة توقيع المطبوعات" />
              </div>
              <div>
                <label className={labelCls}>اسم الدخول *</label>
                <input className={inputCls} dir="ltr" value={username} onChange={(e) => setUsername(e.target.value)} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>كلمة المرور *</label>
                  <input type="password" className={inputCls} dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>تأكيد كلمة المرور *</label>
                  <input type="password" className={inputCls} dir="ltr" value={password2} onChange={(e) => setPassword2(e.target.value)} />
                </div>
              </div>
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                احفظ كلمة المرور في مكان آمن، فهي مطلوبة عند كل تشغيل للبرنامج.
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <label className={labelCls}>لون هوية المؤسسة (يظهر في الفواتير والسندات والكشوف)</label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {BRAND_PRESETS.map((p) => (
                    <button
                      key={p.color}
                      type="button"
                      title={p.name}
                      onClick={() => setBrandColor(p.color)}
                      className={`w-9 h-9 rounded-full border-2 flex items-center justify-center cursor-pointer ${
                        brandColor === p.color ? 'border-slate-900 scale-110' : 'border-white shadow'
                      }`}
                      style={{ background: p.color }}
                    >
                      {brandColor === p.color && <Check className="w-4 h-4 text-white" />}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={labelCls}>الرصيد الحالي في الخزينة النقدية (اختياري)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    className={inputCls}
                    value={openingCash}
                    onChange={(e) => setOpeningCash(e.target.value)}
                    onWheel={(e) => (e.target as HTMLInputElement).blur()}
                    placeholder="0"
                  />
                  <span className="text-sm font-bold text-slate-500 shrink-0">{currency}</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  يمكنك إضافة حسابات المصارف والعملاء والموردين وأرصدتهم السابقة بعد الإعداد.
                </p>
              </div>
            </div>
          )}
        </div>

        {step >= 0 && (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/60 flex items-center gap-1 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              <span>رجوع</span>
            </button>
            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={next}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>التالي</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={finish}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>إنهاء الإعداد والبدء</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
