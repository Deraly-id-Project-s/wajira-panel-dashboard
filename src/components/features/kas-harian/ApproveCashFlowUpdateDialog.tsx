import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import type { KasHarianLinkedTransactionFlow } from '@/@types/kas-harian.types';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { LoadingState } from '@/components/ui/loading-state';
import { useKasHarianDetail } from '@/hooks/useKasHarian';
import { cn } from '@/lib/utils';

export interface CashFlowNominalSnapshot {
  debetIdr: number;
  creditIdr: number;
  debetUsd: number;
  creditUsd: number;
}

interface ApproveCashFlowUpdateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cashFlowId?: number | null;
  code?: string | null;
  currentAmounts?: CashFlowNominalSnapshot;
  transactionFlows?: KasHarianLinkedTransactionFlow[];
  isPending?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function ApproveCashFlowUpdateDialog({
  open,
  onOpenChange,
  cashFlowId,
  code,
  currentAmounts,
  transactionFlows,
  isPending = false,
  onConfirm,
}: ApproveCashFlowUpdateDialogProps) {
  const needsDetailFetch = Boolean(
    open &&
    cashFlowId &&
    (!transactionFlows || transactionFlows.length === 0),
  );
  const detailQuery = useKasHarianDetail(cashFlowId ?? undefined, {
    enabled: needsDetailFetch,
  });

  const resolvedFlows = useMemo(() => {
    if (transactionFlows && transactionFlows.length > 0) return transactionFlows;
    return detailQuery.data?.transaction_flows ?? [];
  }, [transactionFlows, detailQuery.data?.transaction_flows]);

  const resolvedCurrent = useMemo<CashFlowNominalSnapshot>(() => {
    if (currentAmounts) return currentAmounts;
    const d = detailQuery.data;
    return {
      debetIdr: d?.cash_position?.debet_idr_total ?? Number(d?.debet_total || d?.debet || 0),
      creditIdr: d?.cash_position?.credit_idr_total ?? Number(d?.credit_total || d?.credit || 0),
      debetUsd: d?.cash_position?.debet_usd_total ?? Number(d?.debet_usd_total || d?.debet_usd || 0),
      creditUsd: d?.cash_position?.credit_usd_total ?? Number(d?.credit_usd_total || d?.credit_usd || 0),
    };
  }, [currentAmounts, detailQuery.data]);

  const proposedAmounts = useMemo<CashFlowNominalSnapshot | null>(() => {
    if (resolvedFlows.length === 0) return null;
    return resolvedFlows.reduce<CashFlowNominalSnapshot>(
      (acc, tf) => ({
        debetIdr: acc.debetIdr + Number(tf.bank_idr_debit || 0) + Number(tf.cash_idr_debit || 0),
        creditIdr: acc.creditIdr + Number(tf.bank_idr_credit || 0) + Number(tf.cash_idr_credit || 0),
        debetUsd: acc.debetUsd + Number(tf.bank_usd_debit || 0),
        creditUsd: acc.creditUsd + Number(tf.bank_usd_credit || 0),
      }),
      { debetIdr: 0, creditIdr: 0, debetUsd: 0, creditUsd: 0 },
    );
  }, [resolvedFlows]);

  const comparisonRows = useMemo(() => {
    const rows: Array<{
      label: string;
      currency: 'idr' | 'usd';
      current: number;
      proposed: number | null;
    }> = [
      { label: 'Debet IDR', currency: 'idr', current: resolvedCurrent.debetIdr, proposed: proposedAmounts?.debetIdr ?? null },
      { label: 'Kredit IDR', currency: 'idr', current: resolvedCurrent.creditIdr, proposed: proposedAmounts?.creditIdr ?? null },
      { label: 'Debet USD', currency: 'usd', current: resolvedCurrent.debetUsd, proposed: proposedAmounts?.debetUsd ?? null },
      { label: 'Kredit USD', currency: 'usd', current: resolvedCurrent.creditUsd, proposed: proposedAmounts?.creditUsd ?? null },
    ];

    const nonZeroRows = rows.filter((r) => r.current !== 0 || (r.proposed !== null && r.proposed !== 0));
    return nonZeroRows.length > 0 ? nonZeroRows : rows.slice(0, 2);
  }, [resolvedCurrent, proposedAmounts]);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>Setujui Perubahan Data Kas Harian?</AlertDialogTitle>
          <AlertDialogDescription>
            Data kas harian {code ? <strong className="text-slate-900">{code}</strong> : 'ini'} akan diperbarui
            menggunakan nominal terbaru dari Arus Transaksi, serta statusnya akan otomatis ditandai menjadi{' '}
            <strong className="text-slate-900">Belum Lunas</strong> dan{' '}
            <strong className="text-slate-900">Belum Diposting Jurnal</strong>.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3 text-xs">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold text-slate-800">Perbandingan Nominal</span>
            {detailQuery.isLoading && (
              <span className="text-[11px] text-slate-500">Memuat nominal Arus Transaksi...</span>
            )}
          </div>
          <div className="overflow-hidden rounded border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2">Pos Nominal</th>
                  <th className="px-3 py-2 text-right">Kas Harian (Saat Ini)</th>
                  <th className="px-2 py-2 text-center w-6"></th>
                  <th className="px-3 py-2 text-right">Arus Transaksi (Baru)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparisonRows.map((row) => {
                  const isChanged = row.proposed !== null && row.proposed !== row.current;
                  return (
                    <tr key={row.label} className={cn(isChanged && 'bg-amber-50/60')}>
                      <td className="px-3 py-2 font-medium text-slate-700">{row.label}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                        {currenciesFormat(row.currency, row.current)}
                      </td>
                      <td className="px-1 py-2 text-center text-slate-400">
                        <ArrowRight className="mx-auto h-3.5 w-3.5" />
                      </td>
                      <td
                        className={cn(
                          'px-3 py-2 text-right tabular-nums font-semibold',
                          isChanged ? 'text-amber-700' : 'text-slate-800',
                        )}
                      >
                        {row.proposed !== null ? currenciesFormat(row.currency, row.proposed) : '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Batal</AlertDialogCancel>
          <AlertDialogAction
            disabled={isPending}
            onClick={(event) => {
              event.preventDefault();
              void onConfirm();
            }}
            className="bg-amber-600 text-white hover:bg-amber-700"
          >
            {isPending ? <LoadingState variant="inline" text="Menyetujui..." iconClassName="text-white" /> : 'Setujui Perubahan Data'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
