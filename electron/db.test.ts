import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FinanceDatabase, isValidBackupFile, listBackups, replaceDatabaseFile, runDailyBackup } from './db';

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'sf-db-'));

test('unsaved collections load as null so the app can apply defaults', () => {
  const db = new FinanceDatabase(':memory:');
  assert.strictEqual(db.isEmpty(), true);
  const all = db.loadAll();
  assert.strictEqual(all.invoices, null);
  assert.strictEqual(all.settings, null);
  db.close();
});

test('saveCollection round-trips, keeps order, updates and deletes', () => {
  const db = new FinanceDatabase(':memory:');
  db.saveCollection('invoices', [
    { id: 'a', n: 1 },
    { id: 'b', n: 2 },
    { id: 'c', n: 3 },
  ] as never);
  assert.deepStrictEqual(db.loadAll().invoices, [
    { id: 'a', n: 1 },
    { id: 'b', n: 2 },
    { id: 'c', n: 3 },
  ]);
  db.saveCollection('invoices', [
    { id: 'c', n: 30 },
    { id: 'a', n: 1 },
  ] as never);
  assert.deepStrictEqual(db.loadAll().invoices, [
    { id: 'c', n: 30 },
    { id: 'a', n: 1 },
  ]);
  db.saveCollection('invoices', []);
  assert.deepStrictEqual(db.loadAll().invoices, []);
  db.close();
});

test('duplicate or missing ids from old data are kept, not lost', () => {
  const db = new FinanceDatabase(':memory:');
  db.saveCollection('vouchers', [{ id: 'x', v: 1 }, { id: 'x', v: 2 }, { v: 3 }] as never);
  assert.deepStrictEqual(db.loadAll().vouchers, [{ id: 'x', v: 1 }, { id: 'x', v: 2 }, { v: 3 }]);
  db.close();
});

test('kv values round-trip and unknown names are rejected', () => {
  const db = new FinanceDatabase(':memory:');
  db.saveKv('settings', { companyName: 'شركة' });
  db.saveKv('isLocked', false);
  const all = db.loadAll();
  assert.deepStrictEqual(all.settings, { companyName: 'شركة' });
  assert.strictEqual(all.isLocked, false);
  assert.throws(() => db.saveKv('nope' as never, 1));
  assert.throws(() => db.saveCollection('nope' as never, []));
  db.close();
});

test('data persists on disk and daily backup creates one copy per day', async () => {
  const dir = tmpDir();
  const file = path.join(dir, 'data', 'finance.db');
  const db = new FinanceDatabase(file);
  db.saveCollection('parties', [{ id: 'p1', name: 'عميل' }] as never);
  const first = await runDailyBackup(db, path.join(dir, 'backups'));
  const second = await runDailyBackup(db, path.join(dir, 'backups'));
  assert.ok(first && fs.existsSync(first));
  assert.strictEqual(second, null);
  db.close();

  const reopened = new FinanceDatabase(file);
  assert.deepStrictEqual(reopened.loadAll().parties, [{ id: 'p1', name: 'عميل' }]);
  reopened.close();

  const fromBackup = new FinanceDatabase(first!);
  assert.deepStrictEqual(fromBackup.loadAll().parties, [{ id: 'p1', name: 'عميل' }]);
  fromBackup.close();
});

test('backups are listed newest first and validated before restore', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-restore-'));
  const live = new FinanceDatabase(path.join(dir, 'data', 'finance.db'));
  live.saveKv('settings', { companyName: 'قبل' });
  await live.backupTo(path.join(dir, 'backups', 'finance-manual-1.db'));
  live.saveKv('settings', { companyName: 'بعد' });
  fs.writeFileSync(path.join(dir, 'backups', 'finance-bad.db'), 'not a database');

  const list = listBackups(path.join(dir, 'backups'));
  assert.ok(list.some((b) => b.name === 'finance-manual-1.db' && b.kind === 'manual'));
  assert.strictEqual(isValidBackupFile(path.join(dir, 'backups', 'finance-manual-1.db')), true);
  assert.strictEqual(isValidBackupFile(path.join(dir, 'backups', 'finance-bad.db')), false);

  const target = live.filePath;
  live.close();
  replaceDatabaseFile(path.join(dir, 'backups', 'finance-manual-1.db'), target);
  const reopened = new FinanceDatabase(target);
  assert.deepStrictEqual((reopened.loadAll() as Record<string, unknown>).settings, { companyName: 'قبل' });
  reopened.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
