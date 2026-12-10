import { backup as sqliteBackup, DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * طبقة التخزين المحلية (SQLite)
 * - جدول records: سجل لكل عنصر (فاتورة، سند، عميل...) مخزّن كـ JSON مع مفتاح المجموعة والمعرّف.
 * - جدول kv: قيم مفردة (الإعدادات، المستخدم الحالي، حالة القفل).
 */

export const COLLECTIONS = [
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

export type CollectionName = (typeof COLLECTIONS)[number];
export type KvKey = (typeof KV_KEYS)[number];

const SCHEMA_VERSION = 1;

export class FinanceDatabase {
  private db: DatabaseSync;

  constructor(public readonly filePath: string) {
    if (filePath !== ':memory:') fs.mkdirSync(path.dirname(filePath), { recursive: true });
    this.db = new DatabaseSync(filePath);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  /** تنفيذ مجموعة عمليات كوحدة واحدة: إما أن تنجح كلها أو تُلغى كلها */
  private transaction(fn: () => void) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      fn();
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  private migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS records (
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        position INTEGER NOT NULL,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (collection, id)
      );
      CREATE INDEX IF NOT EXISTS idx_records_collection ON records (collection, position);
    `);
    this.db
      .prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)')
      .run('schema_version', String(SCHEMA_VERSION));
  }

  /** هل تحتوي القاعدة على أي بيانات محفوظة؟ (للتفريق بين أول تشغيل والتشغيل العادي) */
  isEmpty(): boolean {
    const r = this.db.prepare('SELECT (SELECT COUNT(*) FROM kv) + (SELECT COUNT(*) FROM records) AS n').get() as {
      n: number;
    };
    return Number(r.n) === 0;
  }

  /** تحميل كل البيانات. المجموعات التي لم تُحفظ أبداً تعود null ليستخدم التطبيق القيم الافتراضية. */
  loadAll(): Record<string, unknown> {
    const out: Record<string, unknown> = {};

    const savedCollections = new Set(
      (this.db.prepare("SELECT key FROM kv WHERE key LIKE 'collection:%'").all() as unknown as { key: string }[]).map((r) =>
        r.key.substring('collection:'.length)
      )
    );
    const selectRecords = this.db.prepare('SELECT data FROM records WHERE collection = ? ORDER BY position ASC');
    for (const c of COLLECTIONS) {
      if (!savedCollections.has(c)) {
        out[c] = null;
        continue;
      }
      out[c] = (selectRecords.all(c) as unknown as { data: string }[]).map((r) => JSON.parse(r.data));
    }

    const selectKv = this.db.prepare('SELECT value FROM kv WHERE key = ?');
    for (const k of KV_KEYS) {
      const row = selectKv.get(k) as unknown as { value: string } | undefined;
      out[k] = row ? JSON.parse(row.value) : null;
    }
    return out;
  }

  /**
   * حفظ مجموعة كاملة بطريقة تفاضلية داخل معاملة واحدة:
   * يتم تحديث السجلات المتغيرة فقط وحذف المحذوفة، فإما أن يُحفظ كل شيء أو لا شيء.
   */
  saveCollection(collection: CollectionName, items: Array<{ id?: string }>) {
    if (!COLLECTIONS.includes(collection)) throw new Error(`Unknown collection: ${collection}`);
    if (!Array.isArray(items)) throw new Error('items must be an array');

    const now = new Date().toISOString();
    const existing = new Map(
      (
        this.db.prepare('SELECT id, position, data FROM records WHERE collection = ?').all(collection) as unknown as {
          id: string;
          position: number;
          data: string;
        }[]
      ).map((r) => [r.id, { ...r, position: Number(r.position) }])
    );

    const upsert = this.db.prepare(
      `INSERT INTO records (collection, id, position, data, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(collection, id) DO UPDATE SET position = excluded.position, data = excluded.data, updated_at = excluded.updated_at`
    );
    const del = this.db.prepare('DELETE FROM records WHERE collection = ? AND id = ?');
    const markSaved = this.db.prepare(
      'INSERT OR REPLACE INTO kv (key, value, updated_at) VALUES (?, ?, ?)'
    );

    this.transaction(() => {
      const seen = new Set<string>();
      items.forEach((item, position) => {
        if (!item || typeof item !== 'object') {
          throw new Error(`Invalid record in ${collection}`);
        }
        // مفتاح التخزين: المعرّف نفسه، ومع المعرّفات المكررة أو المفقودة (بيانات قديمة) يُضاف رقم الترتيب
        // حتى لا يضيع أي سجل. المعرّف الأصلي يبقى كما هو داخل بيانات السجل.
        let key = typeof item.id === 'string' && item.id ? item.id : `__noid_${position}`;
        if (seen.has(key)) key = `${key}#dup${position}`;
        seen.add(key);
        const data = JSON.stringify(item);
        const prev = existing.get(key);
        if (!prev || prev.data !== data || prev.position !== position) {
          upsert.run(collection, key, position, data, now);
        }
      });
      for (const id of existing.keys()) {
        if (!seen.has(id)) del.run(collection, id);
      }
      markSaved.run(`collection:${collection}`, 'true', now);
    });
  }

  saveKv(key: KvKey, value: unknown) {
    if (!KV_KEYS.includes(key)) throw new Error(`Unknown key: ${key}`);
    this.db
      .prepare('INSERT OR REPLACE INTO kv (key, value, updated_at) VALUES (?, ?, ?)')
      .run(key, JSON.stringify(value), new Date().toISOString());
  }

  /** نسخة احتياطية آمنة من ملف القاعدة (تعمل حتى أثناء الاستخدام) */
  async backupTo(destination: string) {
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    await sqliteBackup(this.db, destination);
  }

  close() {
    this.db.close();
  }
}

