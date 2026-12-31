import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileCheck, FileDown, FileEdit, FileSpreadsheet, FileText, FileUp, FileX } from 'lucide-react';
import { apiClient } from '@/lib/api/client';
import { EmptyState } from '@/components/common/EmptyState';
import { SectionCard } from '@/components/common/SectionCard';
import { SkeletonBlock } from '@/components/common/SkeletonBlock';
import { StatsCard, type StatsCardTone } from '@/components/features/dashboard/StatsCard';
import { cn } from '@/lib/utils';

interface StatDetail {
  bpkb: number;
  stnk: number;
  skpd: number;
  tnkb: number;
}

interface VehicleDocumentStats {
  submission_stats?: StatDetail;
  complete_stats?: StatDetail;
  process_stats?: StatDetail;
  pending_stats?: StatDetail;
  total_pengajuan?: number;
  selesai?: number;
  proses?: number;
  tertunda?: number;
}

interface RegistrationStats {
  invoice_stats: number;
  bpkb_register_stats: number;
  stnk_register_stats: number;
  skpd_register_stats: number;
  bpkb_outstanding_stats: number;
  stnk_outstanding_stats: number;
  skpd_outstanding_stats: number;
}

interface SectionDateProps {
  companyId: string;
  startDate: string | null;
  endDate: string | null;
}

const sumDocumentStats = (stats?: StatDetail | number) => {
  if (stats === null || stats === undefined) return 0;
  if (typeof stats === 'number') return stats;
  return (stats.bpkb || 0) + (stats.stnk || 0) + (stats.skpd || 0) + (stats.tnkb || 0);
};

export function VehicleDocumentOverviewCard({ companyId, startDate, endDate }: SectionDateProps) {
  const { data, isLoading, isError, refetch } = useQuery<VehicleDocumentStats>({
    queryKey: ['vehicle-document-stats', companyId, startDate, endDate],
    queryFn: async () => {
      const response = await apiClient.get('/wapi/stats/vehicle-document-stats', {
        params: {
          company_id: companyId,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        },
      });
      return response.data.data;
    },
    enabled: Boolean(companyId),
  });

  if (isLoading) {
    return <SkeletonBlock variant="section" count={4} />;
  }

  if (isError || !data) {
    return (
      <EmptyState
        variant="error"
        title="Ringkasan dokumen belum dapat dimuat"
        description="Terjadi kendala saat mengambil statistik dokumen kendaraan. Muat ulang untuk mencoba kembali."
        actionLabel="Muat Ulang"
        onAction={() => void refetch()}
      />
    );
  }

  const metrics: Array<{ label: string; value: number; toneClass: string; boxClass: string }> = [
    {
      label: 'Total Pengajuan',
      value: sumDocumentStats(data.submission_stats ?? data.total_pengajuan),
      toneClass: 'text-slate-900',
      boxClass: 'border-slate-200 bg-slate-50/70',
    },
    {
      label: 'Selesai',
      value: sumDocumentStats(data.complete_stats ?? data.selesai),
      toneClass: 'text-emerald-700',
      boxClass: 'border-emerald-200/80 bg-emerald-50/60',
    },
    {
      label: 'Proses',
      value: sumDocumentStats(data.process_stats ?? data.proses),
      toneClass: 'text-amber-700',
      boxClass: 'border-amber-200/80 bg-amber-50/60',
    },
    {
      label: 'Tertunda',
      value: sumDocumentStats(data.pending_stats ?? data.tertunda),
      toneClass: 'text-rose-700',
      boxClass: 'border-rose-200/80 bg-rose-50/60',
    },
  ];

  return (
    <SectionCard
      title="Overview Dokumen Kendaraan"
      description="Ringkasan pengajuan dan penyelesaian dokumen legalitas kendaraan"
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className={cn(
              'rounded-md border p-4 text-center transition-colors duration-200 hover:bg-white',
              metric.boxClass,
            )}
          >
            <p className="text-xs font-medium text-slate-600 sm:text-[13px]">{metric.label}</p>
            <p className={cn('mt-2 text-2xl font-bold tabular-nums', metric.toneClass)}>
              {metric.value.toLocaleString('id-ID')}
            </p>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

export function VehicleRegistrationOverview({ companyId, startDate, endDate }: SectionDateProps) {
  const { data, isLoading, isError, refetch } = useQuery<RegistrationStats>({
    queryKey: ['vehicle-registration-stats', companyId, startDate, endDate],
    queryFn: async () => {
      const response = await apiClient.get('/wapi/stats/vehicle-registration-stats', {
        params: {
          company_id: companyId,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
        },
      });
      return response.data.data;
    },
    enabled: Boolean(companyId),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <SkeletonBlock variant="stats-grid" count={4} />
        <SkeletonBlock variant="stats-grid" count={3} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <EmptyState
        variant="error"
        title="Statistik registrasi kendaraan belum dapat dimuat"
        description="Periksa koneksi Anda lalu muat ulang bagian ini."
        actionLabel="Muat Ulang"
        onAction={() => void refetch()}
      />
    );
  }

  const registrationCards: Array<{
    title: string;
    value: number;
    tone: StatsCardTone;
    icon: React.ComponentType<{ className?: string }>;
    sublabel?: string;
  }> = [
    { title: 'Faktur Masuk', value: data.invoice_stats, tone: 'blue', icon: FileDown },
    { title: 'Daftar BPKB', value: data.bpkb_register_stats, tone: 'emerald', icon: FileCheck },
    { title: 'Daftar STNK', value: data.stnk_register_stats, tone: 'amber', icon: FileText },
    { title: 'Daftar SKPD', value: data.skpd_register_stats, tone: 'slate', icon: FileSpreadsheet },
  ];

  const outstandingCards: Array<{
    title: string;
    value: number;
    tone: StatsCardTone;
    icon: React.ComponentType<{ className?: string }>;
    sublabel?: string;
  }> = [
    { title: 'Outstanding BPKB', value: data.bpkb_outstanding_stats, tone: 'rose', icon: FileX, sublabel: 'Tindak lanjut' },
    { title: 'Outstanding STNK', value: data.stnk_outstanding_stats, tone: 'rose', icon: FileUp, sublabel: 'Tindak lanjut' },
    { title: 'Outstanding SKPD', value: data.skpd_outstanding_stats, tone: 'rose', icon: FileEdit, sublabel: 'Tindak lanjut' },
  ];

  return (
    <SectionCard
      title="Status Registrasi & Outstanding Dokumen"
      description="Pantauan faktur masuk, dokumen terdaftar, serta berkas yang masih menunggu penyelesaian"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {registrationCards.map((card) => (
            <StatsCard
              key={card.title}
              title={card.title}
              value={card.value}
              tone={card.tone}
              icon={card.icon}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {outstandingCards.map((card) => (
            <StatsCard
              key={card.title}
              title={card.title}
              value={card.value}
              tone={card.tone}
              icon={card.icon}
              sublabel={card.sublabel}
            />
          ))}
        </div>
      </div>
    </SectionCard>
  );
}
