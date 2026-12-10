import type { SettingsTab } from './CompanySettingsModal';
import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { desktopApi } from '../utils/storage';
import { useLicense } from '../context/LicenseContext';
import type { InvoiceType, VoucherSubType, VoucherType } from '../types';
import {
  Plus,
  UserCheck,
  Shield,
  Download,
  Upload,
  Settings,
  ChevronDown,
  Building,
  Lock,
  HelpCircle,
  Printer,
  Calendar,
  History,
  Moon,
  Sun,
  LayoutDashboard,
  ShoppingCart,
  Truck,
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  KeyRound,
  HandCoins,
} from 'lucide-react';

interface HeaderProps {
  onOpenNewInvoice: (type: InvoiceType) => void;
  onOpenNewVoucher: (type: VoucherType, subType?: VoucherSubType) => void;
  onNavigateToUsers: () => void;
  onOpenCompanySettings: (tab?: SettingsTab) => void;
  onOpenBackups?: () => void;
  onOpenAbout: () => void;
}

/** قائمة منسدلة بسيطة تُغلق عند النقر خارجها */
function useDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);
  return { open, setOpen, ref };
}

const MenuItem: React.FC<{
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  tone?: 'default' | 'danger';
}> = ({ icon: Icon, label, onClick, tone = 'default' }) => (
  <button
    onClick={onClick}
    className={`w-full text-right px-3 py-2 rounded-lg text-sm flex items-center gap-2.5 cursor-pointer transition-colors ${
      tone === 'danger' ? 'text-rose-700 hover:bg-rose-50' : 'text-slate-700 hover:bg-slate-100'
    }`}
  >
    <Icon className={`w-4 h-4 shrink-0 ${tone === 'danger' ? 'text-rose-500' : 'text-slate-400'}`} />
    {label}
  </button>
);

const MenuDivider = () => <div className="h-px bg-slate-100 my-1.5" />;

