import React, { useMemo } from 'react';
import { useRouter } from 'next/router';
import { Download, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { FinanceAsset } from '@/@types/finance-asset.types';
import BaseTable, { ColumnDef } from '@/components/ui/base-table';
import { SearchPagination } from '@/components/ui/search-pagination';
import { CopyBox } from '@/components/ui/copy-box';
import { ReferenceLink } from '@/components/ui/reference-link';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { Badge } from '@/components/ui/badge';

interface FinanceAssetTableProps {
    assets: FinanceAsset[];
    search?: string;
    onSearchChange?: (value: string) => void;
    page?: number;
    perPage?: number;
    totalData?: number;
    onPageChange?: (page: number) => void;
    onPerPageChange?: (perPage: number) => void;
    onExport?: () => void;
    isExporting?: boolean;
    onEdit: (asset: FinanceAsset) => void;
    onDelete: (asset: FinanceAsset) => void;
    isLoading?: boolean;
}

export function FinanceAssetTable({
    assets,
    search,
    onSearchChange,
    page = 1,
    perPage = 25,
    totalData = 0,
    onPageChange,
    onPerPageChange,
    onExport,
    isExporting = false,
    onEdit,
    onDelete,
    isLoading = false,
}: FinanceAssetTableProps) {
    const router = useRouter();
    const { slug } = router.query;
    const totalPages = Math.max(1, Math.ceil(totalData / perPage));
    const hasPagination = typeof onPageChange === 'function';

    const columns = useMemo<ColumnDef<FinanceAsset>[]>(
        () => [
            {
                header: 'NAMA ASSET',
                accessorKey: 'name',
                alignment: 'left',
                cell: (item) => {
                    const assetName = item.asset?.name || item.name || '-';
                    const assetCode = item.asset?.code;
                    const searchTarget = assetName !== '-' ? assetName : assetCode || '';

                    return (
                        <div className="flex flex-col">
                            {slug && searchTarget ? (
                                <ReferenceLink
                                    href={`/dashboard/${slug}/master/asset?search=${encodeURIComponent(searchTarget)}`}
                                >
                                    {assetName}
                                </ReferenceLink>
                            ) : (
                                <span className="text-slate-900">{assetName}</span>
                            )}
                            {assetCode && <span className="text-xs text-slate-400">{assetCode}</span>}
                        </div>
                    );
                },
            },
            {
                header: 'NO SN',
                accessorKey: 'serial_number',
                alignment: 'left',
                className: 'uppercase',
                cell: (item) =>
                    item.serial_number ? (
                        <CopyBox text={item.serial_number} />
                    ) : (
                        <Badge variant="outline" className="bg-slate-100 text-slate-500 border-slate-200">
                            -
                        </Badge>
                    ),
            },
            {
                header: 'BULAN PEROLEHAN',
                accessorKey: 'purchase_date',
                alignment: 'left',
                cell: (item) => {
                    if (!item.purchase_date) return '-';
                    const dateObj = new Date(item.purchase_date);
                    if (isNaN(dateObj.getTime())) return item.purchase_date;
                    return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(dateObj);
                },
            },
            {
                header: 'HARGA PEROLEHAN',
                accessorKey: 'price',
                alignment: 'left',
                className: 'font-medium text-slate-900',
                cell: (item) => currenciesFormat('idr', item.price || 0),
            },
            {
                header: 'UMUR EKONOMIS (TH)',
                accessorKey: 'economic_age',
                alignment: 'left',
                cell: (item) =>
                    item.economic_age !== undefined && item.economic_age !== null
                        ? `${item.economic_age} Tahun`
                        : '-',
            },
            {
                header: 'UMUR (BLN)',
                accessorKey: 'age',
                alignment: 'left',
                cell: (item) => {
                    const age = item.age ?? (item.economic_age ? item.economic_age * 12 : undefined);
                    return age !== undefined && age !== null ? `${age} Bulan` : '-';
                },
            },
            {
                header: 'PENYUSUTAN PERBULAN',
                accessorKey: 'monthly_depreciation',
                alignment: 'left',
                className: 'font-medium text-slate-900',
                cell: (item) =>
                    currenciesFormat(
                        'idr',
                        item.monthly_depreciation ?? item.depreciation_per_month ?? item.depreciation ?? 0
                    ),
            },
            {
                header: 'BULAN TERPAKAI',
                accessorKey: 'months_used',
                alignment: 'left',
                cell: (item) =>
                    item.months_used !== undefined && item.months_used !== null
                        ? `${item.months_used} Bulan`
                        : '-',
            },
            {
                header: 'AKM PENYUSUTAN',
                accessorKey: 'accumulated_depreciation',
                alignment: 'left',
                className: 'font-medium text-slate-900',
                cell: (item) => currenciesFormat('idr', item.accumulated_depreciation ?? 0),
            },
            {
                header: 'NILAI BUKU',
                accessorKey: 'book_value',
                alignment: 'left',
                className: 'font-medium text-slate-900',
                cell: (item) => currenciesFormat('idr', item.book_value ?? item.final_value ?? 0),
            },
            {
                header: 'STATUS',
                accessorKey: 'status',
                alignment: 'left',
                cell: (item) => {
                    const status = item.status || 'AKTIF';
                    const isAktif = status.toUpperCase() === 'AKTIF';
                    return (
                        <Badge
                            variant="outline"
                            className={
                                isAktif
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-50 text-slate-700 border-slate-200'
                            }
                        >
                            {status}
                        </Badge>
                    );
                },
            },
            {
                header: 'Aksi',
                alignment: 'left',
                sticky: 'right',
                className: 'w-[80px]',
                cell: (item) => (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full text-gray-400">
                                <MoreVertical className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-[100px] rounded-md p-2">
                            <DropdownMenuItem className="cursor-pointer rounded-md px-3 py-2.5" onClick={() => onEdit(item)}>
                                Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-600 cursor-pointer rounded-md px-3 py-2.5" onClick={() => onDelete(item)}>
                                Hapus
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                ),
            },
        ],
        [slug, onEdit, onDelete]
    );

    const headerActions = useMemo(
        () => (
            <div className="flex flex-wrap items-center gap-2">
                <Button onClick={onExport} disabled={isExporting} variant="outline" className="w-full sm:w-auto">
                    <Download className="h-4 w-4 mr-2" />
                    {isExporting ? 'Exporting...' : 'Export'}
                </Button>
            </div>
        ),
        [onExport, isExporting]
    );

    if (hasPagination && onPageChange && onPerPageChange) {
        return (
            <SearchPagination
                searchValue={search ?? ''}
                onSearchChange={onSearchChange}
                page={page}
                perPage={perPage}
                total={totalData}
                lastPage={totalPages}
                onPageChange={onPageChange}
                onPerPageChange={onPerPageChange}
                actions={onExport ? headerActions : undefined}
            >
                <BaseTable
                    data={assets}
                    columns={columns}
                    loading={isLoading}
                />
            </SearchPagination>
        );
    }

    return (
        <BaseTable
            data={assets}
            columns={columns}
            loading={isLoading}
            search={search}
            onSearchChange={onSearchChange}
            headerActions={onExport ? headerActions : undefined}
        />
    );
}
