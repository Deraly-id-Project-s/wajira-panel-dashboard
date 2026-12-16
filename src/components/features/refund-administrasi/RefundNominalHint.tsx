import type { UnitTransactionRefundNominal } from '@/@types/refund.type';
import { currenciesFormat } from '@/components/ui/currenciesFormat';

interface RefundNominalTotalButtonProps {
  currencyCode: 'idr' | 'usd';
  refundNominal?: UnitTransactionRefundNominal;
  fallbackTotal: number;
  isLoading?: boolean;
  onSelectAmount: (amount: number) => void;
}

/**
 * Clickable badge displaying the refundable nominal from the API.
 */
export function RefundNominalTotalButton({
  currencyCode,
  refundNominal,
  fallbackTotal,
  isLoading = false,
  onSelectAmount,
}: RefundNominalTotalButtonProps) {
  if (isLoading && !refundNominal) {
    return <span className="text-xs text-slate-400">Memuat nominal...</span>;
  }

  const availableTotal = refundNominal ? Number(refundNominal.total_after_refund ?? 0) : fallbackTotal;
  if (availableTotal <= 0) {
    return (
      <span className="inline-flex items-center rounded bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 border border-rose-200">
        Sisa Refund: {currenciesFormat(currencyCode, 0)}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelectAmount(availableTotal)}
      title="Klik untuk mengisi nominal dengan sisa nominal yang dapat direfund"
      className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors cursor-pointer border border-blue-200"
    >
      <span>Total: {currenciesFormat(currencyCode, availableTotal)}</span>
    </button>
  );
}

interface RefundNominalBreakdownProps {
  currencyCode: 'idr' | 'usd';
  refundNominal?: UnitTransactionRefundNominal;
}

/**
 * Displays transaction total, already-refunded total, and remaining refundable nominal.
 */
export function RefundNominalBreakdown({ currencyCode, refundNominal }: RefundNominalBreakdownProps) {
  if (!refundNominal) return null;

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 space-y-1">
      <div className="flex justify-between gap-2">
        <span>Total Transaksi:</span>
        <span className="font-medium text-slate-900">{currenciesFormat(currencyCode, refundNominal.unit_transaction_total)}</span>
      </div>
      <div className="flex justify-between gap-2">
        <span>Sudah Direfund (Lunas):</span>
        <span className="font-medium text-amber-700">{currenciesFormat(currencyCode, refundNominal.refund_total)}</span>
      </div>
      <div className="flex justify-between gap-2 border-t border-slate-200 pt-1">
        <span className="font-medium text-slate-700">Sisa Dapat Direfund:</span>
        <span className="font-semibold text-emerald-700">{currenciesFormat(currencyCode, refundNominal.total_after_refund)}</span>
      </div>
    </div>
  );
}
