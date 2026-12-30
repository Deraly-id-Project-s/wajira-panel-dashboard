import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { SearchPagination } from '@/components/ui/search-pagination';
import { useCompany } from '@/contexts/CompanyContext';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useQueryParamsTable } from '@/hooks/useQueryParamsTable';
import { useMaintenance } from '@/hooks/warehouse/useMaintenance';
import { MaintenanceTable } from '@/components/features/warehouse/maintenance/MaintenanceTable';
import { MaintenanceDetailModal } from '@/components/features/warehouse/maintenance/MaintenanceDetailModal';
import type { MaintenanceItem } from '@/@types/maintenance.types';
import { usePermissionGuard } from '@/hooks/usePermissionGuard';

export default function MaintenanceListPage() {
  const { hasPermission } = usePermissionGuard();
  const canCreate = hasPermission('warehouse:create');
  const canEdit = hasPermission('warehouse:edit');
  const canDelete = hasPermission('warehouse:delete');

  const { isLoading: isCompanyLoading } = useCompany();

  // PT Wajira Transindo company ID is 4
  const activeCompanyId = 4;

  const { page, perPage, search, setPage, setPerPage, updateQuery } = useQueryParamsTable({ defaultPerPage: 25 });
  const [searchInput, setSearchInput] = useState(search);
  const debouncedSearch = useDebouncedValue(searchInput, 400);

  // Sync search input when search query param changes
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Update URL params when debounced search input changes
  useEffect(() => {
    if (!isCompanyLoading && debouncedSearch !== search) {
      updateQuery({ search: debouncedSearch, page: 1 });
    }
  }, [debouncedSearch, isCompanyLoading, search, updateQuery]);

  const maintenanceQuery = useMaintenance(
    {
      company_id: activeCompanyId,
      search: search || undefined,
      page,
      per_page: perPage,
    },
    {
      enabled: !isCompanyLoading,
    }
  );

  // Modal State
  const [selectedItem, setSelectedItem] = useState<MaintenanceItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const transactions = maintenanceQuery.data?.data ?? [];
  const meta = maintenanceQuery.data?.meta;
  const totalData = meta?.total ?? 0;
  const totalPages = meta?.lastPage ?? 1;
  const startData = totalData === 0 ? 0 : (page - 1) * perPage + 1;
  const endData = Math.min(page * perPage, totalData);
  const handleViewDetail = (item: MaintenanceItem) => {
    setSelectedItem(item);
    setDetailOpen(true);
  };

  return (
    <DashboardLayout>
      <Head>
        <title>Maintenance - Wajira Dashboard</title>
      </Head>

      <div className="space-y-6">
        <PageHeader
          title="Data Maintenance"
          subtitle="Kelola dan lacak semua armada yang membutuhkan maintenance"
        />

        <SearchPagination
          searchValue={searchInput}
          onSearchChange={setSearchInput}
          searchPlaceholder="Search here"
          page={page}
          perPage={perPage}
          total={totalData}
          lastPage={totalPages}
          onPageChange={setPage}
          onPerPageChange={(value) => {
            setPerPage(value);
            setPage(1);
          }}
        >
          {/* Table Card */}
          <div className="rounded-md border border-gray-200 bg-white overflow-hidden shadow-none">
            <div className="overflow-x-auto">
              <MaintenanceTable
                data={transactions}
                isLoading={maintenanceQuery.isLoading}
                onViewDetail={handleViewDetail}
                startIndex={startData}
              />
            </div>
          </div>
        </SearchPagination>
      </div>

      {/* Detail Modal */}
      <MaintenanceDetailModal
        open={detailOpen}
        onOpenChange={setDetailOpen}
        data={selectedItem}
      />
    </DashboardLayout>
  );
}
