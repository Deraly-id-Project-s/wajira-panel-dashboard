import { useMemo } from 'react';
import { useRouter } from 'next/router';
import BaseTable, { type ColumnDef } from '@/components/ui/base-table';
import { Badge } from '@/components/ui/badge';
import { CopyBox } from '@/components/ui/copy-box';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { formatDate } from '@/components/ui/format-date';
import { ReferenceLink } from '@/components/ui/reference-link';
import { TableCell, TableRow } from '@/components/ui/table';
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

const formatNullableIdr = (val?: number | null) =>
  val === null || val === undefined ? '-' : currenciesFormat('idr', val);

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
        header: 'NO INVOICE',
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
        header: 'NAMA UNIT',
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
        header: 'NOMOR RANGKA',
        accessorKey: 'chassis_number',
        sortable: true,
        alignment: 'left',
        cell: (item) => (item.chassis_number ? <CopyBox text={item.chassis_number} /> : '-'),
      },
      {
        header: 'NOMOR MESIN',
        accessorKey: 'machine_number',
        sortable: true,
        alignment: 'left',
        cell: (item) => (item.machine_number ? <CopyBox text={item.machine_number} /> : '-'),
      },
      {
        header: isPurchase ? 'HARGA BELI' : 'HARGA JUAL',
        accessorKey: 'price',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.price ?? 0),
      },
      {
        header: isPurchase ? 'DPP BELI' : 'DPP JUAL',
        accessorKey: 'dpp',
        sortable: true,
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.dpp ?? 0),
      },
      {
        header: isPurchase ? 'PPN BELI' : 'PPN JUAL',
        accessorKey: 'ppn',
        sortable: true,
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.ppn ?? 0),
      },
      {
        header: isPurchase ? 'SUPPLIER' : 'CUSTOMER',
        accessorKey: 'person_name',
        sortable: true,
        alignment: 'left',
        cell: (item) => <span className="font-medium text-slate-800">{item.person_name || '-'}</span>,
      },
      {
        header: isPurchase ? 'TANGGAL PEMBELIAN' : 'TANGGAL PENJUALAN',
        accessorKey: 'transaction_date',
        sortable: true,
        alignment: 'left',
        cell: (item) => formatDate(item.transaction_date),
      },
      {
        header: isPurchase ? 'HARGA JUAL' : 'HARGA BELI',
        accessorKey: 'counterpart_price',
        alignment: 'left',
        cell: (item) => formatNullableIdr(item.counterpart_price),
      },
      {
        header: isPurchase ? 'DPP JUAL' : 'DPP BELI',
        accessorKey: 'counterpart_dpp',
        alignment: 'left',
        cell: (item) => formatNullableIdr(item.counterpart_dpp),
      },
      {
        header: isPurchase ? 'PPN JUAL' : 'PPN BELI',
        accessorKey: 'counterpart_ppn',
        alignment: 'left',
        cell: (item) => formatNullableIdr(item.counterpart_ppn),
      },
      {
        header: 'BIAYA BBN',
        accessorKey: 'bbn',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.bbn ?? 0),
      },
      {
        header: 'BIAYA EKSPEDISI',
        accessorKey: 'expedition_fee',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.expedition_fee ?? 0),
      },
      {
        header: 'BIAYA LAINNYA',
        accessorKey: 'other_fee',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.other_fee ?? 0),
      },
      {
        header: 'HPP',
        accessorKey: 'hpp_fee',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.hpp_fee ?? 0),
      },
      {
        header: 'TOTAL',
        accessorKey: 'total',
        alignment: 'left',
        cell: (item) => (
          <span className="font-semibold text-slate-900">
            {currenciesFormat('idr', item.total ?? 0)}
          </span>
        ),
      },
      {
        header: 'STATUS',
        accessorKey: 'is_paid',
        alignment: 'left',
        cell: (item) => renderPaymentBadge(item.is_paid, item.payment_status),
      },
    ],
    [isPurchase, pagination.currentPage, pagination.perPage, slug],
  );

  const sparepartColumns = useMemo<ColumnDef<SparepartTransactionReportRow>[]>(
    () => [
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
        alignment: 'left',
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
        alignment: 'left',
        cell: (item) => item.qty ?? 0,
      },
      {
        header: isPurchase ? 'HARGA BELI' : 'HARGA JUAL',
        accessorKey: 'price',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.price ?? 0),
      },
      {
        header: 'DISKON',
        accessorKey: 'discount',
        alignment: 'left',
        cell: (item) => currenciesFormat('idr', item.discount ?? 0),
      },
      {
        header: 'TOTAL',
        accessorKey: 'total',
        alignment: 'left',
        cell: (item) => (
          <span className="font-semibold text-slate-900">
            {currenciesFormat('idr', item.total ?? 0)}
          </span>
        ),
      },
      {
        header: 'STATUS',
        accessorKey: 'is_paid',
        alignment: 'left',
        cell: (item) => renderPaymentBadge(item.is_paid, item.payment_status),
      },
    ],
    [isPurchase, pagination.currentPage, pagination.perPage, slug],
  );

  const unitTotals = useMemo(() => {
    if (reportItem !== 'unit') {
      return { price: 0, dpp: 0, ppn: 0, counterpartPrice: 0, counterpartDpp: 0, counterpartPpn: 0 };
    }
    return (data as TransactionReportRow[]).reduce(
      (acc, item) => ({
        price: acc.price + (Number(item.price) || 0),
        dpp: acc.dpp + (Number(item.dpp) || 0),
        ppn: acc.ppn + (Number(item.ppn) || 0),
        counterpartPrice: acc.counterpartPrice + (Number(item.counterpart_price) || 0),
        counterpartDpp: acc.counterpartDpp + (Number(item.counterpart_dpp) || 0),
        counterpartPpn: acc.counterpartPpn + (Number(item.counterpart_ppn) || 0),
      }),
      { price: 0, dpp: 0, ppn: 0, counterpartPrice: 0, counterpartDpp: 0, counterpartPpn: 0 },
    );
  }, [data, reportItem]);

  const unitFooter = (
    <TableRow className="group border-t border-slate-200 bg-slate-50/70 hover:bg-slate-50/70">
      <TableCell colSpan={5} className="px-4 py-4 text-right text-sm font-semibold text-slate-900">
        Grand Total
      </TableCell>
      <TableCell className="px-4 py-4 text-right text-sm font-bold text-slate-900">
        {currenciesFormat('idr', unitTotals.price)}
      </TableCell>
      <TableCell className="px-4 py-4 text-right text-sm font-bold text-slate-900">
        {currenciesFormat('idr', unitTotals.dpp)}
      </TableCell>
      <TableCell className="px-4 py-4 text-right text-sm font-bold text-slate-900">
        {currenciesFormat('idr', unitTotals.ppn)}
      </TableCell>
      <TableCell colSpan={2} />
      <TableCell className="px-4 py-4 text-right text-sm font-bold text-slate-900">
        {currenciesFormat('idr', unitTotals.counterpartPrice)}
      </TableCell>
      <TableCell className="px-4 py-4 text-right text-sm font-bold text-slate-900">
        {currenciesFormat('idr', unitTotals.counterpartDpp)}
      </TableCell>
      <TableCell className="px-4 py-4 text-right text-sm font-bold text-slate-900">
        {currenciesFormat('idr', unitTotals.counterpartPpn)}
      </TableCell>
      <TableCell colSpan={6} />
    </TableRow>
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
      footer={unitFooter}
      meta={pagination}
      onPageChange={onPageChange}
      onPerPageChange={onPerPageChange}
      onSortChange={onSortChange}
      showLimitChange
    />
  );
}
