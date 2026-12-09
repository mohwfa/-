import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { desktopApi, type LicenseStatus } from '../utils/storage';

interface LicenseContextType {
  status: LicenseStatus | null;
  /** البرنامج للعرض فقط (انتهت التجربة دون تفعيل) */
  readOnly: boolean;
  activate: (key: string) => Promise<boolean>;
  recordInvoice: () => void;
  isActivationOpen: boolean;
  openActivation: () => void;
  closeActivation: () => void;
}

const LicenseContext = createContext<LicenseContextType | null>(null);

// في نسخة المتصفح (التطوير) لا يوجد ترخيص: تعامل كنسخة مفعّلة
const WEB_STATUS: LicenseStatus = {
  state: 'licensed',
  deviceCode: '',
  daysLeft: 0,
  invoicesLeft: 0,
  trialDays: 14,
  trialInvoices: 14,
};

export const LicenseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<LicenseStatus | null>(desktopApi?.getLicenseStatus ? null : WEB_STATUS);
  const [isActivationOpen, setActivationOpen] = useState(false);

  useEffect(() => {
    if (!desktopApi?.getLicenseStatus) return;
    const load = () => desktopApi!.getLicenseStatus().then(setStatus).catch(() => setStatus(WEB_STATUS));
    load();
    // إعادة الحساب كل ساعة (لانتهاء الأيام أثناء تشغيل البرنامج)
    const t = setInterval(load, 60 * 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const activate = useCallback(async (key: string) => {
    if (!desktopApi?.activateLicense) return false;
    const res = await desktopApi.activateLicense(key);
    setStatus(res.status);
    return res.ok;
  }, []);

  const recordInvoice = useCallback(() => {
    if (!desktopApi?.recordInvoiceForLicense) return;
    desktopApi.recordInvoiceForLicense().then(setStatus).catch(() => undefined);
  }, []);

  return (
    <LicenseContext.Provider
      value={{
        status,
        readOnly: status?.state === 'expired',
        activate,
        recordInvoice,
        isActivationOpen,
        openActivation: () => setActivationOpen(true),
        closeActivation: () => setActivationOpen(false),
      }}
    >
      {children}
    </LicenseContext.Provider>
  );
};

export function useLicense(): LicenseContextType {
  const ctx = useContext(LicenseContext);
  if (!ctx) throw new Error('useLicense must be used inside LicenseProvider');
  return ctx;
}
