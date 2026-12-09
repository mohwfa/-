import { app, BrowserWindow, dialog, ipcMain, Menu, screen, shell } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  COLLECTIONS,
  FinanceDatabase,
  KV_KEYS,
  isValidBackupFile,
  listBackups,
  replaceDatabaseFile,
  runDailyBackup,
  type CollectionName,
  type KvKey,
} from './db';
import { setupAutoUpdater } from './updater';
import { LicenseManager, windowsRegistryStore } from './license';
import { LICENSE_PUBLIC_KEY } from './licenseKey';

const isDev = !!process.env.VITE_DEV_SERVER_URL;

// مجلد بيانات ثابت بحروف لاتينية: %APPDATA%\\Sanad (ما لم يُحدد مجلد آخر عند التشغيل)
if (!app.commandLine.hasSwitch('user-data-dir')) {
  app.setPath('userData', path.join(app.getPath('appData'), 'Sanad'));
}
let mainWindow: BrowserWindow | null = null;
let db: FinanceDatabase | null = null;
let licenseManager: LicenseManager | null = null;
const getLicense = () =>
  (licenseManager ??= new LicenseManager(app.getPath('userData'), LICENSE_PUBLIC_KEY, { stores: [windowsRegistryStore] }));

// تشغيل نسخة واحدة فقط من البرنامج حتى لا تكتب نسختان على نفس قاعدة البيانات
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

const dataDir = () => path.join(app.getPath('userData'), 'data');
const backupDir = () => path.join(app.getPath('userData'), 'backups');

function getDb(): FinanceDatabase {
  if (!db) db = new FinanceDatabase(path.join(dataDir(), 'finance.db'));
  return db;
}

function sanitizeFileName(name: string): string {
  return (name || 'document').replace(/[\\/:*?"<>|]+/g, '_').trim().substring(0, 150) || 'document';
}

function isSafeExternalUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:' || u.protocol === 'whatsapp:';
  } catch {
    return false;
  }
}

