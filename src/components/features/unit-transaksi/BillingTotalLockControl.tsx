'use client';

import * as React from 'react';
import { Lock, Unlock } from 'lucide-react';
import { toast } from 'sonner';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { ConfirmationBox } from '@/components/ui/confirmation-box';
import { useUpdateBillingLockStatus } from '@/hooks/useUnitBilling';
import { formatDate } from '@/lib/utils/format';

export interface BillingTotalLockControlProps {
  billingId?: string | number | null;
  isTotalLocked: boolean;
  lockedAt?: string | null;
  lockedByName?: string | null;
  canEdit?: boolean;
  isUsdTransaction?: boolean;
  compact?: boolean;
  onSuccess?: () => void | Promise<void>;
}

/**
 * Reusable checkbox control + confirmation modal for locking/unlocking unit transaction billing grand_total.
 */
export function BillingTotalLockControl({
  billingId,
  isTotalLocked,
  lockedAt,
  lockedByName,
  canEdit = true,
  isUsdTransaction = false,
  compact = false,
  onSuccess,
}: BillingTotalLockControlProps) {
  const [pendingLockState, setPendingLockState] = React.useState<boolean | null>(null);
  const updateLockStatus = useUpdateBillingLockStatus();

  const hasBilling = Boolean(billingId && String(billingId).trim() !== '');
  const isDisabled = !hasBilling || !canEdit || updateLockStatus.isPending;

  const handleCheckboxChange = (checked: boolean | 'indeterminate') => {
    if (checked === 'indeterminate' || isDisabled) return;
    setPendingLockState(Boolean(checked));
  };

  const handleConfirm = async () => {
    if (!hasBilling || pendingLockState === null) return;

    try {
      await updateLockStatus.mutateAsync({
        billingId: billingId as string | number,
        isTotalLocked: pendingLockState,
      });

      toast.success(
        pendingLockState
          ? 'Nominal grand total tagihan berhasil dikunci.'
          : 'Kunci nominal grand total tagihan berhasil dibuka.',
      );

      setPendingLockState(null);
      await onSuccess?.();
    } catch (error: any) {
      const message =
        error?.response?.data?.message ||
        error?.message ||
        'Gagal memperbarui status penguncian nominal tagihan.';
      toast.error(message);
    }
  };

  const isLocking = pendingLockState === true;

  return (
    <>
      {compact ? (
        <div className="border-t border-slate-100 pt-2.5 mt-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Checkbox
                id="billing-is-total-locked"
                checked={isTotalLocked}
                onCheckedChange={handleCheckboxChange}
                disabled={isDisabled}
                className="cursor-pointer"
              />
              <label
                htmlFor="billing-is-total-locked"
                className="text-xs font-semibold text-slate-700 cursor-pointer select-none"
              >
                Kunci Nominal
              </label>
            </div>
            {isTotalLocked ? (
              <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800 gap-1 text-[11px] font-medium px-2 py-0.5">
                <Lock className="h-3 w-3" />
                <span>Terkunci</span>
              </Badge>
            ) : (
              <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-600 gap-1 text-[11px] font-medium px-2 py-0.5">
                <Unlock className="h-3 w-3" />
                <span>Tidak Terkunci</span>
              </Badge>
            )}
          </div>
          {!hasBilling ? (
            <p className="text-[11px] text-slate-400 mt-1 pl-6">
              Tersedia setelah data tagihan terbentuk.
            </p>
          ) : isTotalLocked && lockedAt ? (
            <p className="text-[11px] text-slate-400 mt-1 pl-6">
              Dikunci pada {formatDate(lockedAt)}
              {lockedByName ? ` oleh ${lockedByName}` : ''}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Checkbox
                id="billing-is-total-locked"
                checked={isTotalLocked}
                onCheckedChange={handleCheckboxChange}
                disabled={isDisabled}
                className="mt-0.5 cursor-pointer"
              />
              <div className="space-y-0.5">
                <label
                  htmlFor="billing-is-total-locked"
                  className="text-sm font-semibold text-slate-800 cursor-pointer select-none flex items-center gap-2"
                >
                  <span>Kunci Nominal ({isUsdTransaction ? 'USD' : 'IDR'})</span>
                </label>
                <p className="text-xs text-slate-500">
                  {hasBilling
                    ? 'Apabila diaktifkan, perubahan kuantitas (qty) atau penggantian tipe unit pada item transaksi tidak akan mengubah nominal grand total tagihan secara otomatis.'
                    : 'Data tagihan (billing) belum tersedia. Penguncian nominal dapat dilakukan setelah tagihan terbentuk.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pl-7 sm:pl-0 shrink-0">
              {isTotalLocked ? (
                <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800 gap-1.5 font-medium">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Nominal Terkunci</span>
                </Badge>
              ) : (
                <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-600 gap-1.5 font-medium">
                  <Unlock className="h-3.5 w-3.5" />
                  <span>Tidak Terkunci</span>
                </Badge>
              )}
              {isTotalLocked && lockedAt ? (
                <span className="text-[11px] text-slate-500">
                  {formatDate(lockedAt)}
                  {lockedByName ? ` oleh ${lockedByName}` : ''}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      )}

      <ConfirmationBox
        open={pendingLockState !== null}
        onOpenChange={(open) => {
          if (!open) setPendingLockState(null);
        }}
        title={
          isLocking
            ? 'Konfirmasi Penguncian Nominal Tagihan'
            : 'Konfirmasi Pembukaan Kunci Nominal Tagihan'
        }
        description={
          isLocking
            ? 'Apakah Anda yakin ingin mengunci nominal grand total pada tagihan transaksi ini?'
            : 'Apakah Anda yakin ingin membuka kunci nominal grand total pada tagihan transaksi ini?'
        }
        infoTitle={
          isLocking
            ? 'Informasi Penguncian Nominal Tagihan'
            : 'Informasi Pembukaan Kunci Nominal Tagihan'
        }
        infoMessage={
          isLocking
            ? 'Setelah nominal grand total dikunci, perubahan kuantitas (qty), harga, atau penggantian tipe unit pada item transaksi tidak lagi mengubah nominal tagihan secara otomatis. Selain itu, penambahan maupun pembaruan item transaksi tidak diperbolehkan melebihi nominal grand total yang telah dikunci.'
            : 'Setelah kunci dibuka, sistem akan menghitung ulang nominal grand total tagihan secara otomatis mengikuti total item transaksi yang aktif saat ini serta menyinkronkan kembali nilai piutang atau utang terkait.'
        }
        infoVariant={isLocking ? 'warning' : 'info'}
        confirmLabel={isLocking ? 'Ya, Kunci Nominal' : 'Ya, Buka Kunci'}
        cancelLabel="Batal"
        confirmVariant={isLocking ? 'default' : 'default'}
        isLoading={updateLockStatus.isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
}
