/**
 * التحديث التلقائي من صفحة الإصدارات (GitHub Releases).
 * يتحقق عند بدء التشغيل، ويُنزّل التحديث في الخلفية، ثم يُثبّته عند إغلاق البرنامج
 * أو فوراً إذا ضغط المستخدم "إعادة التشغيل الآن".
 */
import { app, BrowserWindow, ipcMain } from 'electron';
import { autoUpdater } from 'electron-updater';

export type UpdateStatus =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'none'; version: string }
  | { state: 'available'; version: string }
  | { state: 'downloading'; version: string; percent: number }
  | { state: 'ready'; version: string }
  | { state: 'error'; message: string }
  | { state: 'unsupported' };

let status: UpdateStatus = { state: 'idle' };
let pendingVersion = '';

export function setupAutoUpdater(getWindow: () => BrowserWindow | null, enabled: boolean) {
  const send = (s: UpdateStatus) => {
    status = s;
    getWindow()?.webContents.send('update:status', s);
  };

  ipcMain.handle('update:getStatus', () => status);
  ipcMain.handle('update:install', () => {
    if (status.state === 'ready') autoUpdater.quitAndInstall(false, true);
  });
  ipcMain.handle('update:check', async () => {
    if (!enabled) {
      send({ state: 'unsupported' });
      return status;
    }
    try {
      await autoUpdater.checkForUpdates();
    } catch (err) {
      send({ state: 'error', message: String((err as Error)?.message || err) });
    }
    return status;
  });

  if (!enabled) {
    status = { state: 'unsupported' };
    return;
  }

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = null;

  autoUpdater.on('checking-for-update', () => send({ state: 'checking' }));
  autoUpdater.on('update-not-available', () => send({ state: 'none', version: app.getVersion() }));
  autoUpdater.on('update-available', (info) => {
    pendingVersion = info.version;
    send({ state: 'available', version: info.version });
  });
  autoUpdater.on('download-progress', (p) =>
    send({ state: 'downloading', version: pendingVersion, percent: Math.round(p.percent) })
  );
  autoUpdater.on('update-downloaded', (info) => send({ state: 'ready', version: info.version }));
  autoUpdater.on('error', (err) => send({ state: 'error', message: String(err?.message || err) }));

  // تحقق بعد بدء التشغيل بقليل، ثم كل 6 ساعات (لا يعمل بدون إنترنت ولا يعطل البرنامج)
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 8000);
  setInterval(check, 6 * 60 * 60 * 1000);
}
