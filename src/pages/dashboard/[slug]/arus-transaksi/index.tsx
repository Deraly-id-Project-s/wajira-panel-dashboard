'use client';

import { useState } from 'react';
import { useRouter } from 'next/router';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { SearchPagination } from '@/components/ui/search-pagination';
import { useExportTransactions, useTransactions } from '@/hooks/useTransaction';
import { useCompany } from '@/contexts/CompanyContext';
import { TransactionTable } from '@/components/features/transaction/TransactionTable';
import { DeleteTransactionDialog } from '@/components/features/transaction/DeleteTransactionDialog';
import { Plus, Search, Upload } from 'lucide-react';
import { Transaction } from '@/@types/transaction.types';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';
import { LoadingState } from '@/components/ui/loading-state';
import { toast } from 'sonner';

// This page implements the List view
export default function TransactionListPage() {
    const router = useRouter();
    const { slug } = router.query;
    const { companyId } = useCompany();
    const safeCompanyId = companyId || '1'; // Fallback to "1" for PT Wajira Morindo
    const basePath = slug ? `/dashboard/${slug}/arus-transaksi` : '/arus-transaksi';

    // Local State
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(25);
    const [localSearch, setLocalSearch] = useState('');

    const { hasPermission } = usePermissionGuard();
    const canCreate = hasPermission('transaction:create');
    const canEdit = hasPermission('transaction:edit');
    const canDelete = hasPermission('transaction:delete');

    // Query Hooks
    const { data, isLoading: isListLoading } = useTransactions(safeCompanyId, page, limit, localSearch);
    const exportMutation = useExportTransactions();

    // Dialog State
    const [openDelete, setOpenDelete] = useState(false);
    const [selectedTrx, setSelectedTrx] = useState<Transaction | null>(null);

    // Handlers
    const handleEdit = (trx: Transaction) => {
        if (trx.is_lock || trx.isLock) {
            toast.warning('Data transaksi terkunci dan tidak dapat diedit');
            return;
        }
        router.push(`${basePath}/${trx.id}/edit`);
    };

    const handleDelete = (trx: Transaction) => {
        if (trx.is_lock || trx.isLock) {
            toast.warning('Data transaksi terkunci dan tidak dapat dihapus');
            return;
        }
        setSelectedTrx(trx);
        setOpenDelete(true);
    };

    const handleExport = async () => {
        if (!data?.total) {
            toast.error('Tidak ada data untuk diexport');
            return;
        }

        try {
            await exportMutation.mutateAsync({
                companyId: safeCompanyId,
                search: localSearch.trim() || undefined,
            });
            toast.success('Data arus transaksi berhasil diexport');
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Gagal mengekspor data arus transaksi');
        }
    };

    return (
        <DashboardLayout>
            <div className="space-y-6">
                {/* HEADLINE */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-semibold text-slate-950">Arus Transaksi Operasional</h1>
                        <p className="text-sm text-muted-foreground">Kelola arus transaksi operasional perusahaan</p>
                    </div>
                </div>

                {/* SUMMARY CARDS */}
                {/* {/* <TransactionSummaryCards totalBcaUsd={summary?.totalBcaUsd || 0} totalBcaIdr={summary?.totalBcaIdr || 0} totalCashIdr={summary?.totalCashIdr || 0} isLoading={isSummaryLoading} /> */}

                <SearchPagination
                    searchValue={localSearch}
                    onSearchChange={(val) => {
                        setLocalSearch(val);
                        setPage(1);
                    }}
                    searchPlaceholder="Search here..."
                    page={page}
                    perPage={limit}
                    total={data?.total ?? 0}
                    lastPage={Math.max(1, Math.ceil((data?.total ?? 0) / limit))}
                    onPageChange={setPage}
                    onPerPageChange={(v) => {
                        setLimit(v);
                        setPage(1);
                    }}
                    actions={
                        <>
                            <Button
                                type="button"
                                onClick={handleExport}
                                variant="outline"
                                className="w-full sm:w-auto"
                                disabled={isListLoading || exportMutation.isPending}
                            >
                                <Upload className="mr-2 h-4 w-4" />
                                {exportMutation.isPending ? 'Exporting...' : 'Export'}
                            </Button>

                            {canCreate && (
                                <Button onClick={() => router.push(`${basePath}/create`)} className="btn-primary-orange!">
                                    <Plus className="mr-2 h-4 w-4" />
                                    Tambah Data
                                </Button>
                            )}
                        </>
                    }
                >
                    {isListLoading ? (
                        <LoadingState variant="page" />
                    ) : (
                        <TransactionTable data={data?.data || []} onEdit={handleEdit} onDelete={handleDelete} canEdit={canEdit} canDelete={canDelete} />
                    )}
                </SearchPagination>

                {/* DELETE DIALOG */}
                <DeleteTransactionDialog open={openDelete} onOpenChange={setOpenDelete} transaction={selectedTrx} companyId={safeCompanyId} />
            </div>
        </DashboardLayout>
    );
}
