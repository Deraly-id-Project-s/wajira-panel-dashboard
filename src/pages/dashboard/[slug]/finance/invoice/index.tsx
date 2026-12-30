import { useEffect, useState } from 'react';
import Head from 'next/head';
import type { DoInvoice } from '@/@types/do-invoice.types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { SearchPagination } from '@/components/ui/search-pagination';
import FinanceInvoiceTable from '@/components/features/finance/invoice/FinanceInvoiceTable';
import FinanceInvoicePaymentModal from '@/components/features/finance/invoice/FinanceInvoicePaymentModal';
import { useCompany } from '@/contexts/CompanyContext';
import { useDoInvoices } from '@/hooks/useDoInvoice';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';

export default function FinanceInvoicePage() {
  const { companyId } = useCompany();
  const companyNumber = Number(companyId || 0);
  const { hasPermission } = usePermissionGuard();
  const canCreate = hasPermission('finance:create');
  const canEdit = hasPermission('finance:edit');
  const canDelete = hasPermission('finance:delete');

  const [searchInput, setSearchInput] = useState('');
  const [searchValue, setSearchValue] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [orderBy, setOrderBy] = useState('created_at');
  const [orderSort, setOrderSort] = useState<'asc' | 'desc'>('desc');
  
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<DoInvoice | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearchValue(searchInput.trim());
      setPage(1);
    }, 400);

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch } = useDoInvoices({
    page,
    perPage: perPage,
    search: searchValue,
    order_by: orderBy,
    order_sort: orderSort,
  });

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  const handlePerPageChange = (value: string) => {
    setPerPage(Number(value));
  };

  const handleSortChange = (key: string) => {
    if (orderBy === key) {
      setOrderSort(orderSort === 'asc' ? 'desc' : 'asc');
    } else {
      setOrderBy(key);
      setOrderSort('desc');
    }
    setPage(1);
  };

  const handlePay = (item: DoInvoice) => {
    setSelectedItem(item);
    setIsPaymentModalOpen(true);
  };

  return (
    <DashboardLayout>
      <Head>
        <title>Invoice Terbuat - PT Wajira Transindo</title>
      </Head>

      <div className="space-y-6">
        <PageHeader
          title="Invoice Terbuat"
          subtitle="Kelola invoice ekspedisi dengan mudah"
        />

        <SearchPagination
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Search here"
          page={data?.meta?.currentPage ?? page}
          perPage={data?.meta?.perPage ?? perPage}
          total={data?.meta?.total ?? (data?.data?.length ?? 0)}
          lastPage={data?.meta?.lastPage ?? 1}
          onPageChange={handlePageChange}
          onPerPageChange={(value) => {
            setPerPage(value);
            setPage(1);
          }}
          actions={
            <Button type="button" variant="outline" className="w-full sm:w-auto">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" x2="12" y1="3" y2="15"></line></svg>
              Export
            </Button>
          }
        >
          <FinanceInvoiceTable
            data={data?.data ?? []}
            meta={data?.meta ?? null}
            isLoading={isLoading}
            isError={isError}
            errorMessage={error ? 'Terjadi kesalahan saat memuat data.' : undefined}
            onRetry={() => refetch()}
            onPay={handlePay}
            onPageChange={handlePageChange}
            onSortChange={handleSortChange}
            currentSortBy={orderBy}
            currentSortDirection={orderSort}
          />
        </SearchPagination>

        <FinanceInvoicePaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          item={selectedItem}
          companyId={companyNumber}
        />
      </div>
    </DashboardLayout>
  );
}
