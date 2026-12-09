/**
 * النسخ الاحتياطية واستعادتها من داخل البرنامج (نسخة سطح المكتب).
 */
import React, { useEffect, useState } from 'react';
import { Database, FolderOpen, History, RotateCcw, Save, X, FileUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BackupInfo, desktopApi } from '../../utils/storage';

const KIND_LABEL: Record<BackupInfo['kind'], string> = {
  daily: 'تلقائية يومية',
  manual: 'يدوية',
  safety: 'قبل الاستعادة',
};

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
  return `${(bytes / 1024 / 1024).toFixed(1)} م.ب`;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.toISOString().substring(0, 10)} ${d.toTimeString().substring(0, 5)}`;
}

export const BackupRestoreModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { addToast, currentUser } = useApp();
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    desktopApi?.listBackups().then(setBackups).catch(() => setBackups([]));
  };

  useEffect(() => {
    if (isOpen) refresh();
  }, [isOpen]);

  if (!isOpen) return null;

  const canManage = currentUser.permissions.canExportBackup;

  const restore = async (name: string | null) => {
    if (!desktopApi || !canManage) return;
    const label = name ? `النسخة "${name}"` : 'الملف الذي ستختاره';
    if (
      !confirm(
        `سيتم استبدال كل البيانات الحالية بـ ${label}.\n\nسيأخذ البرنامج نسخة أمان من الوضع الحالي قبل الاستبدال، ويمكنك الرجوع إليها من هذه القائمة.\n\nهل تريد المتابعة؟`
      )
    )
      return;
    setBusy(true);
    try {
      const res = await desktopApi.restoreBackup(name);
      if (res.restored) {
        addToast('success', 'تمت استعادة النسخة الاحتياطية', 'سيُعاد تحميل البرنامج الآن');
      } else if (res.error) {
        addToast('error', 'تعذرت الاستعادة', res.error);
      }
    } catch (err) {
      console.error(err);
      addToast('error', 'تعذرت استعادة النسخة الاحتياطية');
    } finally {
      setBusy(false);
    }
  };

  const backupNow = async () => {
    if (!desktopApi) return;
    try {
      await desktopApi.backupNow();
      addToast('success', 'تم أخذ نسخة احتياطية الآن');
      refresh();
    } catch {
      addToast('error', 'تعذر أخذ النسخة الاحتياطية');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 text-right">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-slate-900">النسخ الاحتياطية والاستعادة</h3>
              <p className="text-[11px] text-slate-500">
                يأخذ البرنامج نسخة تلقائية كل يوم ويحتفظ بآخر 30 نسخة
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 rounded-xl cursor-pointer" title="إغلاق">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!desktopApi ? (
          <div className="p-6 text-sm text-slate-600">هذه الميزة متاحة في نسخة سطح المكتب فقط.</div>
        ) : (
          <>
            <div className="p-4 flex flex-wrap gap-2 border-b border-slate-100 bg-slate-50/60">
              <button
                type="button"
                onClick={backupNow}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>أخذ نسخة الآن</span>
              </button>
              {canManage && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => restore(null)}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FileUp className="w-4 h-4" />
                  <span>استعادة من ملف آخر...</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => desktopApi?.openBackupFolder()}
                className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                <span>فتح مجلد النسخ</span>
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-4">
              {backups.length === 0 ? (
                <div className="text-center text-sm text-slate-500 py-10">
                  <Database className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                  لا توجد نسخ احتياطية بعد
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-500 border-b border-slate-200">
                      <th className="text-right py-2 font-bold">التاريخ</th>
                      <th className="text-right py-2 font-bold">النوع</th>
                      <th className="text-right py-2 font-bold">الحجم</th>
                      <th className="py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {backups.map((b) => (
                      <tr key={b.name} className="hover:bg-slate-50">
                        <td className="py-2.5 font-mono font-bold text-slate-800" dir="ltr" style={{ textAlign: 'right' }}>
                          {formatDate(b.modifiedAt)}
                        </td>
                        <td className="py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              b.kind === 'safety'
                                ? 'bg-amber-50 text-amber-800'
                                : b.kind === 'manual'
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {KIND_LABEL[b.kind]}
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-500">{formatSize(b.size)}</td>
                        <td className="py-2.5 text-left">
                          {canManage && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => restore(b.name)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>استعادة</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
