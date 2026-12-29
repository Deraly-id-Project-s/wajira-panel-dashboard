import React from 'react';
import { Activity, Clock, FileText, Mail, ShieldCheck, User } from 'lucide-react';
import type { UserLogItem } from '@/@types/user-log.types';
import { useUserLogReportDetail } from '@/hooks/report/useUserLogReport';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { CopyBox } from '@/components/ui/copy-box';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FormatDate } from '@/components/ui/format-date';
import { LoadingState } from '@/components/ui/loading-state';
import {
  UserLogActionBadge,
  UserLogStateBadge,
  UserLogTypeBadge,
} from './user-log.utils';

interface UserLogDetailDialogProps {
  logId: number | string | null;
  initialItem?: UserLogItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface DetailFieldProps {
  label: string;
  children: React.ReactNode;
}

function DetailField({ label, children }: DetailFieldProps) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <div className="text-sm font-medium text-slate-900">{children}</div>
    </div>
  );
}

export function UserLogDetailDialog({
  logId,
  initialItem,
  open,
  onOpenChange,
}: UserLogDetailDialogProps) {
  const { data: detailData, isLoading, isError } = useUserLogReportDetail(logId, open);
  const item = detailData ?? initialItem ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold text-slate-950">
            <Activity className="h-5 w-5 text-orange-600" />
            <span>Detail Aktivitas Pengguna</span>
            {item?.id ? (
              <span className="text-sm font-normal text-slate-500">#{item.id}</span>
            ) : null}
          </DialogTitle>
          <DialogDescription>
            Informasi lengkap log aktivitas sistem dan pengguna.
          </DialogDescription>
        </DialogHeader>

        {isLoading && !item ? (
          <div className="py-10">
            <LoadingState message="Memuat detail aktivitas..." />
          </div>
        ) : isError && !item ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            Gagal memuat detail aktivitas pengguna. Silakan coba lagi.
          </div>
        ) : item ? (
          <div className="space-y-4">
            <CollapsibleBox
              title="Ringkasan Aktivitas"
              description="Metadata tipe, aksi, status, dan waktu pencatatan"
              icon={ShieldCheck}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <DetailField label="ID Log">
                  <span>#{item.id}</span>
                </DetailField>
                <DetailField label="Waktu Aktivitas">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    <FormatDate value={item.created_at} includeTime />
                  </span>
                </DetailField>
                <DetailField label="Tipe">
                  <UserLogTypeBadge type={item.type} />
                </DetailField>
                <DetailField label="Aksi">
                  <UserLogActionBadge action={item.action} />
                </DetailField>
                <DetailField label="Status">
                  <UserLogStateBadge state={item.state} />
                </DetailField>
                <DetailField label="Diperbarui">
                  <FormatDate value={item.updated_at} includeTime />
                </DetailField>
              </div>
            </CollapsibleBox>

            <CollapsibleBox
              title="Informasi Pengguna"
              description="Akun yang tercatat melakukan aktivitas"
              icon={User}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <DetailField label="Nama Pengguna">
                  <span>{item.user?.name || '-'}</span>
                </DetailField>
                <DetailField label="ID Pengguna">
                  <span>{item.user_id ?? item.user?.id ?? '-'}</span>
                </DetailField>
                <div className="sm:col-span-2">
                  <DetailField label="Email">
                    {item.email || item.user?.email ? (
                      <div className="flex items-center gap-2 pt-0.5">
                        <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                        <CopyBox text={item.email || item.user?.email || '-'} />
                      </div>
                    ) : (
                      <span>-</span>
                    )}
                  </DetailField>
                </div>
              </div>
            </CollapsibleBox>

            <CollapsibleBox
              title="Pesan Aktivitas"
              description="Detail deskripsi aktivitas yang terekam"
              icon={FileText}
            >
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap break-words">
                {item.message || '-'}
              </div>
            </CollapsibleBox>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
