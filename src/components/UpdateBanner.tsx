/**
 * شريط صغير يظهر عند جاهزية تحديث جديد للبرنامج.
 */
import React, { useEffect, useState } from 'react';
import { DownloadCloud, RefreshCw, X } from 'lucide-react';
import { desktopApi, UpdateStatus } from '../utils/storage';

/** متابعة حالة التحديث (تُستخدم أيضاً في قسم "حول") */
export function useUpdateStatus(): UpdateStatus {
  const [status, setStatus] = useState<UpdateStatus>({ state: 'idle' });
  useEffect(() => {
    if (!desktopApi?.onUpdateStatus) return;
    desktopApi.getUpdateStatus().then(setStatus).catch(() => {});
    return desktopApi.onUpdateStatus(setStatus);
  }, []);
  return status;
}

export const UpdateBanner: React.FC = () => {
  const status = useUpdateStatus();
  const [dismissed, setDismissed] = useState(false);

  if (status.state !== 'ready' || dismissed) return null;

  return (
    <div className="no-print bg-emerald-700 text-white text-xs">
      <div className="max-w-[1920px] mx-auto px-4 py-2 flex items-center gap-3">
        <DownloadCloud className="w-4 h-4 shrink-0" />
        <span className="font-bold">الإصدار الجديد {status.version} جاهز للتثبيت.</span>
        <span className="text-emerald-100 hidden sm:inline">سيُثبَّت تلقائياً عند إغلاق البرنامج، أو الآن بإعادة التشغيل.</span>
        <button
          type="button"
          onClick={() => desktopApi?.installUpdate()}
          className="mr-auto px-3 py-1 rounded-lg bg-white text-emerald-800 font-bold flex items-center gap-1 cursor-pointer hover:bg-emerald-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>إعادة التشغيل الآن</span>
        </button>
        <button type="button" onClick={() => setDismissed(true)} className="p-1 rounded hover:bg-white/10 cursor-pointer" title="لاحقاً">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
