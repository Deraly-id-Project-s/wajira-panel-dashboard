import { useEffect, useState } from 'react';
import Head from 'next/head';
import type { UJDriverItem } from '@/@types/uj-driver.types';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { SearchPagination } from '@/components/ui/search-pagination';
import UJDriverTable from '@/components/features/finance/uj-driver/UJDriverTable';
import UJDriverPaymentModal from '@/components/features/finance/uj-driver/UJDriverPaymentModal';
import { useCompany } from '@/contexts/CompanyContext';
import { useUJDriverList } from '@/hooks/finance/useUJDriver';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';

export default function UJDriverPage() {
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
  const [selectedItem, setSelectedItem] = useState<UJDriverItem | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearchValue(searchInput.trim());
      setPage(1);
    }, 400);

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const { data, isLoading, isError, error, refetch } = useUJDriverList({
    page,
    per_page: perPage,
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

  const handlePay = (item: UJDriverItem) => {
    setSelectedItem(item);
    setIsPaymentModalOpen(true);
  };

  return (
    <DashboardLayout>
      <Head>
        <title>Linimasa Driver - PT Wajira Transindo</title>
      </Head>

      <div className="space-y-6">
        <PageHeader
          title="Linimasa Driver"
          subtitle="Kelola uang jalan driver dan lain-lain"
        />

        <SearchPagination
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Search here"
          page={data?.current_page ?? page}
          perPage={data?.per_page ?? perPage}
          total={data?.total ?? (data?.data?.length ?? 0)}
          lastPage={data?.last_page ?? 1}
          onPageChange={handlePageChange}
          onPerPageChange={(value) => {
            setPerPage(value);
            setPage(1);
          }}
        >
          <UJDriverTable
            data={data?.data ?? []}
            meta={data ?? null}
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

        <UJDriverPaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => setIsPaymentModalOpen(false)}
          item={selectedItem}
          companyId={companyNumber}
        />
      </div>
    </DashboardLayout>
  );
}
