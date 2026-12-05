import { useMemo } from 'react';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { TableCell, TableRow } from '@/components/ui/table';
import { CopyBox } from '@/components/ui/copy-box';
import { TextTruncate } from '@/components/ui/text-truncate';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { formatDate } from '@/components/ui/format-date';
import type { GeneralJournalReportItem } from '@/@types/general-journal-report.types';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface LaporanJurnalUmumTableProps {
  data: GeneralJournalReportItem[];
  loading?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  onSortChange?: (key: string, direction: 'asc' | 'desc') => void;
  meta?: {
    currentPage: number;
    perPage: number;
    lastPage: number;
    total: number;
  };
  onPageChange?: (page: number) => void;
}

export function LaporanJurnalUmumTable({
  data,
  loading,
  sortBy,
  sortOrder,
  onSortChange,
  meta,
  onPageChange,
}: LaporanJurnalUmumTableProps) {
  const totals = useMemo(
    () =>
      data.reduce(
        (acc, item) => ({
          debit: acc.debit + (Number(item.debit) || 0),
          credit: acc.credit + (Number(item.credit) || 0),
        }),
        { debit: 0, credit: 0 },
      ),
    [data],
  );

  const columns = useMemo<ColumnDef<GeneralJournalReportItem>[]>(
    () => [
      {
        header: 'Tanggal',
        accessorKey: 'date',
        sortable: true,
        alignment: 'center',
        cell: (item) => formatDate(item.date || item.payment_at || item.created_at || item.general_journal?.date),
      },
      {
        header: 'Kode Jurnal',
        accessorKey: 'code',
        sortable: true,
        alignment: 'left',
        cell: (item) => <CopyBox text={item.code || item.general_journal?.code || '-'} />,
      },
      {
        header: 'Status',
        accessorKey: 'is_paid',
        sortable: true,
        alignment: 'center',
        cell: (item) => {
          const isPaid =
            item.is_paid !== undefined
              ? Boolean(item.is_paid)
              : item.general_journal?.is_paid !== undefined
                ? Boolean(item.general_journal.is_paid)
                : true;

          const isBalanced =
            item.is_balanced !== undefined
              ? Boolean(item.is_balanced)
              : item.general_journal?.is_balanced !== undefined
                ? Boolean(item.general_journal.is_balanced)
                : item.is_valid !== undefined
                  ? Boolean(item.is_valid)
                  : item.general_journal?.is_valid !== undefined
                    ? Boolean(item.general_journal.is_valid)
                    : true;

          return (
            <Badge
              variant="outline"
              className={cn(
                'rounded-full px-2.5 py-0.5 font-semibold text-xs whitespace-nowrap',
                isPaid
                  ? isBalanced
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700',
              )}
            >
              {isPaid
                ? isBalanced
                  ? 'LUNAS & SEIMBANG'
                  : 'LUNAS (BELUM SEIMBANG)'
                : 'BELUM LUNAS'}
            </Badge>
          );
        },
      },
      {
        header: 'Keterangan',
        accessorKey: 'note',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <TextTruncate
            text={item.note || item.general_journal?.note || '-'}
            maxLength={36}
          />
        ),
      },
      {
        header: 'Akun / Posisi',
        accessorKey: 'payments',
        sortable: false,
        alignment: 'left',
        cell: (item) => {
          if (item.payments && item.payments.length > 0) {
            return (
              <div className="flex flex-col gap-1">
                {item.payments.slice(0, 3).map((p, idx) => {
                  const isDeb = String(p.type).toLowerCase() === 'debit' || String(p.type).toLowerCase() === 'debet';
                  return (
                    <div key={p.id ?? idx} className="flex items-center gap-1.5 text-xs">
                      <span
                        className={cn(
                          'inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase',
                          isDeb ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700',
                        )}
                      >
                        {isDeb ? 'D' : 'K'}
                      </span>
                      <span className="truncate max-w-[180px] text-slate-700">
                        {p.account ? `${p.account.code} - ${p.account.name}` : `#${p.account_id}`}
                      </span>
                    </div>
                  );
                })}
                {item.payments.length > 3 && (
                  <span className="text-[10px] text-slate-400">+{item.payments.length - 3} akun lainnya</span>
                )}
              </div>
            );
          }
          const isDebet = item.type === 'debet' || item.type === 'debit';
          return (
            <Badge
              variant="outline"
              className={cn(
                'rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase',
                isDebet
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700',
              )}
            >
              {isDebet ? 'Debet' : 'Kredit'}
            </Badge>
          );
        },
      },
      {
        header: 'Debit (IDR)',
        accessorKey: 'debit',
        sortable: true,
        alignment: 'right',
        cell: (item) => (
          <span className="font-semibold tabular-nums text-emerald-700">
            {Number(item.debit) > 0 ? currenciesFormat('idr', item.debit) : '-'}
          </span>
        ),
      },
      {
        header: 'Kredit (IDR)',
        accessorKey: 'credit',
        sortable: true,
        alignment: 'right',
        cell: (item) => (
          <span className="font-semibold tabular-nums text-rose-700">
            {Number(item.credit) > 0 ? currenciesFormat('idr', item.credit) : '-'}
          </span>
        ),
      },
    ],
    [],
  );

  const footer = (
    <TableRow className="group border-t border-slate-200 bg-slate-50/70 hover:bg-slate-50/70">
      <TableCell colSpan={5} className="px-4 py-4 text-right text-sm font-semibold text-slate-900">
        Grand Total
      </TableCell>
      <TableCell className="px-4 py-4 text-right text-sm font-bold text-slate-900 tabular-nums">
        {currenciesFormat('idr', totals.debit)}
      </TableCell>
      <TableCell className="px-4 py-4 text-right text-sm font-bold text-slate-900 tabular-nums">
        {currenciesFormat('idr', totals.credit)}
      </TableCell>
    </TableRow>
  );

  return (
    <BaseTable
      data={data}
      columns={columns}
      loading={loading}
      footer={footer}
      sortBy={sortBy}
      sortDirection={sortOrder}
      onSortChange={onSortChange}
    />
  );
}
