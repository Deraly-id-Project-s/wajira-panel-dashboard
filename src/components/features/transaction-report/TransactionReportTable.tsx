import { useMemo } from 'react';
import { useRouter } from 'next/router';
import BaseTable, { type ColumnDef } from '@/components/ui/base-table';
import { Badge } from '@/components/ui/badge';
import { CopyBox } from '@/components/ui/copy-box';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { formatDate } from '@/components/ui/format-date';
import { ReferenceLink } from '@/components/ui/reference-link';
import type {
  SparepartTransactionReportRow,
  TransactionReportRow,
  TransactionReportType,
} from '@/services/transaction-report.service';

interface TransactionReportTableProps {
  type: TransactionReportType;
  reportItem: 'unit' | 'sparepart';
  data: Array<TransactionReportRow | SparepartTransactionReportRow>;
  pagination: {
    currentPage: number;
    lastPage: number;
    total: number;
    perPage: number;
  };
  isLoading: boolean;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
  onSortChange: (key: string, direction: 'asc' | 'desc') => void;
}

const renderPaymentBadge = (isPaid?: boolean, paymentStatus?: string) => (
  <Badge
    variant="outline"
    className={
      isPaid
        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
        : 'border-amber-200 bg-amber-50 text-amber-700'
    }
  >
    {paymentStatus || (isPaid ? 'Lunas' : 'Belum Lunas')}
  </Badge>
);

