/**
 * طبقة التخزين للواجهة:
 * - داخل تطبيق سطح المكتب (Electron): الحفظ في قاعدة SQLite محلية عبر desktopApi.
 * - عند التشغيل في المتصفح (للتطوير فقط): الحفظ في localStorage.
 */
import {
  CompanySettings,
  Employee,
  EmployeeTransaction,
  FiscalYearArchive,
  Invoice,
  Party,
  Treasury,
  TreasuryTransfer,
  User,
  Voucher,
} from '../types';
import {
  initialCompanySettings,
  initialEmployees,
  initialEmployeeTransactions,
  initialInvoices,
  initialParties,
  initialTreasuries,
  initialUsers,
  initialVouchers,
} from '../data/initialData';

export interface DesktopApi {
  isDesktop: true;
  loadAll: () => Promise<Record<string, unknown>>;
  saveCollection: (name: string, items: unknown[]) => Promise<boolean>;
  saveKv: (key: string, value: unknown) => Promise<boolean>;
  saveTextFile: (content: string, defaultName: string, ext: string) => Promise<{ saved: boolean; path?: string }>;
  savePdf: (html: string, defaultName: string, paperSize?: string) => Promise<{ saved: boolean; path?: string }>;
  showInFolder: (filePath: string) => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  getInfo: () => Promise<{ version: string; dataFile: string; backupDir: string }>;
  openBackupFolder: () => Promise<string>;
  backupNow: () => Promise<string>;
}

declare global {
  interface Window {
    desktopApi?: DesktopApi;
  }
}

export const desktopApi: DesktopApi | undefined =
  typeof window !== 'undefined' ? window.desktopApi : undefined;

export const STORAGE_PREFIX = 'simple_finance_system_v2';
const LEGACY_STORAGE_PREFIX = 'barqnet_cmp_alofok';

/** مفاتيح التخزين: مجموعات (قوائم سجلات) وقيم مفردة */
export const COLLECTION_KEYS = [
  'parties',
  'treasuries',
  'transfers',
  'invoices',
  'vouchers',
  'employees',
  'emp_tx',
  'users',
  'fiscal_years',
] as const;
export const KV_KEYS = ['settings', 'currentUser', 'isLocked'] as const;
export type StorageKey = (typeof COLLECTION_KEYS)[number] | (typeof KV_KEYS)[number];

export interface SingleCompanyBundle {
  settings: CompanySettings;
  parties: Party[];
  treasuries: Treasury[];
  transfers: TreasuryTransfer[];
  invoices: Invoice[];
  vouchers: Voucher[];
  employees: Employee[];
  employeeTransactions: EmployeeTransaction[];
  users: User[];
  currentUser: User;
  isLocked: boolean;
  fiscalYears: FiscalYearArchive[];
}

function readLocal(key: string): unknown {
  try {
    const primary = localStorage.getItem(`${STORAGE_PREFIX}_${key}`);
    if (primary) return JSON.parse(primary);
    const legacy = localStorage.getItem(`${LEGACY_STORAGE_PREFIX}_${key}`);
    if (legacy) return JSON.parse(legacy);
  } catch (e) {
    console.error(`Failed to load ${key} from localStorage`, e);
  }
  return null;
}

/**
 * يبني حزمة البيانات من القيم الخام، مع القيم الافتراضية لما لم يُحفظ بعد.
 * - يعيد ربط المستخدم الحالي بنسخته في قائمة المستخدمين (لتطبيق آخر صلاحيات).
 * - يقفل البرنامج عند بدء التشغيل إذا كان للمستخدم كلمة مرور.
 */
export function buildBundle(raw: Record<string, unknown>, options: { lockOnStart?: boolean } = {}): SingleCompanyBundle {
  const pick = <T,>(key: string, fallback: T): T => {
    const v = raw[key];
    return v === null || v === undefined ? fallback : (v as T);
  };

  const settings = { ...initialCompanySettings, ...pick<Partial<CompanySettings>>('settings', {}) } as CompanySettings;
  const users = pick<User[]>('users', initialUsers);
  const safeUsers = users.length > 0 ? users : initialUsers;
  const storedCurrent = pick<User | null>('currentUser', null);
  const currentUser = (storedCurrent && safeUsers.find((u) => u.id === storedCurrent.id)) || safeUsers[0];

  const storedLocked = pick<boolean>('isLocked', false);
  const requireLogin = settings.requirePasswordLogin !== false;
  const isLocked = options.lockOnStart && requireLogin ? !!currentUser.password || storedLocked : storedLocked;

  return {
    settings,
    parties: pick<Party[]>('parties', initialParties),
    treasuries: pick<Treasury[]>('treasuries', initialTreasuries),
    transfers: pick<TreasuryTransfer[]>('transfers', []),
    invoices: pick<Invoice[]>('invoices', initialInvoices),
    vouchers: pick<Voucher[]>('vouchers', initialVouchers),
    employees: pick<Employee[]>('employees', initialEmployees),
    employeeTransactions: pick<EmployeeTransaction[]>('emp_tx', initialEmployeeTransactions),
    users: safeUsers,
    currentUser,
    isLocked,
    fiscalYears: pick<FiscalYearArchive[]>('fiscal_years', []),
  };
}

export async function loadBundle(): Promise<SingleCompanyBundle> {
  if (desktopApi) {
    const raw = await desktopApi.loadAll();
    return buildBundle(raw, { lockOnStart: true });
  }
  const raw: Record<string, unknown> = {};
  for (const k of [...COLLECTION_KEYS, ...KV_KEYS]) raw[k] = readLocal(k);
  return buildBundle(raw);
}

/** حفظ قيمة واحدة. يعيد Promise يُرفض عند فشل الحفظ ليتمكن التطبيق من تنبيه المستخدم. */
export async function persistItem(key: StorageKey, value: unknown): Promise<void> {
  if (desktopApi) {
    if ((COLLECTION_KEYS as readonly string[]).includes(key)) {
      await desktopApi.saveCollection(key, value as unknown[]);
    } else {
      await desktopApi.saveKv(key, value);
    }
    return;
  }
  localStorage.setItem(`${STORAGE_PREFIX}_${key}`, JSON.stringify(value));
}

export function openExternalUrl(url: string) {
  if (desktopApi) {
    desktopApi.openExternal(url);
  } else {
    window.open(url, '_blank', 'noopener');
  }
}

/** حفظ ملف نصي (JSON مثلاً): نافذة "حفظ باسم" في سطح المكتب، وتنزيل عادي في المتصفح */
export async function saveTextFile(
  content: string,
  defaultName: string,
  ext: string
): Promise<{ saved: boolean; path?: string }> {
  if (desktopApi) return desktopApi.saveTextFile(content, defaultName, ext);
  const blob = new Blob([content], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${defaultName}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { saved: true };
}
