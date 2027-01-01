import { useMemo, useState } from 'react';
import { DateRange } from 'react-day-picker';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Eye, RotateCcw, RotateCw } from 'lucide-react';
import { toast } from 'sonner';

import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { PageHeader } from '@/components/ui/page-header';
import { DatePickerWithRange } from '@/components/ui/date-range-picker';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LoadingState } from '@/components/ui/loading-state';
import { EmptyState } from '@/components/common/EmptyState';
import { SkeletonBlock } from '@/components/common/SkeletonBlock';

import { FinanceOverview } from '@/components/features/dashboard/FinanceOverview';
import { FinanceChart } from '@/components/features/dashboard/FinanceChart';
import { CustomerOverviewCard, ProductOverviewCard } from '@/components/features/dashboard/CustomerProductOverview';
import { UnitTypeSalesTrendChart } from '@/components/features/dashboard/charts/UnitTypeSalesTrendChart';
import { UnitTransactionTrendChart } from '@/components/features/dashboard/charts/UnitTransactionTrendChart';
import { StockUnitStatsOverview } from '@/components/features/stock-unit/StockUnitStatsOverview';
import { TransactionTable } from '@/components/features/dashboard/TransactionTable';
import {
  VehicleDocumentOverviewCard,
  VehicleRegistrationOverview,
} from '@/components/features/dashboard/VehicleDocumentSection';

import { useDashboardData } from '@/hooks/useDashboardData';
import { useCompany } from '@/contexts/CompanyContext';
import { getParsedImageUrl } from '@/lib/utils/image';
import { dashboardService } from '@/lib/api/dashboard.service';
import { useAuthMe } from '@/features/auth/hooks/use-auth-me';
import { AuthService } from '@/features/auth/services/auth.service';

