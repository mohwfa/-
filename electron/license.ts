import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  cleanLicenseKey,
  computeTrial,
  deviceCodeFromBytes,
  fromBase64Url,
  licenseMessage,
  mergeTrial,
  TRIAL_DAYS,
  TRIAL_INVOICES,
  type TrialState,
} from './licenseCore';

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

/** معرّف ويندوز الثابت للجهاز (MachineGuid)، أو ما يقابله في الأنظمة الأخرى */
export function readMachineId(): string {
  try {
    if (process.platform === 'win32') {
      const out = execFileSync(
        'reg',
        ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64'],
        { encoding: 'utf8', windowsHide: true }
      );
      const m = out.match(/MachineGuid\s+REG_SZ\s+(\S+)/i);
      if (m) return m[1];
    } else if (process.platform === 'linux') {
      for (const f of ['/etc/machine-id', '/var/lib/dbus/machine-id']) {
        if (fs.existsSync(f)) {
          const id = fs.readFileSync(f, 'utf8').trim();
          if (id) return id;
        }
      }
    } else if (process.platform === 'darwin') {
      const out = execFileSync('ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice'], { encoding: 'utf8' });
      const m = out.match(/"IOPlatformUUID" = "([^"]+)"/);
      if (m) return m[1];
    }
  } catch {
    /* fall through */
  }
  return `${os.hostname()}|${os.userInfo().username}|${os.cpus()[0]?.model || ''}`;
}

export function deviceCodeForMachine(machineId: string): string {
  const hash = crypto.createHash('sha256').update(`sanad-device|${machineId.trim().toLowerCase()}`).digest();
  return deviceCodeFromBytes(new Uint8Array(hash.subarray(0, 10)));
}

export function verifyLicenseKey(key: string, deviceCode: string, publicKeyX: string): boolean {
  try {
    const sig = Buffer.from(fromBase64Url(cleanLicenseKey(key)));
    if (sig.length !== 64) return false;
    const pub = crypto.createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: publicKeyX }, format: 'jwk' });
    return crypto.verify(null, Buffer.from(licenseMessage(deviceCode)), pub, sig);
  } catch {
    return false;
  }
}

/** مخزن إضافي لحالة التجربة (سجل ويندوز) يبقى حتى بعد حذف البرنامج وبياناته */
export interface TrialStore {
  read(): TrialState | null;
  write(s: TrialState): void;
}

const REG_PATH = 'HKCU\\Software\\Sanad';

export const windowsRegistryStore: TrialStore = {
  read() {
    if (process.platform !== 'win32') return null;
    try {
      const out = execFileSync('reg', ['query', REG_PATH, '/v', 'State'], { encoding: 'utf8', windowsHide: true });
      const m = out.match(/State\s+REG_SZ\s+(\S+)/);
      return m ? (JSON.parse(Buffer.from(m[1], 'base64').toString('utf8')) as TrialState) : null;
    } catch {
      return null;
    }
  },
  write(s) {
    if (process.platform !== 'win32') return;
    try {
      const data = Buffer.from(JSON.stringify(s), 'utf8').toString('base64');
      execFileSync('reg', ['add', REG_PATH, '/v', 'State', '/t', 'REG_SZ', '/d', data, '/f'], { windowsHide: true });
    } catch {
      /* ignore */
    }
  },
};

interface LicenseFile {
  key?: string;
  activatedAt?: string;
  trial?: TrialState;
}

export class LicenseManager {
  private file: string;
  readonly deviceCode: string;

  constructor(
    dir: string,
    private publicKey: string,
    private opts: { machineId?: string; now?: () => Date; stores?: TrialStore[] } = {}
  ) {
    this.file = path.join(dir, 'license.json');
    this.deviceCode = deviceCodeForMachine(opts.machineId ?? readMachineId());
  }

  private now() {
    return this.opts.now ? this.opts.now() : new Date();
  }

  private readFile(): LicenseFile {
    try {
      return JSON.parse(fs.readFileSync(this.file, 'utf8')) as LicenseFile;
    } catch {
      return {};
    }
  }

  private writeFile(data: LicenseFile) {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(data, null, 2));
  }

  private loadTrial(data: LicenseFile): TrialState {
    let merged = data.trial || null;
    for (const s of this.opts.stores || []) merged = mergeTrial(merged, s.read());
    const nowIso = this.now().toISOString();
    return merged || { firstRunAt: nowIso, lastSeenAt: nowIso, invoiceCount: 0 };
  }

  private saveTrial(data: LicenseFile, trial: TrialState) {
    this.writeFile({ ...data, trial });
    for (const s of this.opts.stores || []) s.write(trial);
  }

  private isLicensed(data: LicenseFile) {
    return !!data.key && verifyLicenseKey(data.key, this.deviceCode, this.publicKey);
  }

  status(): LicenseStatus {
    const data = this.readFile();
    const base = { deviceCode: this.deviceCode, trialDays: TRIAL_DAYS, trialInvoices: TRIAL_INVOICES };
    if (this.isLicensed(data)) {
      return { ...base, state: 'licensed', daysLeft: 0, invoicesLeft: 0, activatedAt: data.activatedAt };
    }
    const trial = this.loadTrial(data);
    const info = computeTrial(trial, this.now());
    // نحدّث آخر ظهور للأمام فقط
    const nowIso = this.now().toISOString();
    if (nowIso > trial.lastSeenAt) trial.lastSeenAt = nowIso;
    this.saveTrial(data, trial);
    return {
      ...base,
      state: info.expired ? 'expired' : 'trial',
      daysLeft: info.daysLeft,
      invoicesLeft: info.invoicesLeft,
      clockTampered: info.clockTampered,
    };
  }

  activate(key: string): { ok: boolean; status: LicenseStatus } {
    const clean = cleanLicenseKey(key);
    if (!verifyLicenseKey(clean, this.deviceCode, this.publicKey)) return { ok: false, status: this.status() };
    const data = this.readFile();
    this.writeFile({ ...data, key: clean, activatedAt: this.now().toISOString() });
    return { ok: true, status: this.status() };
  }

  /** تُستدعى عند حفظ فاتورة جديدة أثناء التجربة */
  recordInvoice(): LicenseStatus {
    const data = this.readFile();
    if (this.isLicensed(data)) return this.status();
    const trial = this.loadTrial(data);
    trial.invoiceCount += 1;
    this.saveTrial(data, trial);
    return this.status();
  }
}
