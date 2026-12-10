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
  Item,
  Partner,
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
  initialItems,
  initialPartners,
  initialTreasuries,
  initialUsers,
  initialVouchers,
} from '../data/initialData';

export interface LicenseStatus {
  state: 'licensed' | 'trial' | 'expired';
  deviceCode: string;
  daysLeft: number;
  invoicesLeft: number;
  trialDays: number;
  trialInvoices: number;
  activatedAt?: string;
  clockTampered?: boolean;
}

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
  listBackups: () => Promise<BackupInfo[]>;
  checkForUpdates: () => Promise<UpdateStatus>;
  getUpdateStatus: () => Promise<UpdateStatus>;
  installUpdate: () => Promise<void>;
  onUpdateStatus: (cb: (status: UpdateStatus) => void) => () => void;
  restoreBackup: (fileName: string | null) => Promise<{ restored: boolean; error?: string; safetyBackup?: string }>;
  getLicenseStatus: () => Promise<LicenseStatus>;
  activateLicense: (key: string) => Promise<{ ok: boolean; status: LicenseStatus }>;
  recordInvoiceForLicense: () => Promise<LicenseStatus>;
}

export type UpdateStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'none'; version: string }
  | { state: 'available'; version: string }
  | { state: 'downloading'; version: string; percent: number }
  | { state: 'ready'; version: string }
  | { state: 'error'; message: string }
  | { state: 'unsupported' };

export interface BackupInfo {
  name: string;
  size: number;
  modifiedAt: string;
  kind: 'daily' | 'manual' | 'safety';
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
  'items',
  'partners',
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
  items: Item[];
  partners: Partner[];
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
/** تثبيت جديد: لا توجد أي بيانات محفوظة */
export function isFreshInstall(raw: Record<string, unknown>): boolean {
  return [...COLLECTION_KEYS, ...KV_KEYS].every((k) => raw[k] === null || raw[k] === undefined);
}

const today = () => new Date().toISOString().substring(0, 10);

/** حزمة بداية نظيفة لمؤسسة جديدة: حساب نقدي + خزينة رئيسية + مدير بلا كلمة مرور */
export function createFreshBundle(): SingleCompanyBundle {
  const admin: User = {
    ...initialUsers[0],
    fullName: 'مدير النظام',
    password: '',
    createdAt: today(),
  };
  const settings: CompanySettings = {
    ...initialCompanySettings,
    companyName: '',
    phone: '',
    address: '',
    headerNote: '',
    commercialRegister: '',
    taxNumber: '',
    email: '',
    logoUrl: undefined,
    currentFiscalYear: String(new Date().getFullYear()),
    setupCompleted: false,
  };
  return {
    settings,
    parties: [
      {
        id: 'party_cash',
        name: 'حساب نقدي',
        type: 'both',
        phone: '-',
        address: 'نقدي',
        openingBalance: 0,
        openingBalanceType: 'debit',
        isSystem: true,
        createdAt: today(),
      },
    ],
    treasuries: [
      { id: 'treasury_main_cash', name: 'الخزينة الرئيسية', type: 'cash', openingBalance: 0, createdAt: today() },
    ],
    transfers: [],
    invoices: [],
    vouchers: [],
    employees: [],
    employeeTransactions: [],
    users: [admin],
    currentUser: admin,
    isLocked: false,
    fiscalYears: [],
    items: [],
    partners: [],
  };
}

/** البيانات التجريبية (للعرض والتجربة) */
export function createDemoBundle(): SingleCompanyBundle {
  return {
    settings: { ...initialCompanySettings, setupCompleted: true },
    parties: initialParties,
    treasuries: initialTreasuries,
    transfers: [],
    invoices: initialInvoices,
    vouchers: initialVouchers,
    employees: initialEmployees,
    employeeTransactions: initialEmployeeTransactions,
    users: initialUsers,
    currentUser: initialUsers[0],
    isLocked: false,
    fiscalYears: [],
    items: initialItems,
    partners: initialPartners,
  };
}

export function buildBundle(raw: Record<string, unknown>, options: { lockOnStart?: boolean } = {}): SingleCompanyBundle {
  if (isFreshInstall(raw)) return createFreshBundle();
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
    items: pick<Item[]>('items', []),
    partners: pick<Partner[]>('partners', []),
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

/** حفظ الحزمة كاملة (بعد معالج الإعداد أو استعادة البيانات) */
export async function persistBundle(b: SingleCompanyBundle): Promise<void> {
  const entries: Array<[StorageKey, unknown]> = [
    ['settings', b.settings],
    ['parties', b.parties],
    ['treasuries', b.treasuries],
    ['transfers', b.transfers],
    ['invoices', b.invoices],
    ['vouchers', b.vouchers],
    ['employees', b.employees],
    ['emp_tx', b.employeeTransactions],
    ['users', b.users],
    ['currentUser', b.currentUser],
    ['isLocked', b.isLocked],
    ['fiscal_years', b.fiscalYears],
    ['items', b.items],
    ['partners', b.partners || []],
  ];
  for (const [k, v] of entries) await persistItem(k, v);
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
