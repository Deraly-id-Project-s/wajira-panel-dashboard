import { useMemo, useState } from 'react';
import type { FinanceRefundRecord, RefundTransactionType } from '@/@types/finance-refund.types';
import FinanceRefundApprovalModal from '@/components/features/finance-refund/FinanceRefundApprovalModal';
import { RefundStatusBadge } from '@/components/features/refund/RefundStatusBadge';
import { Button } from '@/components/ui/button';
import { CopyBox } from '@/components/ui/copy-box';
import { ReferenceLink } from '@/components/ui/reference-link';
import { useRouter } from 'next/router';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { TextTruncate } from '@/components/ui/text-truncate';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { useDeleteFinanceRefund } from '@/hooks/useFinanceRefund';
import { toast } from 'sonner';

const DeleteFinanceRefundAction = ({ item, transactionType }: { item: FinanceRefundRecord, transactionType: RefundTransactionType }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isChecked, setIsChecked] = useState(true);
  const deleteMutation = useDeleteFinanceRefund(transactionType);

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="h-8 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          setIsChecked(true);
          setIsOpen(true);
        }}
      >
        Hapus
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-[425px]" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Konfirmasi Hapus</DialogTitle>
            <DialogDescription className="text-sm text-slate-500">
              Unit akan diperbarui stock status nya juga.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-start space-x-2 py-4">
            <Checkbox
              id={`checkbox-${item.id}`}
              checked={isChecked}
              onCheckedChange={(c) => setIsChecked(Boolean(c))}
              className="mt-0.5"
            />
            <label htmlFor={`checkbox-${item.id}`} className="text-sm font-medium cursor-pointer leading-tight">
              Hapus Data Finance Refund {transactionType === 'sales' ? 'Jual' : 'Beli'}
            </label>
          </div>
          <DialogFooter className="mt-4 sm:justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsOpen(false)} disabled={deleteMutation.isPending}>
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={async (e) => {
                e.stopPropagation();
                try {
                  await deleteMutation.mutateAsync({ refundId: item.id, deleteFinanceRefund: isChecked });
                  toast.success('Data berhasil dihapus');
                  setIsOpen(false);
                } catch (err: any) {
                  toast.error(err.message || 'Gagal menghapus data');
                }
              }}
            >
              {deleteMutation.isPending ? 'Menghapus...' : 'Hapus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

interface FinanceRefundTableProps {
  data: FinanceRefundRecord[];
  isLoading?: boolean;
  transactionType: RefundTransactionType;
  canEdit?: boolean;
  canDelete?: boolean;
}

const formatDate = (value: string) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID');
};

export default function FinanceRefundTable({ data, isLoading = false, transactionType, canEdit, canDelete }: FinanceRefundTableProps) {
  const [selectedRefund, setSelectedRefund] = useState<FinanceRefundRecord | null>(null);
  const router = useRouter();
  const { slug } = router.query;
  const slugStr = typeof slug === 'string' ? slug : '';

  const columns = useMemo<ColumnDef<FinanceRefundRecord>[]>(
    () => [
      {
        header: 'KODE REFUND',
        accessorKey: 'refundCode',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <CopyBox
            text={item.refundCode}
            href={`/dashboard/${slugStr}/finance/${transactionType === 'sales' ? 'refund-jual' : 'refund-beli'}/${item.id}`}
          />
        ),
      },
      {
        header: transactionType === 'sales' ? 'NO PENJUALAN' : 'NO PEMBELIAN',
        accessorKey: 'transactionCode',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <ReferenceLink href={`/dashboard/${slugStr}/transaksi/${transactionType === 'sales' ? 'penjualan-unit' : 'pembelian-unit'}/${item.transactionId}`}>
            {item.transactionCode}
          </ReferenceLink>
        )
      },
      {
        header: transactionType === 'sales' ? 'NAMA CUSTOMER' : 'NAMA SUPPLIER',
        accessorKey: 'partnerName',
        sortable: true,
        alignment: 'left',
        cell: (item) => <ReferenceLink href={`/dashboard/${slugStr}/master/${transactionType === 'sales' ? 'customer' : 'supplier'}?search=${item.partnerName}`}>{item.partnerName}</ReferenceLink>,
      },
      {
        header: 'TANGGAL',
        accessorKey: 'refundDate',
        sortable: true,
        alignment: 'center',
        cell: (item) => <span className="text-slate-800 font-normal">{formatDate(item.refundDate)}</span>,
      },
      {
        header: transactionType === 'sales' ? 'TOTAL PENJUALAN' : 'TOTAL PEMBELIAN',
        accessorKey: 'totalTransaction',
        sortable: true,
        alignment: 'center',
        cell: (item) => (
          <span className="text-slate-800 font-normal">
            {currenciesFormat('idr', item.totalTransaction ?? 0)}
          </span>
        ),
      },
      {
        header: 'TOTAL REFUND',
        accessorKey: 'refundAmount',
        sortable: true,
        alignment: 'center',
        cell: (item) => <span className="text-slate-800 font-normal">{currenciesFormat('idr', item.refundAmount)}</span>,
      },
      {
        header: transactionType === 'sales' ? 'KAS KELUAR' : 'KAS MASUK',
        accessorKey: 'cashName',
        sortable: true,
        alignment: 'left',
        cell: (item) => item.cashName ? (
          <ReferenceLink href={`/dashboard/${slugStr}/master/kas?search=${item.cashName}`}>
            {item.cashName}
          </ReferenceLink >
        ) : <span>-</span>
      },
      {
        header: 'KETERANGAN',
        accessorKey: 'note',
        sortable: true,
        alignment: 'left',
        cell: (item) => <TextTruncate maxLength={20} text={item.note || '-'} />,
      },
      {
        header: 'STATUS',
        accessorKey: 'status',
        sortable: true,
        alignment: 'center',
        cell: (item) => <RefundStatusBadge status={item.status} />,
      },
      {
        header: 'AKSI',
        alignment: 'center',
        sticky: 'right',
        className: 'w-[140px] min-w-[140px] max-w-[140px]',
        headerClassName: 'w-[140px] min-w-[140px] max-w-[140px]',
        cell: (item) => (
          <div className="flex items-center justify-center gap-1.5 py-1">
            <Button
              size="sm"
              variant="outline"
              className="h-8 px-2 text-xs text-slate-700 hover:text-slate-900 border-slate-200 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/dashboard/${slugStr}/finance/${transactionType === 'sales' ? 'refund-jual' : 'refund-beli'}/${item.id}`);
              }}
            >
              Detail
            </Button>
            {canDelete && <DeleteFinanceRefundAction item={item} transactionType={transactionType} />}
          </div>
        ),
      }
    ],
    [transactionType, slugStr, canDelete, router],
  );

  return (
    <>
      <BaseTable
        data={data}
        columns={columns}
        loading={isLoading}
        defaultSort={{ key: 'refundDate', direction: 'desc' }}
        onRowClick={(item) => {
          router.push(`/dashboard/${slugStr}/finance/${transactionType === 'sales' ? 'refund-jual' : 'refund-beli'}/${item.id}`);
        }}
      />

      {selectedRefund ? (
        <FinanceRefundApprovalModal
          open={Boolean(selectedRefund)}
          onClose={() => setSelectedRefund(null)}
          refund={selectedRefund}
          transactionType={transactionType}
        />
      ) : null}
    </>
  );
}