export default function DashboardPage() {
  const queryClient = useQueryClient();
  const [dateRangeState, setDateRangeState] = useState<DateRange | undefined>(undefined);
  const [activeDateRange, setActiveDateRange] = useState<{ start: string | null; end: string | null }>({
    start: null,
    end: null,
  });
  const [isFiltering, setIsFiltering] = useState(false);
  const [isRefreshingCache, setIsRefreshingCache] = useState(false);

  const { companyId, activeCompany, activeCompanyLogoUrl } = useCompany();
  const heroLogoSrc =
    getParsedImageUrl(activeCompany?.company_preference?.logo_path || activeCompanyLogoUrl) ||
    '/wajira-logo.png';
  const { data: profile } = useAuthMe();
  const { data, isLoading, isError, refetch } = useDashboardData(activeDateRange.start, activeDateRange.end);
  const { data: dashboardPermissions = [], isLoading: isLoadingPermissions } = useQuery<string[]>({
    queryKey: ['auth', 'dashboard-permissions'],
    queryFn: AuthService.getDashboardPermissions,
    staleTime: 5 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const permissionSet = new Set(dashboardPermissions);
  const hasPermission = (permission: string) => permissionSet.has(permission);
  const user = profile?.data;
  const displayName = user?.name || [user?.firstname, user?.lastname].filter(Boolean).join(' ') || 'Pengguna';

  const handleShowData = () => {
    setIsFiltering(true);
    const startDate = dateRangeState?.from ? format(dateRangeState.from, 'yyyy-MM-dd') : null;
    const endDate = dateRangeState?.to ? format(dateRangeState.to, 'yyyy-MM-dd') : null;
    setActiveDateRange({ start: startDate, end: endDate });
    setTimeout(() => setIsFiltering(false), 100);
  };

  const handleResetDateFilter = () => {
    setDateRangeState(undefined);
    setActiveDateRange({ start: null, end: null });
  };

  const handleRefreshCache = async () => {
    if (!companyId) return;
    setIsRefreshingCache(true);
    try {
      await dashboardService.refreshCache(companyId);
      toast.success('Data ringkasan dashboard berhasil diperbarui.');
      queryClient.invalidateQueries();
    } catch {
      toast.error('Gagal memperbarui cache dashboard. Silakan coba lagi.');
    } finally {
      setIsRefreshingCache(false);
    }
  };

  const isLoadingDisplay = isLoading || isFiltering;
  const visibleAccounts = useMemo(
    () =>
      (data?.accounts || []).filter(
        (account) =>
          account.currency !== 'SAR' &&
          account.code?.toLowerCase() !== 'bsi_sar' &&
          !account.name?.toLowerCase().includes('bsi') &&
          !account.name?.toLowerCase().includes('riyal'),
      ),
    [data?.accounts],
  );
  const hasActivePeriod = Boolean(activeDateRange.start || activeDateRange.end);
  const activePeriodLabel = hasActivePeriod
    ? `Periode: ${
        activeDateRange.start
          ? format(new Date(activeDateRange.start), 'd MMM yyyy', { locale: idLocale })
          : 'Awal'
      } – ${
        activeDateRange.end
          ? format(new Date(activeDateRange.end), 'd MMM yyyy', { locale: idLocale })
          : 'Sekarang'
      }`
    : 'Menampilkan ringkasan seluruh periode';

  return (
    <DashboardLayout>
      <div className="space-y-5 sm:space-y-6 animate-in fade-in duration-300">
        <PageHeader
          title="Statistik Dashboard"
          subtitle={
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <CalendarDays className="h-3.5 w-3.5" />
              {activePeriodLabel}
            </span>
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <DatePickerWithRange
                date={dateRangeState}
                onChange={setDateRangeState}
                placeholder="Pilih rentang tanggal"
                className="w-full sm:w-auto shrink-0"
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleShowData}
                disabled={isLoadingDisplay}
                className="rounded-md border-slate-200 bg-white text-slate-700 shadow-xs transition-colors duration-200 hover:bg-slate-50 cursor-pointer"
              >
                {isLoadingDisplay ? (
                  <LoadingState variant="inline" text={null} />
                ) : (
                  <Eye className="mr-1.5 h-4 w-4" />
                )}
                <span>Terapkan Tanggal</span>
              </Button>
              {hasActivePeriod ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetDateFilter}
                  disabled={isLoadingDisplay}
                  className="rounded-md border-slate-200 bg-white text-slate-700 shadow-xs transition-colors duration-200 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="mr-1.5 h-4 w-4" />
                  <span>Atur Ulang Filter</span>
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={handleRefreshCache}
                disabled={isRefreshingCache || isLoadingDisplay}
                className="rounded-md border-slate-200 bg-white text-slate-700 shadow-xs transition-colors duration-200 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCw className={`mr-1.5 h-4 w-4 ${isRefreshingCache ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Muat Ulang Cache</span>
                <span className="inline sm:hidden">Muat Ulang</span>
              </Button>
            </div>
          }
        />

        <Card className="hero-box py-4 px-5 sm:px-6 transition-shadow duration-200 hover:shadow-md">
          <div className="absolute -right-12 -top-16 h-40 w-40 rounded-full border-[24px] border-yellow-200/50" />
          <div className="absolute -bottom-4 right-20 h-10 w-10 rounded-full bg-yellow-300/40" />
          <div className="relative flex flex-row items-center gap-4 sm:gap-5">
            <div className="rounded-full bg-white p-2 shadow-xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={heroLogoSrc}
                alt={activeCompany?.name ? `Logo ${activeCompany.name}` : 'Logo Wajira'}
                className="h-14 w-14 object-contain"
                onError={(e) => {
                  e.currentTarget.src = '/wajira-logo.png';
                }}
              />
            </div>
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-white/90">
                Selamat datang kembali
              </p>
              <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                Halo, {displayName}
              </h2>
            </div>
          </div>
        </Card>

        {isError && !isLoadingDisplay ? (
          <EmptyState
            variant="error"
            title="Data dashboard belum dapat dimuat"
            description="Periksa koneksi internet Anda lalu muat ulang untuk menampilkan ringkasan operasional."
            actionLabel="Muat Ulang"
            onAction={() => void refetch()}
          />
        ) : null}

        {isLoadingPermissions ? (
          <SkeletonBlock variant="stats-grid" count={4} />
        ) : dashboardPermissions.length === 0 && !companyId ? (
          <EmptyState
            title="Belum ada ringkasan yang dapat ditampilkan"
            description="Akun Anda belum memiliki akses modul statistik dashboard pada perusahaan ini."
          />
        ) : null}

        {/* Permission: dashboard:cash-value */}
        {hasPermission('dashboard:cash-value') && (
          <FinanceOverview
            accounts={visibleAccounts}
            financeSeries={data?.financeSeries || []}
            isLoading={isLoadingDisplay}
            isError={isError}
          />
        )}

        {/* Permission: dashboard:cash-stat-value */}
        {hasPermission('dashboard:cash-stat-value') && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-3">
              <FinanceChart
                data={data?.financeSeries || []}
                accounts={visibleAccounts}
                isLoading={isLoadingDisplay}
                startDate={activeDateRange.start}
                endDate={activeDateRange.end}
              />
            </div>
          </div>
        )}

        {/* Permission: dashboard:product-overview */}
        {hasPermission('dashboard:product-overview') && (
          <div className="grid gap-6 lg:grid-cols-2">
            <CustomerOverviewCard data={data?.customers} isLoading={isLoadingDisplay} />
            <ProductOverviewCard data={data?.products} isLoading={isLoadingDisplay} />
          </div>
        )}

        {/* Statistik Stok Unit Kendaraan (ApexCharts) */}
        {companyId && <StockUnitStatsOverview companyId={companyId} hideOnError />}

        {/* Permission: dashboard:transaction-trend */}
        {hasPermission('dashboard:transaction-trend') && companyId && (
          <UnitTransactionTrendChart
            companyId={companyId}
            startDate={activeDateRange.start}
            endDate={activeDateRange.end}
          />
        )}

        {/* Permission: dashboard:transaction-purchase */}
        {hasPermission('dashboard:transaction-purchase') && (
          <TransactionTable data={data?.transactions || []} isLoading={isLoadingDisplay} />
        )}

        {/* Permission: dashboard:transaction-sales */}
        {hasPermission('dashboard:transaction-sales') && companyId && (
          <UnitTypeSalesTrendChart
            companyId={companyId}
            startDate={activeDateRange.start}
            endDate={activeDateRange.end}
          />
        )}

        {/* Permission: dashboard:document */}
        {hasPermission('dashboard:document') && companyId && (
          <VehicleDocumentOverviewCard
            companyId={companyId}
            startDate={activeDateRange.start}
            endDate={activeDateRange.end}
          />
        )}

        {/* Permission: dashboard:other-stat */}
        {hasPermission('dashboard:other-stat') && companyId && (
          <VehicleRegistrationOverview
            companyId={companyId}
            startDate={activeDateRange.start}
            endDate={activeDateRange.end}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
