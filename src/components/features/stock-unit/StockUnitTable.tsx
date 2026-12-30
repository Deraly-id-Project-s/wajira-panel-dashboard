import type { StockUnit } from '@/@types/stock-unit.types';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { CopyBox } from '@/components/ui/copy-box';
import { ReferenceLink } from '@/components/ui/reference-link';
import { useRouter } from 'next/router';
import { Badge } from '@/components/ui/badge';
import {
  StockAvailabilityBadge,
  StockConditionBadge,
  StockPositionBadge,
} from './stock-unit-badges';

interface Props {
  data: StockUnit[];
  isLoading: boolean;
}

export default function StockUnitTable({
  data,
  isLoading,
}: Props) {
  const router = useRouter();
  const { slug } = router.query;
  const slugStr = typeof slug === 'string' ? slug : '';

  const columns: ColumnDef<StockUnit>[] = [
    {
      header: 'Nama Unit',
      accessorKey: 'namaUnit',
      sortable: true,
      alignment: 'left',
      cell: (item) => (
        <ReferenceLink href={`/dashboard/${slugStr}/master/type-unit?search=${item?.namaUnit}`}>
          {item.namaUnit}
        </ReferenceLink>
      ),
    },
    {
      header: 'Merk Unit',
      accessorKey: 'branch.name',
      sortable: true,
      alignment: 'left',
      cell: (item) => item?.branch?.name ?? item?.brand?.name ?? item?.unitType?.brand?.name ?? '-',
    },
    {
      header: 'Warna',
      accessorKey: 'warna',
      sortable: true,
      alignment: 'left',
    },
    {
      header: 'Nomor Mesin',
      accessorKey: 'noMesin',
      sortable: true,
      alignment: 'left',
      cell: (item) => <CopyBox text={item.noMesin} />,
    },
    {
      header: 'Nomor Rangka',
      accessorKey: 'noRangka',
      sortable: true,
      alignment: 'left',
      cell: (item) => <CopyBox text={item.noRangka} />,
    },
    {
      header: 'Supplier',
      accessorKey: 'supplier.name',
      sortable: true,
      alignment: 'left',
      cell: (item) =>
        item.supplier?.name ? (
          slugStr ? (
            <ReferenceLink href={`/dashboard/${slugStr}/master/supplier?search=${item.supplier.name}`}>
              {item.supplier.name}
            </ReferenceLink>
          ) : (
            item.supplier.name
          )
        ) : (
          '-'
        ),
    },
    {
      header: 'Customer',
      accessorKey: 'customer.name',
      sortable: true,
      alignment: 'left',
      cell: (item) =>
        item.customer?.name ? (
          slugStr ? (
            <ReferenceLink href={`/dashboard/${slugStr}/master/customer?search=${item.customer.name}`}>
              {item.customer.name}
            </ReferenceLink>
          ) : (
            item.customer.name
          )
        ) : (
          '-'
        ),
    },
    {
      header: 'Sub Blok',
      accessorKey: 'warehouseSubBlock',
      alignment: 'left',
      sortable: true,
      tooltip: 'Lokasi sub-blok penyimpanan unit di dalam gudang',
      cell: (item) => item.warehouseSubBlock?.name ? <CopyBox text={item.warehouseSubBlock.name} /> : <Badge variant='outline' className={`font-semibold bg-white`}>Belum Ditambahkan</Badge>,
    },
    {
      header: 'Status Stok',
      accessorKey: 'inStock',
      sortable: true,
      alignment: 'left',
      tooltip: 'Status ketersediaan unit fisik di gudang',
      cell: (item) => (
        <StockAvailabilityBadge
          inStock={item?.inStock}
          isForecast={item?.isForecast}
          isSoldUnit={item?.isSoldUnit}
        />
      ),
    },
    {
      header: 'Kondisi Stok',
      accessorKey: 'status',
      sortable: true,
      alignment: 'left',
      tooltip: 'Kondisi fisik unit saat ini',
      cell: (item) => <StockConditionBadge status={item.status} />,
    },
    {
      header: 'Posisi Stok',
      accessorKey: 'stockStatus',
      sortable: true,
      alignment: 'left',
      tooltip: 'Posisi logistik atau status alur stok unit',
      cell: (item) => (
        <StockPositionBadge
          stockState={item?.stockStatus}
          conditionStatus={item?.status}
          isSoldUnit={item?.isSoldUnit}
        />
      ),
    },
  ];

  return (
    <BaseTable
      data={data}
      columns={columns}
      loading={isLoading}
    />
  );
}
