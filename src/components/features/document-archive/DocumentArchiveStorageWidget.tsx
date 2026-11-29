import { useMemo } from 'react';
import { Files, HardDrive } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import type { DocumentArchiveStorageInfo } from '@/@types/document-archive.types';

interface DocumentArchiveStorageWidgetProps {
  storageInfo?: DocumentArchiveStorageInfo | null;
  isLoading?: boolean;
}

export function DocumentArchiveStorageWidget({
  storageInfo,
  isLoading,
}: DocumentArchiveStorageWidgetProps) {
  const percentageNum = useMemo(() => {
    if (!storageInfo?.storage?.used_percentage) return 0;
    const parsed = parseFloat(storageInfo.storage.used_percentage.replace('%', '').trim());
    return isNaN(parsed) ? 0 : Math.min(Math.max(parsed, 0), 100);
  }, [storageInfo?.storage?.used_percentage]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="h-32 rounded-lg border border-slate-200 bg-white p-5 shadow-xs animate-pulse">
          <div className="h-4 w-1/3 bg-slate-200 rounded mb-3" />
          <div className="h-8 w-1/2 bg-slate-200 rounded mb-2" />
          <div className="h-4 w-2/3 bg-slate-100 rounded mt-4" />
        </div>
        <div className="h-32 rounded-lg border border-slate-200 bg-white p-5 shadow-xs animate-pulse">
          <div className="h-4 w-1/3 bg-slate-200 rounded mb-3" />
          <div className="h-8 w-1/2 bg-slate-200 rounded mb-2" />
          <div className="h-3 w-full bg-slate-100 rounded mt-4" />
        </div>
      </div>
    );
  }

  if (!storageInfo) return null;

  const { uploaded_files, storage } = storageInfo;
  const formats = Object.entries(uploaded_files?.by_format || {});

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Card 1: Total Dokumen & Format Dokumen */}
      <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
              <Files className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Arsip Dokumen
              </p>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-bold text-slate-900">
                  {uploaded_files?.total_count ?? 0}
                </span>
                <span className="text-xs text-slate-500">
                  berkas ({uploaded_files?.total_formatted || '0 B'})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Rincian Berdasarkan Format Dokumen */}
        <div className="mt-4 pt-3 border-t border-slate-100">
          <p className="text-[11px] font-medium text-slate-500 mb-2">Berdasarkan Format Berkas:</p>
          <div className="flex flex-wrap items-center gap-2">
            {formats.length > 0 ? (
              formats.map(([formatKey, stat]) => (
                <div
                  key={formatKey}
                  className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs"
                >
                  <span className="font-semibold uppercase text-slate-700 font-mono text-[11px]">
                    {formatKey}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-slate-700 font-medium">{stat.count} berkas</span>
                  <span className="text-slate-500 text-[11px]">({stat.formatted})</span>
                </div>
              ))
            ) : (
              <span className="text-xs text-slate-400 italic">Belum ada format berkas terunggah</span>
            )}
          </div>
        </div>
      </div>

      {/* Card 2: Penggunaan Disk & Sisa Storage */}
      <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100">
              <HardDrive className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Penyimpanan Disk ({storage?.disk || 'Server'})
              </p>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-2xl font-bold text-slate-900">
                  {storage?.used_formatted || '0 B'}
                </span>
                <span className="text-xs text-slate-500">
                  terpakai dari {storage?.total_formatted || '0 B'}
                </span>
              </div>
            </div>
          </div>

          <Badge
            variant="outline"
            className={
              percentageNum >= 85
                ? 'border-rose-200 bg-rose-50 text-rose-700 font-semibold'
                : percentageNum >= 70
                ? 'border-amber-200 bg-amber-50 text-amber-700 font-semibold'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 font-semibold'
            }
          >
            {storage?.used_percentage || `${percentageNum.toFixed(1)}%`}
          </Badge>
        </div>

        {/* Progress Bar Visual Sisa & Penggunaan Disk */}
        <div className="mt-4 pt-3 border-t border-slate-100">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-600">
            <span>
              Sisa disk tersedia: <strong className="text-slate-900 font-semibold">{storage?.free_formatted || '0 B'}</strong>
            </span>
            <span className="text-slate-500 font-mono text-[11px]">{percentageNum.toFixed(1)}%</span>
          </div>
          <Progress
            value={percentageNum}
            className="h-2 bg-slate-100"
          />
        </div>
      </div>
    </div>
  );
}
