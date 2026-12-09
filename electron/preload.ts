import { contextBridge, ipcRenderer } from 'electron';

// واجهة محدودة وآمنة بين الواجهة (React) والعملية الرئيسية
contextBridge.exposeInMainWorld('desktopApi', {
  isDesktop: true,
  loadAll: () => ipcRenderer.invoke('db:loadAll'),
  saveCollection: (name: string, items: unknown[]) => ipcRenderer.invoke('db:saveCollection', name, items),
  saveKv: (key: string, value: unknown) => ipcRenderer.invoke('db:saveKv', key, value),
  saveTextFile: (content: string, defaultName: string, ext: string) =>
    ipcRenderer.invoke('file:saveText', content, defaultName, ext),
  savePdf: (html: string, defaultName: string, paperSize?: string) =>
    ipcRenderer.invoke('pdf:save', html, defaultName, paperSize),
  showInFolder: (filePath: string) => ipcRenderer.invoke('shell:showInFolder', filePath),
  openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  getInfo: () => ipcRenderer.invoke('app:info'),
  openBackupFolder: () => ipcRenderer.invoke('app:openBackupFolder'),
  backupNow: () => ipcRenderer.invoke('app:backupNow'),
  listBackups: () => ipcRenderer.invoke('backup:list'),
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  getUpdateStatus: () => ipcRenderer.invoke('update:getStatus'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateStatus: (cb: (status: unknown) => void) => {
    const listener = (_e: unknown, status: unknown) => cb(status);
    ipcRenderer.on('update:status', listener);
    return () => ipcRenderer.removeListener('update:status', listener);
  },
  restoreBackup: (fileName: string | null) => ipcRenderer.invoke('backup:restore', fileName),
  getLicenseStatus: () => ipcRenderer.invoke('license:status'),
  activateLicense: (key: string) => ipcRenderer.invoke('license:activate', key),
  recordInvoiceForLicense: () => ipcRenderer.invoke('license:recordInvoice'),
});
