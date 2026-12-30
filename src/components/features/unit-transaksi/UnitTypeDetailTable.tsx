import { useMemo, useState } from 'react';

import type { UnitTransactionTypeDetail } from '@/@types/unit-transaction.types';
import BaseTable, { type ColumnDef } from '@/components/ui/base-table';
import { SearchPagination } from '@/components/ui/search-pagination';
import { TableFooter, TableRow, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useExportUnitTypeDetails, useUnitTransactionTypeDetails } from '@/hooks/useUnitTransaction';
import { CopyBox } from '@/components/ui/copy-box';
import { ReferenceLink } from '@/components/ui/reference-link';
import { useRouter } from 'next/router';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { Download } from 'lucide-react';
import { createCustomerColumn, createSupplierColumn } from './unitTransactionPersonColumns';
import {
  StockAvailabilityBadge,
  StockConditionBadge,
  StockPositionBadge,
} from '@/components/features/stock-unit/stock-unit-badges';

type UnitTypeDetailTableProps = {
  transactionId: string;
  transactionCode?: string;
  transactionType?: 'purchase' | 'sales' | string;
};

export function UnitTypeDetailTable({
  transactionId,
  transactionCode,
  transactionType,
}: UnitTypeDetailTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [search, setSearch] = useState('');

  const { data, isLoading, isFetching } = useUnitTransactionTypeDetails(transactionId, {
    page: currentPage,
    perPage,
    search: search || undefined,
  });
  const { handleExport, isExporting } = useExportUnitTypeDetails();

  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';

  const rawData = useMemo(() => data?.data ?? [], [data?.data]);

  const isServerPaginated = useMemo(() => {
    if (!data?.meta) return false;
    return (data.meta.lastPage > 1 || data.meta.total > rawData.length) && rawData.length <= perPage;
  }, [data?.meta, rawData.length, perPage]);

  const totalEntries = data?.meta?.total ?? rawData.length;
  const totalPages = isServerPaginated
    ? (data?.meta?.lastPage ?? 1)
    : Math.max(1, Math.ceil(rawData.length / perPage));

  const pagedData = useMemo(() => {
    if (isServerPaginated) return rawData;
    const start = (currentPage - 1) * perPage;
    return rawData.slice(start, start + perPage);
  }, [isServerPaginated, rawData, currentPage, perPage]);

  const columns = useMemo<ColumnDef<UnitTransactionTypeDetail>[]>(
    () => [
      {
        header: 'No',
        alignment: 'left',
        cell: (_item, index) =>
          ((currentPage - 1) * perPage) + index + 1,
      },
      {
        header: 'Kode Unit',
        accessorKey: 'unit_transaction_item.unit_type.code',
        sortable: true,
        cell: (item) => item.unit_transaction_item?.unit_type?.code ? <CopyBox text={item.unit_transaction_item?.unit_type?.code} /> : '-',
      },
      {
        header: 'Tipe Unit',
        accessorKey: 'unit_transaction_item.unit_type.name',
        sortable: true,
        cell: (item) => item.unit_transaction_item?.unit_type?.name ? <ReferenceLink target='_blank' href={`/dashboard/${slug}/master/type-unit/${item.unit_transaction_item?.unit_type?.id}`}>{item.unit_transaction_item?.unit_type?.name}</ReferenceLink> : '-',
      },
      {
        header: 'Warna',
        accessorKey: 'color',
        sortable: true,
        cell: (item) => item.color || '-',
      },
      {
        header: 'Nomor Mesin',
        accessorKey: 'machine_number',
        sortable: true,
        cell: (item) => item?.machine_number ? <CopyBox text={item.machine_number} /> : '-',
      },
      {
        header: 'Nomor Rangka',
        accessorKey: 'chassis_number',
        sortable: true,
        cell: (item) => item?.chassis_number ? <CopyBox text={item.chassis_number} /> : '-',
      },
      createSupplierColumn<UnitTransactionTypeDetail>(slug),
      createCustomerColumn<UnitTransactionTypeDetail>(slug),
      {
        header: 'Sub Blok Warehouse',
        accessorKey: 'warehouse_sub_block.name',
        cell: (item) => {
          const name = item.warehouse_sub_block?.name || (typeof item.warehouse_sub_block === 'string' ? item.warehouse_sub_block : null);
          return name ? <CopyBox text={name} /> : '-';
        },
      },
      {
        header: 'Status Stok',
        accessorKey: 'in_stock',
        alignment: 'left',
        tooltip: 'Status ketersediaan unit fisik di gudang',
        cell: (item) => (
          <StockAvailabilityBadge
            inStock={Boolean(item.in_stock)}
            isForecast={Boolean((item as any).is_forecast)}
            isSoldUnit={Boolean((item as any).is_sold_unit ?? transactionType === 'sales')}
          />
        ),
      },
      {
        header: 'Kondisi Stok',
        accessorKey: 'status',
        alignment: 'left',
        tooltip: 'Kondisi fisik unit saat ini',
        cell: (item) => <StockConditionBadge status={item.status} />,
      },
      {
        header: 'Posisi Stok',
        accessorKey: 'stock_state',
        alignment: 'left',
        tooltip: 'Posisi logistik atau status alur stok unit',
        cell: (item) => (
          <StockPositionBadge
            stockState={item.stock_state}
            conditionStatus={item.status}
            isSoldUnit={Boolean((item as any).is_sold_unit ?? transactionType === 'sales')}
          />
        ),
      },
    ],
    [currentPage, perPage, slug, transactionType],
  );

  const totalUnits = totalEntries;

  const tableFooter = useMemo(() => {
    if (isLoading || !rawData || rawData.length === 0) return null;

    return (
      <TableFooter className="bg-[#f8f9fa] border-t border-slate-200">
        <TableRow className="hover:bg-transparent">
          <TableCell colSpan={columns.length} className="py-3 px-4 text-left">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Unit:
              </span>
              <span className="inline-flex items-baseline gap-1 text-sm font-bold text-slate-900 bg-white border border-slate-200 px-3 py-1 rounded-md shadow-xs">
                <span>{totalUnits.toLocaleString('id-ID')}</span>
                <span className="text-xs font-medium text-slate-600">Unit</span>
              </span>
            </div>
          </TableCell>
        </TableRow>
      </TableFooter>
    );
  }, [columns.length, rawData, isLoading, totalUnits]);

  return (
    <CollapsibleBox
      title="Daftar Detail Unit Tipe"
      description="Rincian identitas dan status setiap unit tipe pada transaksi ini"
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isExporting}
          onClick={() => handleExport(transactionId, transactionCode, { search: search || undefined })}
          className="gap-2 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          {isExporting ? 'Mengekspor...' : 'Export Excel'}
        </Button>
      }
    >
      <div className="p-6">
        <SearchPagination
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setCurrentPage(1);
          }}
          searchPlaceholder="Cari nomor mesin, nomor rangka, warna, supplier, customer..."
          page={currentPage}
          perPage={perPage}
          total={totalEntries}
          lastPage={totalPages}
          onPageChange={setCurrentPage}
          onPerPageChange={(val) => {
            setPerPage(val);
            setCurrentPage(1);
          }}
        >
          <BaseTable
            data={pagedData}
            columns={columns}
            loading={isLoading || isFetching}
            footer={tableFooter}
          />
        </SearchPagination>
      </div>
    </CollapsibleBox>
  );
}
