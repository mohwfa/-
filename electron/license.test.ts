import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
import { LicenseManager, deviceCodeForMachine, verifyLicenseKey, type TrialStore } from './license';
import { isValidDeviceCode, licenseMessage, toBase64Url, computeTrial, normalizeDeviceCode } from './licenseCore';

ed.hashes.sha512 = sha512;

const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
const pub = publicKey.export({ format: 'jwk' }).x as string;
const seed = Buffer.from(privateKey.export({ format: 'jwk' }).d as string, 'base64url');
/** يحاكي أداة المطوّر: توقيع بمكتبة noble (المستخدمة في الأداة) */
const issue = (code: string) => toBase64Url(ed.sign(new TextEncoder().encode(licenseMessage(code)), new Uint8Array(seed)));

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sanad-lic-'));

test('device code is stable, formatted and self-checking', () => {
  const a = deviceCodeForMachine('ABC-123');
  assert.strictEqual(a, deviceCodeForMachine('abc-123 '));
  assert.match(a, /^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  assert.ok(isValidDeviceCode(a));
  assert.ok(isValidDeviceCode(a.toLowerCase().replace(/-/g, ' ')));
  const n = normalizeDeviceCode(a);
  const typo = n.slice(0, 3) + (n[3] === 'A' ? 'B' : 'A') + n.slice(4);
  assert.strictEqual(isValidDeviceCode(typo), false);
  assert.notStrictEqual(deviceCodeForMachine('other'), a);
});

test('keys signed by the tool verify only for their device', () => {
  const code = deviceCodeForMachine('m1');
  const key = issue(code);
  assert.strictEqual(key.length, 86);
  assert.ok(verifyLicenseKey(key, code, pub));
  assert.ok(verifyLicenseKey(`  ${key.slice(0, 40)}\n${key.slice(40)} `, code, pub));
  assert.strictEqual(verifyLicenseKey(key, deviceCodeForMachine('m2'), pub), false);
  assert.strictEqual(verifyLicenseKey('garbage', code, pub), false);
  assert.strictEqual(verifyLicenseKey(key.slice(0, -2) + 'AA', code, pub), false);
});

test('trial ends after 14 days or 14 invoices, whichever first', () => {
  const start = '2026-01-01T00:00:00.000Z';
  assert.strictEqual(computeTrial({ firstRunAt: start, lastSeenAt: start, invoiceCount: 0 }, new Date('2026-01-10')).expired, false);
  assert.strictEqual(computeTrial({ firstRunAt: start, lastSeenAt: start, invoiceCount: 0 }, new Date('2026-01-15T01:00:00Z')).expired, true);
  assert.strictEqual(computeTrial({ firstRunAt: start, lastSeenAt: start, invoiceCount: 14 }, new Date('2026-01-02')).expired, true);
  const back = computeTrial({ firstRunAt: start, lastSeenAt: '2026-01-10T00:00:00Z', invoiceCount: 1 }, new Date('2026-01-03'));
  assert.ok(back.clockTampered && back.expired);
});

test('LicenseManager: trial counting, registry merge, activation', () => {
  let now = new Date('2026-03-01T10:00:00Z');
  let reg: unknown = null;
  const store: TrialStore = { read: () => reg as never, write: (s) => (reg = JSON.parse(JSON.stringify(s))) };
  const dir = tmp();
  const lm = new LicenseManager(dir, pub, { machineId: 'pc-1', now: () => now, stores: [store] });

  let st = lm.status();
  assert.strictEqual(st.state, 'trial');
  assert.strictEqual(st.daysLeft, 14);
  assert.strictEqual(st.invoicesLeft, 14);
  for (let i = 0; i < 3; i++) st = lm.recordInvoice();
  assert.strictEqual(st.invoicesLeft, 11);

  // حذف ملف الترخيص لا يعيد التجربة لأن السجل يحتفظ بها
  fs.rmSync(path.join(dir, 'license.json'));
  const lm2 = new LicenseManager(dir, pub, { machineId: 'pc-1', now: () => now, stores: [store] });
  assert.strictEqual(lm2.status().invoicesLeft, 11);

  now = new Date('2026-03-20T10:00:00Z');
  assert.strictEqual(lm2.status().state, 'expired');

  assert.strictEqual(lm2.activate(issue(deviceCodeForMachine('pc-2'))).ok, false);
  const res = lm2.activate(issue(lm2.deviceCode));
  assert.ok(res.ok);
  assert.strictEqual(res.status.state, 'licensed');
  assert.strictEqual(new LicenseManager(dir, pub, { machineId: 'pc-1', now: () => now }).status().state, 'licensed');
  // نسخ ملف الترخيص لجهاز آخر لا يفعّله
  assert.strictEqual(new LicenseManager(dir, pub, { machineId: 'pc-9', now: () => now }).status().state, 'expired');
});