export default function TransactionReportTable({
  type,
  reportItem,
  data,
  pagination,
  isLoading,
  onPageChange,
  onPerPageChange,
  onSortChange,
}: TransactionReportTableProps) {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';
  const isPurchase = type === 'purchase';

  const unitColumns = useMemo<ColumnDef<TransactionReportRow>[]>(
    () => [
      {
        header: 'NO',
        alignment: 'center',
        cell: (_, idx) => idx + 1 + ((pagination.currentPage || 1) - 1) * (pagination.perPage || 25),
      },
      {
        header: isPurchase ? 'NO PEMBELIAN' : 'NO PENJUALAN',
        accessorKey: 'transaction_code',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <CopyBox
            text={item.transaction_code}
            href={`/dashboard/${slug}/transaksi/${isPurchase ? 'pembelian-unit' : 'penjualan-unit'}/${item.unit_transaction_id ?? item.id}`}
          />
        ),
      },
      {
        header: isPurchase ? 'TGL BELI' : 'TGL JUAL',
        accessorKey: 'transaction_date',
        sortable: true,
        alignment: 'center',
        cell: (item) => formatDate(item.transaction_date),
      },
      {
        header: isPurchase ? 'SUPPLIER' : 'CUSTOMER',
        accessorKey: 'person_name',
        sortable: true,
        alignment: 'left',
        cell: (item) => <span className="font-medium text-slate-800">{item.person_name || '-'}</span>,
      },
      {
        header: 'TIPE UNIT',
        accessorKey: 'unit_name',
        alignment: 'left',
        cell: (item) => (
          <div>
            <ReferenceLink href={`/dashboard/${slug}/master/type-unit?search=${encodeURIComponent(item.unit_name || '')}`}>
              {item.unit_name || '-'}
            </ReferenceLink>
            {item.color && <div className="text-[11px] text-slate-400">{item.color}</div>}
          </div>
        ),
      },
      {
        header: 'NO. MESIN',
        accessorKey: 'machine_number',
        sortable: true,
        alignment: 'left',
        cell: (item) => (item.machine_number ? <CopyBox text={item.machine_number} /> : '-'),
      },
      {
        header: 'NO. RANGKA',
        accessorKey: 'chassis_number',
        sortable: true,
        alignment: 'left',
        cell: (item) => (item.chassis_number ? <CopyBox text={item.chassis_number} /> : '-'),
      },
      {
        header: isPurchase ? 'HARGA BELI' : 'HARGA JUAL',
        accessorKey: 'price',
        alignment: 'right',
        cell: (item) => currenciesFormat('idr', item.price ?? 0),
      },
      {
        header: 'BIAYA BBN',
        accessorKey: 'bbn',
        alignment: 'right',
        cell: (item) => currenciesFormat('idr', item.bbn ?? 0),
      },
      {
        header: 'BIAYA EKSPEDISI',
        accessorKey: 'expedition_fee',
        alignment: 'right',
        cell: (item) => currenciesFormat('idr', item.expedition_fee ?? 0),
      },
      {
        header: 'BIAYA LAINNYA',
        accessorKey: 'other_fee',
        alignment: 'right',
        cell: (item) => currenciesFormat('idr', item.other_fee ?? 0),
      },
      {
        header: 'HPP',
        accessorKey: 'hpp_fee',
        alignment: 'right',
        cell: (item) => currenciesFormat('idr', item.hpp_fee ?? 0),
      },
      {
        header: 'DPP',
        accessorKey: 'dpp',
        sortable: true,
        alignment: 'right',
        cell: (item) => currenciesFormat('idr', item.dpp ?? 0),
      },
      {
        header: 'PPN',
        accessorKey: 'ppn',
        sortable: true,
        alignment: 'right',
        cell: (item) => currenciesFormat('idr', item.ppn ?? 0),
      },
      {
        header: 'TOTAL',
        accessorKey: 'total',
        alignment: 'right',
        cell: (item) => (
          <span className="font-semibold text-slate-900">
            {currenciesFormat('idr', item.total ?? 0)}
          </span>
        ),
      },
      {
        header: 'STATUS',
        accessorKey: 'is_paid',
        alignment: 'center',
        cell: (item) => renderPaymentBadge(item.is_paid, item.payment_status),
      },
    ],
    [isPurchase, pagination.currentPage, pagination.perPage, slug],
  );

  const sparepartColumns = useMemo<ColumnDef<SparepartTransactionReportRow>[]>(
    () => [
      {
        header: 'NO',
        alignment: 'center',
        cell: (_, idx) => idx + 1 + ((pagination.currentPage || 1) - 1) * (pagination.perPage || 25),
      },
      {
        header: isPurchase ? 'NO PEMBELIAN' : 'NO PENJUALAN',
        accessorKey: 'transaction_code',
        sortable: true,
        alignment: 'left',
        cell: (item) => (
          <CopyBox
            text={item.transaction_code}
            href={`/dashboard/${slug}/transaksi/${isPurchase ? 'pembelian-sparepart' : 'penjualan-sparepart'}/${item.sparepart_transaction_id ?? item.id}`}
          />
        ),
      },
      {
        header: isPurchase ? 'TGL BELI' : 'TGL JUAL',
        accessorKey: 'transaction_date',
        sortable: true,
        alignment: 'center',
        cell: (item) => formatDate(item.transaction_date),
      },
      {
        header: isPurchase ? 'SUPPLIER' : 'CUSTOMER',
        accessorKey: 'person_name',
        sortable: true,
        alignment: 'left',
        cell: (item) => <span className="font-medium text-slate-800">{item.person_name || '-'}</span>,
      },
      {
        header: 'SPAREPART',
        accessorKey: 'sparepart_name',
        alignment: 'left',
        cell: (item) => <span className="font-medium text-slate-900">{item.sparepart_name || '-'}</span>,
      },
      {
        header: 'KODE SPAREPART',
        accessorKey: 'sparepart_code',
        alignment: 'left',
        cell: (item) => <CopyBox text={item.sparepart_code || '-'} />,
      },
      {
        header: 'QTY',
        accessorKey: 'qty',
        alignment: 'center',
        cell: (item) => item.qty ?? 0,
      },
      {
        header: isPurchase ? 'HARGA BELI' : 'HARGA JUAL',
        accessorKey: 'price',
        alignment: 'right',
        cell: (item) => currenciesFormat('idr', item.price ?? 0),
      },
      {
        header: 'DISKON',
        accessorKey: 'discount',
        alignment: 'right',
        cell: (item) => currenciesFormat('idr', item.discount ?? 0),
      },
      {
        header: 'TOTAL',
        accessorKey: 'total',
        alignment: 'right',
        cell: (item) => (
          <span className="font-semibold text-slate-900">
            {currenciesFormat('idr', item.total ?? 0)}
          </span>
        ),
      },
      {
        header: 'STATUS',
        accessorKey: 'is_paid',
        alignment: 'center',
        cell: (item) => renderPaymentBadge(item.is_paid, item.payment_status),
      },
    ],
    [isPurchase, pagination.currentPage, pagination.perPage, slug],
  );

  if (reportItem === 'sparepart') {
    return (
      <BaseTable
        data={data as SparepartTransactionReportRow[]}
        columns={sparepartColumns}
        loading={isLoading}
        meta={pagination}
        onPageChange={onPageChange}
        onPerPageChange={onPerPageChange}
        onSortChange={onSortChange}
        showLimitChange
      />
    );
  }

  return (
    <BaseTable
      data={data as TransactionReportRow[]}
      columns={unitColumns}
      loading={isLoading}
      meta={pagination}
      onPageChange={onPageChange}
      onPerPageChange={onPerPageChange}
      onSortChange={onSortChange}
      showLimitChange
    />
  );
}