function createWindow() {
  // نفتح النافذة بحجم مساحة العمل كاملة ثم نكبّرها، حتى تملأ الشاشة من أول تشغيل
  const work = screen.getPrimaryDisplay().workArea;
  mainWindow = new BrowserWindow({
    x: work.x,
    y: work.y,
    width: Math.max(1024, work.width),
    height: Math.max(680, work.height),
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: 'سند',
    icon: path.join(__dirname, '..', 'resources', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // يبدأ البرنامج بملء الشاشة
  mainWindow.once('ready-to-show', () => {
    mainWindow?.maximize();
    mainWindow?.show();
  });

  // الروابط الخارجية (واتساب، البريد...) تُفتح في المتصفح الافتراضي وليس داخل البرنامج
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank' || url.startsWith('blob:')) {
      return { action: 'allow' };
    }
    if (isSafeExternalUrl(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const current = mainWindow?.webContents.getURL();
    if (current && new URL(url).origin === new URL(current).origin) return;
    event.preventDefault();
    if (isSafeExternalUrl(url)) shell.openExternal(url);
  });

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL!);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpc() {
  ipcMain.handle('db:loadAll', () => getDb().loadAll());

  ipcMain.handle('db:saveCollection', (_e, name: CollectionName, items: Array<{ id?: string }>) => {
    if (!COLLECTIONS.includes(name)) throw new Error('Invalid collection');
    getDb().saveCollection(name, items);
    return true;
  });

  ipcMain.handle('db:saveKv', (_e, key: KvKey, value: unknown) => {
    if (!KV_KEYS.includes(key)) throw new Error('Invalid key');
    getDb().saveKv(key, value);
    return true;
  });

  // حفظ ملف نصي (مثل النسخة الاحتياطية JSON) عبر نافذة "حفظ باسم"
  ipcMain.handle('file:saveText', async (_e, content: string, defaultName: string, ext: string) => {
    if (!mainWindow) return { saved: false };
    const safeExt = /^[a-z0-9]{1,6}$/i.test(ext) ? ext : 'txt';
    const res = await dialog.showSaveDialog(mainWindow, {
      defaultPath: path.join(app.getPath('documents'), `${sanitizeFileName(defaultName)}.${safeExt}`),
      filters: [{ name: safeExt.toUpperCase(), extensions: [safeExt] }],
    });
    if (res.canceled || !res.filePath) return { saved: false };
    fs.writeFileSync(res.filePath, content, 'utf-8');
    return { saved: true, path: res.filePath };
  });

  // توليد PDF من مستند HTML جاهز للطباعة (كشوف الحساب، الفواتير، السندات، التقارير)
  ipcMain.handle(
    'pdf:save',
    async (_e, html: string, defaultName: string, paperSize: 'A4' | 'A5_landscape' | 'A4_portrait' = 'A4') => {
      if (!mainWindow) return { saved: false };
      const res = await dialog.showSaveDialog(mainWindow, {
        defaultPath: path.join(app.getPath('documents'), `${sanitizeFileName(defaultName)}.pdf`),
        filters: [{ name: 'PDF', extensions: ['pdf'] }],
      });
      if (res.canceled || !res.filePath) return { saved: false };

      const tmpFile = path.join(os.tmpdir(), `sf-print-${Date.now()}-${Math.random().toString(36).slice(2)}.html`);
      fs.writeFileSync(tmpFile, html, 'utf-8');
      const win = new BrowserWindow({
        show: false,
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false },
      });
      try {
        await win.loadFile(tmpFile);
        // انتظار تحميل الخطوط قبل التصدير
        await new Promise((r) => setTimeout(r, 300));
        const pdf = await win.webContents.printToPDF({
          printBackground: true,
          pageSize: paperSize === 'A5_landscape' ? 'A5' : 'A4',
          landscape: paperSize === 'A5_landscape',
          margins: { top: 0.3, bottom: 0.3, left: 0.35, right: 0.35 },
        });
        fs.writeFileSync(res.filePath, pdf);
        return { saved: true, path: res.filePath };
      } finally {
        win.destroy();
        fs.rm(tmpFile, { force: true }, () => {});
      }
    }
  );

  ipcMain.handle('shell:showInFolder', (_e, filePath: string) => {
    if (typeof filePath === 'string' && fs.existsSync(filePath)) shell.showItemInFolder(filePath);
  });

  ipcMain.handle('shell:openExternal', (_e, url: string) => {
    if (isSafeExternalUrl(url)) return shell.openExternal(url);
  });

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    dataFile: getDb().filePath,
    backupDir: backupDir(),
  }));

  ipcMain.handle('app:openBackupFolder', () => {
    fs.mkdirSync(backupDir(), { recursive: true });
    return shell.openPath(backupDir());
  });

  // الترخيص والفترة التجريبية
  ipcMain.handle('license:status', () => getLicense().status());
  ipcMain.handle('license:activate', (_e, key: string) => getLicense().activate(String(key || '')));
  ipcMain.handle('license:recordInvoice', () => getLicense().recordInvoice());

  ipcMain.handle('backup:list', () => listBackups(backupDir()));

  // استعادة نسخة احتياطية: من مجلد النسخ (بالاسم) أو من ملف يختاره المستخدم
  ipcMain.handle('backup:restore', async (_e, fileName: string | null) => {
    if (!mainWindow) return { restored: false };
    let source: string;
    if (fileName) {
      if (path.basename(fileName) !== fileName) throw new Error('Invalid backup name');
      source = path.join(backupDir(), fileName);
    } else {
      const res = await dialog.showOpenDialog(mainWindow, {
        title: 'اختر ملف النسخة الاحتياطية',
        defaultPath: backupDir(),
        filters: [{ name: 'قاعدة بيانات', extensions: ['db'] }],
        properties: ['openFile'],
      });
      if (res.canceled || !res.filePaths[0]) return { restored: false };
      source = res.filePaths[0];
    }
    if (!fs.existsSync(source) || !isValidBackupFile(source)) {
      return { restored: false, error: 'الملف ليس نسخة احتياطية صالحة لهذا البرنامج' };
    }
    const current = getDb();
    // نسخة أمان من الوضع الحالي قبل الاستبدال
    const safety = path.join(backupDir(), `finance-before-restore-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
    await current.backupTo(safety);
    // نسخ الملف المختار إلى مكان مؤقت أولاً (قد يكون داخل مجلد النسخ نفسه)
    const tmp = path.join(os.tmpdir(), `sf-restore-${Date.now()}.db`);
    fs.copyFileSync(source, tmp);
    const target = current.filePath;
    current.close();
    db = null;
    try {
      replaceDatabaseFile(tmp, target);
    } finally {
      fs.rm(tmp, { force: true }, () => {});
      getDb(); // إعادة فتح القاعدة (المستعادة، أو الحالية إن فشل النسخ)
    }
    setTimeout(() => mainWindow?.webContents.reload(), 300);
    return { restored: true, safetyBackup: safety };
  });

  ipcMain.handle('app:backupNow', async () => {
    const target = path.join(
      backupDir(),
      `finance-manual-${new Date().toISOString().replace(/[:.]/g, '-')}.db`
    );
    await getDb().backupTo(target);
    return target;
  });
}

app.whenReady().then(async () => {
  if (!isDev) Menu.setApplicationMenu(null);
  registerIpc();
  try {
    getDb();
  } catch (err) {
    dialog.showErrorBox('تعذر فتح قاعدة البيانات', String(err));
    app.quit();
    return;
  }
  createWindow();
  // التحديث التلقائي في النسخة المثبّتة فقط (ليس أثناء التطوير)
  setupAutoUpdater(() => mainWindow, app.isPackaged && !isDev);
  runDailyBackup(getDb(), backupDir()).catch((err) => console.error('Daily backup failed', err));
});

app.on('window-all-closed', () => {
  db?.close();
  db = null;
  app.quit();
});