export const Header: React.FC<HeaderProps> = ({
  onOpenNewInvoice,
  onOpenNewVoucher,
  onNavigateToUsers,
  onOpenCompanySettings,
  onOpenBackups,
  onOpenAbout,
}) => {
  const { settings, currentUser, users, requestUserSwitch, exportDatabase, importDatabase, lockSystem, updateSettings } =
    useApp();
  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const license = useLicense();
  const addMenu = useDropdown();
  const settingsMenu = useDropdown();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const perms = currentUser.permissions;
  const isAdmin = currentUser.role === 'admin';

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        if (content) importDatabase(content);
      };
      reader.readAsText(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    settingsMenu.setOpen(false);
  };

  const pick = (fn: () => void, close: (v: boolean) => void) => () => {
    close(false);
    fn();
  };

  const invoiceItems = perms.canManageInvoices
    ? [
        { icon: ShoppingCart, label: 'فاتورة بيع', run: () => onOpenNewInvoice('sale') },
        { icon: Truck, label: 'فاتورة شراء', run: () => onOpenNewInvoice('purchase') },
        { icon: Wallet, label: 'مصروف', run: () => onOpenNewInvoice('expense') },
      ]
    : [];
  const voucherItems = perms.canManageVouchers
    ? [
        { icon: ArrowDownCircle, label: 'قبض دفعة', run: () => onOpenNewVoucher('receipt') },
        { icon: ArrowUpCircle, label: 'دفع مبلغ', run: () => onOpenNewVoucher('payment') },
        { icon: HandCoins, label: 'سحب المالك', run: () => onOpenNewVoucher('payment', 'owner_withdrawal') },
      ]
    : [];

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
      <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* اسم المنشأة */}
        <div className="flex items-center gap-3 min-w-0">
          {settings.logoUrl ? (
            <div className="w-10 h-10 rounded-xl border border-slate-200 bg-white flex items-center justify-center p-1 shrink-0">
              <img src={settings.logoUrl} alt={settings.companyName} className="w-full h-full object-contain" />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white shrink-0">
              <Building className="w-5 h-5" />
            </div>
          )}
          <h1 className="font-extrabold text-slate-900 text-base sm:text-lg truncate" title={settings.headerNote || undefined}>
            {settings.companyName}
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          {/* زر إضافة واحد لكل العمليات */}
          {invoiceItems.length + voucherItems.length > 0 && (
            <div className="relative ml-2" ref={addMenu.ref}>
              <button
                onClick={() => addMenu.setOpen(!addMenu.open)}
                className="flex items-center gap-1.5 px-4 py-2 text-sm font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>جديد</span>
                <ChevronDown className={`w-3.5 h-3.5 opacity-80 transition-transform ${addMenu.open ? 'rotate-180' : ''}`} />
              </button>
              {addMenu.open && (
                <div className="absolute left-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-slate-200 p-1.5 z-50">
                  {invoiceItems.map((it) => (
                    <MenuItem key={it.label} icon={it.icon} label={it.label} onClick={pick(it.run, addMenu.setOpen)} />
                  ))}
                  {invoiceItems.length > 0 && voucherItems.length > 0 && <MenuDivider />}
                  {voucherItems.map((it) => (
                    <MenuItem key={it.label} icon={it.icon} label={it.label} onClick={pick(it.run, addMenu.setOpen)} />
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            onClick={() => updateSettings({ theme: isDark ? 'light' : 'dark' })}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
            title={isDark ? 'المظهر الفاتح' : 'المظهر الداكن'}
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <button
            onClick={onOpenAbout}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
            title="حول البرنامج والمساعدة"
          >
            <HelpCircle className="w-5 h-5" />
          </button>

          {/* الإعدادات */}
          <div className="relative" ref={settingsMenu.ref}>
            <button
              onClick={() => settingsMenu.setOpen(!settingsMenu.open)}
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                settingsMenu.open ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:bg-slate-100'
              }`}
              title="الإعدادات"
            >
              <Settings className="w-5 h-5" />
            </button>

            {settingsMenu.open && (
              <div className="absolute left-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-1.5 z-50 max-h-[85vh] overflow-y-auto">
                <div className="px-3 py-2 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 font-bold text-sm flex items-center justify-center">
                    {currentUser.fullName.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">{currentUser.fullName}</div>
                    <div className="text-[11px] text-slate-500">
                      {isAdmin ? 'مدير' : currentUser.role === 'accountant' ? 'محاسب' : currentUser.role === 'cashier' ? 'كاشير' : 'مشاهد'}
                    </div>
                  </div>
                </div>
                <MenuDivider />

                {isAdmin && (
                  <>
                    <MenuItem icon={Building} label="بيانات المنشأة" onClick={pick(() => onOpenCompanySettings('general'), settingsMenu.setOpen)} />
                    <MenuItem icon={Printer} label="الطباعة والهوية" onClick={pick(() => onOpenCompanySettings('print'), settingsMenu.setOpen)} />
                  </>
                )}
                <MenuItem icon={LayoutDashboard} label="المظهر والشاشة الرئيسية" onClick={pick(() => onOpenCompanySettings('dashboard'), settingsMenu.setOpen)} />
                {(perms.canManageUsers || isAdmin) && (
                  <MenuItem icon={Shield} label="المستخدمون والصلاحيات" onClick={pick(onNavigateToUsers, settingsMenu.setOpen)} />
                )}
                {isAdmin && (
                  <MenuItem icon={Calendar} label="إقفال السنة والتصفير" onClick={pick(() => onOpenCompanySettings('fiscal'), settingsMenu.setOpen)} />
                )}

                <MenuDivider />
                {desktopApi && onOpenBackups && (
                  <MenuItem icon={History} label="النسخ الاحتياطية والاستعادة" onClick={pick(onOpenBackups, settingsMenu.setOpen)} />
                )}
                <MenuItem icon={Download} label="تصدير نسخة (ملف)" onClick={pick(exportDatabase, settingsMenu.setOpen)} />
                <MenuItem icon={Upload} label="استيراد نسخة (ملف)" onClick={() => fileInputRef.current?.click()} />

                {users.length > 1 && (
                  <>
                    <MenuDivider />
                    <div className="px-3 pt-1 pb-0.5 text-[11px] text-slate-400">تبديل المستخدم</div>
                    {users
                      .filter((u) => u.id !== currentUser.id)
                      .map((u) => (
                        <MenuItem key={u.id} icon={UserCheck} label={u.fullName} onClick={pick(() => requestUserSwitch(u.id), settingsMenu.setOpen)} />
                      ))}
                  </>
                )}

                <MenuDivider />
                <MenuItem
                  icon={KeyRound}
                  label={license.status?.state === 'licensed' ? 'الترخيص (مفعّل)' : 'تفعيل البرنامج'}
                  onClick={pick(license.openActivation, settingsMenu.setOpen)}
                />
                <MenuItem icon={Lock} label="قفل البرنامج" tone="danger" onClick={pick(lockSystem, settingsMenu.setOpen)} />
              </div>
            )}
            <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".json" className="hidden" />
          </div>
        </div>
      </div>
    </header>
  );
};
