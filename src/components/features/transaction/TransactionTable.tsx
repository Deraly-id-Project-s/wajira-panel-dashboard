import { useMemo } from 'react';
import type { Transaction } from '@/@types/transaction.types';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Lock, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/utils/format';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { CopyBox } from '@/components/ui/copy-box';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { TransactionUpdateRequestIndicator } from '@/components/features/transaction/TransactionUpdateRequestIndicator';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { TableRow, TableHead, TableCell } from '@/components/ui/table';

interface Props {
  data: Transaction[];
  onEdit: (trx: Transaction) => void;
  onDelete: (trx: Transaction) => void;
  onSyncCashFlow?: (trx: Transaction) => void;
  canEdit: boolean;
  canDelete: boolean;
}

export function TransactionTable({ data, onEdit, onDelete, onSyncCashFlow, canEdit, canDelete }: Props) {
  const columns = useMemo<ColumnDef<Transaction>[]>(
    () => [
      {
        header: 'TANGGAL',
        id: 'date',
        accessorKey: 'date',
        sortable: true,
        alignment: 'center',
        cell: (trx) => <span className="whitespace-nowrap text-slate-700">{formatDate(trx.date)}</span>,
      },
      {
        header: 'NAMA TRANSAKSI',
        id: 'name',
        accessorKey: 'name',
        sortable: true,
        alignment: 'left',
        cell: (trx) => {
          const isLocked = Boolean(trx.is_lock || trx.isLock);
          const hasUpdateRequest = Boolean(trx.has_update_request || trx.hasUpdateRequest);
          return (
            <div className="flex flex-col items-start gap-1.5 py-0.5">
              <div className="flex items-center gap-1.5">
                <CopyBox text={trx.name || '-'} />
                {isLocked && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          className="inline-flex items-center text-amber-600 shrink-0 cursor-help"
                          title="Data terkunci: memiliki relasi atau terhubung dengan data pembayaran yang ada pada administrasi pembelian/penjualan unit/sparepart/perlengkapan dll."
                        >
                          <Lock className="h-3.5 w-3.5" />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs text-xs">
                        Data terkunci: memiliki relasi atau terhubung dengan data pembayaran yang ada pada administrasi pembelian/penjualan unit/sparepart/perlengkapan dll.
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>
              {hasUpdateRequest && <TransactionUpdateRequestIndicator variant="badge" />}
            </div>
          );
        },
      },
      {
        header: 'Debet BCA USD',
        id: 'debitUSD',
        accessorKey: 'debitUSD',
        sortable: true,
        alignment: 'center',
        headerClassName: 'border-l border-slate-200',
        cell: (trx) => (
          <span className={trx.debitUSD ? 'text-green-600 font-medium' : 'text-slate-400'}>
            {trx.debitUSD ? currenciesFormat('usd', trx.debitUSD) : '0'}
          </span>
        ),
      },
      {
        header: 'Kredit BCA USD',
        id: 'creditUSD',
        accessorKey: 'creditUSD',
        sortable: true,
        alignment: 'center',
        cell: (trx) => (
          <span className={trx.creditUSD ? 'text-red-600 font-medium' : 'text-slate-400'}>
            {trx.creditUSD ? currenciesFormat('usd', trx.creditUSD) : '0'}
          </span>
        ),
      },
      {
        header: 'Debet BCA IDR',
        id: 'debitIDR',
        accessorKey: 'debitIDR',
        sortable: true,
        alignment: 'center',
        cell: (trx) => (
          <span className={trx.debitIDR ? 'text-green-600 font-medium' : 'text-slate-400'}>
            {trx.debitIDR ? currenciesFormat('idr', trx.debitIDR) : '0'}
          </span>
        ),
      },
      {
        header: 'Kredit BCA IDR',
        id: 'creditIDR',
        accessorKey: 'creditIDR',
        sortable: true,
        alignment: 'center',
        headerClassName: 'border-r border-slate-200',
        className: 'border-r border-slate-100',
        cell: (trx) => (
          <span className={trx.creditIDR ? 'text-red-600 font-medium' : 'text-slate-400'}>
            {trx.creditIDR ? currenciesFormat('idr', trx.creditIDR) : '0'}
          </span>
        ),
      },
      {
        header: 'DEBET CASH',
        id: 'debitCash',
        accessorKey: 'debitCash',
        sortable: true,
        alignment: 'center',
        cell: (trx) => (
          <span className={trx.debitCash ? 'text-green-600 font-medium' : 'text-slate-400'}>
            {trx.debitCash ? currenciesFormat('idr', trx.debitCash) : '0'}
          </span>
        ),
      },
      {
        header: 'KREDIT CASH',
        id: 'creditCash',
        accessorKey: 'creditCash',
        sortable: true,
        alignment: 'center',
        headerClassName: 'border-r border-slate-200',
        className: 'border-r border-slate-100',
        cell: (trx) => (
          <span className={trx.creditCash ? 'text-red-600 font-medium' : 'text-slate-400'}>
            {trx.creditCash ? currenciesFormat('idr', trx.creditCash) : '0'}
          </span>
        ),
      },
      {
        header: 'KETERANGAN',
        id: 'description',
        accessorKey: 'description',
        sortable: true,
        alignment: 'left',
        headerClassName: 'min-w-[280px]',
        className: 'min-w-[280px]',
        cell: (trx) => (
          <CopyBox text={trx.description || '-'} />
        ),
      },
      {
        header: 'BUKTI TRANSAKSI',
        id: 'transactionProof',
        alignment: 'left',
        headerClassName: 'border-l border-slate-200',
        className: 'border-l border-slate-100',
        cell: (trx) => (
          typeof trx.transactionProof === 'string' && trx.transactionProof ? (
            trx.transactionProof.startsWith('http') ? (
              <a href={trx.transactionProof} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline font-medium">
                Lihat Bukti
              </a>
            ) : (
              <CopyBox text={trx.transactionProof} />
            )
          ) : (
            '-'
          )
        ),
      },
      {
        header: 'ACTION',
        id: 'action',
        alignment: 'center',
        sticky: 'right',
        cell: (trx) => {
          const isLocked = Boolean(trx.is_lock || trx.isLock);
          const isEditDisabled = !canEdit || isLocked;
          const isDeleteDisabled = !canDelete || isLocked;
          const isActionDisabled = isLocked || (isEditDisabled && isDeleteDisabled);

          return (
            <div className="flex justify-center">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="h-8 w-8 p-0 rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    disabled={isActionDisabled}
                    title={isLocked ? 'Data transaksi terkunci karena memiliki relasi atau terhubung dengan data pembayaran yang ada pada administrasi pembelian/penjualan unit/sparepart/perlengkapan dll.' : undefined}
                  >
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-[150px] rounded-md border-slate-200 p-1.5 shadow-lg">
                  <DropdownMenuItem
                    onClick={() => onEdit(trx)}
                    disabled={isEditDisabled}
                    className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer"
                  >
                    Edit
                  </DropdownMenuItem>
                  {onSyncCashFlow && (
                    <DropdownMenuItem
                      onClick={() => onSyncCashFlow(trx)}
                      disabled={isEditDisabled}
                      className="rounded-md px-3 py-2 text-sm text-slate-900 focus:bg-slate-50 cursor-pointer"
                    >
                      Sinkronasi Kas Harian
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={() => onDelete(trx)}
                    disabled={isDeleteDisabled}
                    className="rounded-md px-3 py-2 text-sm text-red-600 focus:bg-red-50 focus:text-red-600 cursor-pointer"
                  >
                    Hapus
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          );
        },
      },
    ],
    [canDelete, canEdit, onDelete, onEdit, onSyncCashFlow]
  );

  const headerGroups = (
    <TableRow className="hover:bg-transparent border-b border-gray-200">
      <TableHead colSpan={2} className="bg-[#f8f9fa]"></TableHead>
      <TableHead colSpan={4} className="px-4 py-2 text-center text-xs font-semibold uppercase text-slate-500 border-l border-r border-slate-200 bg-[#f8f9fa]">
        BANK
      </TableHead>
      <TableHead colSpan={2} className="px-4 py-2 text-center text-xs font-semibold uppercase text-slate-500 border-r border-slate-200 bg-[#f8f9fa]">
        CASH
      </TableHead>
      <TableHead colSpan={2} className="bg-[#f8f9fa]"></TableHead>
      <TableHead className="bg-[#f8f9fa] sticky right-0 z-10 border-l border-slate-200 shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.05)] w-[80px] min-w-[80px] max-w-[80px]"></TableHead>
    </TableRow>
  );

  const totals = useMemo(
    () =>
      data.reduce(
        (acc, trx) => ({
          debitUSD: acc.debitUSD + Number(trx.debitUSD || 0),
          creditUSD: acc.creditUSD + Number(trx.creditUSD || 0),
          debitIDR: acc.debitIDR + Number(trx.debitIDR || 0),
          creditIDR: acc.creditIDR + Number(trx.creditIDR || 0),
          debitCash: acc.debitCash + Number(trx.debitCash || 0),
          creditCash: acc.creditCash + Number(trx.creditCash || 0),
        }),
        { debitUSD: 0, creditUSD: 0, debitIDR: 0, creditIDR: 0, debitCash: 0, creditCash: 0 }
      ),
    [data]
  );

  const summaryCells = [
    { key: 'debitUSD', currency: 'usd' as const, value: totals.debitUSD, colorClass: 'text-green-600', cellClassName: 'border-l border-slate-200' },
    { key: 'creditUSD', currency: 'usd' as const, value: totals.creditUSD, colorClass: 'text-red-600', cellClassName: '' },
    { key: 'debitIDR', currency: 'idr' as const, value: totals.debitIDR, colorClass: 'text-green-600', cellClassName: '' },
    { key: 'creditIDR', currency: 'idr' as const, value: totals.creditIDR, colorClass: 'text-red-600', cellClassName: 'border-r border-slate-200' },
    { key: 'debitCash', currency: 'idr' as const, value: totals.debitCash, colorClass: 'text-green-600', cellClassName: '' },
    { key: 'creditCash', currency: 'idr' as const, value: totals.creditCash, colorClass: 'text-red-600', cellClassName: 'border-r border-slate-200' },
  ];

  const footer = (
    <TableRow className="group border-t border-slate-200 bg-slate-50/70 hover:bg-slate-50/70">
      <TableCell colSpan={2} className="px-4 py-3.5 text-right text-sm font-semibold text-slate-900">
        Total
      </TableCell>
      {summaryCells.map((cell) => (
        <TableCell
          key={cell.key}
          className={`px-4 py-3.5 text-center text-sm font-bold whitespace-nowrap ${cell.value ? cell.colorClass : 'text-slate-400'} ${cell.cellClassName}`}
        >
          {cell.value ? currenciesFormat(cell.currency, cell.value) : '0'}
        </TableCell>
      ))}
      <TableCell colSpan={2} className="bg-slate-50/70" />
      <TableCell className="bg-slate-50/70 sticky right-0 z-10 border-l border-slate-200 shadow-[-4px_0_6px_-4px_rgba(0,0,0,0.05)]" />
    </TableRow>
  );

  return (
    <BaseTable
      data={data}
      columns={columns}
      headerGroups={headerGroups}
      footer={footer}
    />
  );
}