export interface BackupInfo {
  name: string;
  size: number;
  modifiedAt: string;
  kind: 'daily' | 'manual' | 'safety';
}

/** قائمة ملفات النسخ الاحتياطية (الأحدث أولاً) */
export function listBackups(backupDir: string): BackupInfo[] {
  if (!fs.existsSync(backupDir)) return [];
  return fs
    .readdirSync(backupDir)
    .filter((f) => /^finance-.*\.db$/.test(f))
    .map((name) => {
      const st = fs.statSync(path.join(backupDir, name));
      const kind: BackupInfo['kind'] = name.startsWith('finance-manual-')
        ? 'manual'
        : name.startsWith('finance-before-restore-')
          ? 'safety'
          : 'daily';
      return { name, size: st.size, modifiedAt: st.mtime.toISOString(), kind };
    })
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
}

/** التحقق أن الملف قاعدة بيانات صالحة لهذا البرنامج قبل استعادتها */
export function isValidBackupFile(file: string): boolean {
  try {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const rows = db
        .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('records','kv')")
        .all() as Array<{ name: string }>;
      return rows.length === 2;
    } finally {
      db.close();
    }
  } catch {
    return false;
  }
}

/**
 * استبدال ملف القاعدة الحالي بنسخة احتياطية.
 * يجب إغلاق القاعدة الحالية قبل الاستدعاء.
 */
export function replaceDatabaseFile(source: string, target: string) {
  for (const ext of ['-wal', '-shm']) fs.rmSync(target + ext, { force: true });
  fs.copyFileSync(source, target);
}

/**
 * نسخ احتياطي تلقائي يومي: ينشئ نسخة واحدة في اليوم ويحتفظ بآخر `keep` نسخة.
 */
export async function runDailyBackup(db: FinanceDatabase, backupDir: string, keep = 30): Promise<string | null> {
  const today = new Date().toISOString().substring(0, 10);
  const target = path.join(backupDir, `finance-${today}.db`);
  if (fs.existsSync(target)) return null;

  await db.backupTo(target);

  const files = fs
    .readdirSync(backupDir)
    .filter((f) => /^finance-\d{4}-\d{2}-\d{2}\.db$/.test(f))
    .sort();
  while (files.length > keep) {
    const old = files.shift()!;
    try {
      fs.unlinkSync(path.join(backupDir, old));
    } catch {
      /* ignore */
    }
  }
  return target;
}
