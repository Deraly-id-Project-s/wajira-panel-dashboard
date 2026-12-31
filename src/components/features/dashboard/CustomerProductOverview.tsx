import { useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import type { ApexOptions } from 'apexcharts';
import { ArrowUpDown, Package, Users } from 'lucide-react';
import type { CustomerOverview, ProductOverview } from '@/@types/dashboard';
import { EmptyState } from '@/components/common/EmptyState';
import { SectionCard } from '@/components/common/SectionCard';
import { SkeletonBlock } from '@/components/common/SkeletonBlock';
import { ApexChart } from '@/components/ui/apex-chart';
import { Badge } from '@/components/ui/badge';
import { currenciesFormat } from '@/components/ui/currenciesFormat';
import { ReferenceLink } from '@/components/ui/reference-link';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

interface CustomerOverviewCardProps {
  data?: CustomerOverview;
  isLoading?: boolean;
}

interface ProductOverviewCardProps {
  data?: ProductOverview;
  isLoading?: boolean;
}

const DONUT_COLORS = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#6366F1',
];

const escapeHtml = (value: unknown) =>
  String(value).replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[char];
  });

function CompactMetricTile({
  label,
  value,
  secondaryValue,
}: {
  label: string;
  value: React.ReactNode;
  secondaryValue?: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3 text-center transition-colors duration-200 hover:bg-white">
      <p className="text-[11px] font-medium text-slate-500 sm:text-xs">{label}</p>
      <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums sm:text-base">{value}</p>
      {secondaryValue ? (
        <p className="mt-0.5 text-xs font-semibold text-slate-600 tabular-nums">{secondaryValue}</p>
      ) : null}
    </div>
  );
}

export function CustomerOverviewCard({ data, isLoading }: CustomerOverviewCardProps) {
  const router = useRouter();
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | null>(null);

  const sortedCustomers = useMemo(() => {
    if (!data?.topCustomers) return [];
    return [...data.topCustomers].sort((a, b) => {
      if (sortOrder === 'asc') return a.revenue - b.revenue;
      if (sortOrder === 'desc') return b.revenue - a.revenue;
      return 0;
    });
  }, [data?.topCustomers, sortOrder]);

  if (isLoading) return <SkeletonBlock variant="section" count={3} />;
  if (!data) {
    return (
      <EmptyState
        icon={Users}
        title="Ringkasan pelanggan belum tersedia"
        description="Belum ada data pelanggan yang tercatat pada periode ini."
      />
    );
  }

  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';

  const toggleSort = () => {
    if (sortOrder === null) setSortOrder('desc');
    else if (sortOrder === 'desc') setSortOrder('asc');
    else setSortOrder(null);
  };

  return (
    <SectionCard
      title="Overview Pelanggan"
      description="Ringkasan jumlah pelanggan, pendapatan, dan kontribusi teratas"
      action={
        <Badge
          variant="outline"
          className="rounded-full border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
        >
          <Users className="mr-1 h-3 w-3 text-[var(--company-primary,#ed333b)]" />
          {data.totalCustomers.toLocaleString('id-ID')} pelanggan
        </Badge>
      }
      className="h-full p-4 sm:p-5"
      contentClassName="space-y-4"
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <CompactMetricTile
          label="Jumlah Pelanggan"
          value={data.totalCustomers.toLocaleString('id-ID')}
        />
        <CompactMetricTile
          label="Total Pendapatan"
          value={currenciesFormat('idr', data.totalRevenue.idr)}
          secondaryValue={
            data.totalRevenue.usd > 0 ? currenciesFormat('usd', data.totalRevenue.usd) : undefined
          }
        />
        <CompactMetricTile
          label="Rata-Rata Pendapatan"
          value={currenciesFormat('idr', data.averageRevenue)}
        />
      </div>

      {sortedCustomers.length > 0 ? (
        <div className="overflow-x-auto rounded-md border border-slate-100">
          <Table>
            <TableHeader className="bg-slate-50/80">
              <TableRow className="border-slate-100 hover:bg-transparent">
                <TableHead className="h-9 text-xs font-semibold text-slate-600">Nama Pelanggan</TableHead>
                <TableHead className="h-9 text-right text-xs font-semibold text-slate-600">
                  <button
                    type="button"
                    onClick={toggleSort}
                    className="inline-flex items-center justify-end gap-1.5 rounded px-1 py-0.5 transition-colors hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--company-primary,#94a3b8)]/40 cursor-pointer"
                  >
                    <span>Pemasukan</span>
                    <ArrowUpDown
                      className={cn(
                        'h-3 w-3 transition-colors',
                        sortOrder !== null
                          ? 'text-[var(--company-primary,#0f172a)]'
                          : 'text-slate-400',
                      )}
                    />
                  </button>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedCustomers.map((customer, idx) => (
                <TableRow
                  key={`${customer.name}-${idx}`}
                  className="border-slate-100 transition-colors hover:bg-slate-50/70"
                >
                  <TableCell className="py-2.5 text-xs font-medium text-slate-800 sm:text-[13px]">
                    <ReferenceLink
                      href={`/dashboard/${slug}/customers?search=${encodeURIComponent(customer.name)}`}
                    >
                      {customer.name}
                    </ReferenceLink>
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-xs font-semibold text-slate-700 tabular-nums sm:text-[13px]">
                    {currenciesFormat('idr', customer.revenue)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          icon={Users}
          title="Belum ada pemasukan pelanggan"
          description="Data transaksi pelanggan pada periode ini masih kosong."
          className="py-6"
        />
      )}
    </SectionCard>
  );
}

export function ProductOverviewCard({ data, isLoading }: ProductOverviewCardProps) {
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | null>(null);

  const sortedProducts = useMemo(() => {
    if (!data?.topProducts) return [];
    return [...data.topProducts].sort((a, b) => {
      if (sortOrder === 'asc') return a.quantity - b.quantity;
      if (sortOrder === 'desc') return b.quantity - a.quantity;
      return 0;
    });
  }, [data?.topProducts, sortOrder]);

  const donutData = useMemo(() => {
    if (!data?.topProducts || data.topProducts.length === 0) {
      return [];
    }
    return data.topProducts
      .map((p) => ({
        name: p.name,
        value: p.quantity,
        actual: p.actual,
        forecast: p.forecast,
      }))
      .filter((item) => item.value > 0);
  }, [data?.topProducts]);

  const donutOptions = useMemo<ApexOptions>(
    () => ({
      labels: donutData.map((item) => item.name),
      colors: DONUT_COLORS,
      dataLabels: { enabled: false },
      stroke: { width: 2, colors: ['#ffffff'] },
      legend: { show: false },
      plotOptions: { pie: { donut: { size: '72%' } } },
      tooltip: {
        custom: ({ seriesIndex }) => {
          const item = donutData[seriesIndex];
          if (!item) return '';
          const details =
            item.actual !== undefined
              ? `<div style="font-size:11px;color:#cbd5e1;">Actual: <b>${escapeHtml(item.actual)}</b> | Forecast: <b>${escapeHtml(item.forecast ?? '-')}</b></div>`
              : '';
          return `<div style="border-radius:6px;background:#0f172a;padding:8px 12px;color:#fff;font-size:12px;box-shadow:0 10px 15px -3px rgba(0,0,0,.3);">
            <p style="margin:0 0 4px;font-weight:600;color:#e2e8f0;">${escapeHtml(item.name)}</p>
            <div style="color:#94a3b8;">Total Terjual: <span style="font-weight:700;color:#34d399;">${escapeHtml(item.value.toLocaleString('id-ID'))} unit</span></div>
            ${details}
          </div>`;
        },
      },
    }),
    [donutData],
  );

  if (isLoading) return <SkeletonBlock variant="section" count={2} />;
  if (!data) {
    return (
      <EmptyState
        icon={Package}
        title="Ringkasan produk belum tersedia"
        description="Belum ada data penjualan produk yang tercatat pada periode ini."
      />
    );
  }

  const toggleSort = () => {
    if (sortOrder === null) setSortOrder('desc');
    else if (sortOrder === 'desc') setSortOrder('asc');
    else setSortOrder(null);
  };

  return (
    <SectionCard
      title="Overview Produk"
      description="Distribusi penjualan berdasarkan tipe unit dan merk"
      action={
        <Badge
          variant="outline"
          className="rounded-full border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
        >
          <Package className="mr-1 h-3 w-3 text-[var(--company-primary,#ed333b)]" />
          {data.totalSold.toLocaleString('id-ID')} terjual
        </Badge>
      }
      className="h-full p-4 sm:p-5"
      contentClassName="space-y-4"
    >
      <div className="grid grid-cols-2 gap-2.5">
        <CompactMetricTile
          label="Jumlah Jenis Produk"
          value={data.totalProducts.toLocaleString('id-ID')}
        />
        <CompactMetricTile
          label="Total Produk Terjual"
          value={data.totalSold.toLocaleString('id-ID')}
        />
      </div>

      <div className="flex flex-col items-center justify-center rounded-md border border-slate-100 bg-slate-50/40 p-3">
        {donutData.length > 0 ? (
          <>
            <div className="relative h-[165px] w-full max-w-[220px]">
              <ApexChart
                type="donut"
                series={donutData.map((item) => item.value)}
                options={donutOptions}
                height={165}
              />
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-bold text-slate-900 tabular-nums">
                  {data.totalSold.toLocaleString('id-ID')}
                </span>
                <span className="text-[11px] font-medium text-slate-500">Terjual</span>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              {donutData.map((item, idx) => (
                <div
                  key={item.name}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] text-slate-600"
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                  />
                  <span className="font-medium text-slate-700">{item.name}:</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {item.value.toLocaleString('id-ID')}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-4 text-slate-400">
            <Package className="mb-1 h-8 w-8 opacity-50" />
            <p className="text-xs">Belum ada data penjualan produk</p>
          </div>
        )}
      </div>

      {sortedProducts.length > 0 ? (
        <div className="overflow-x-auto rounded-md border border-slate-100">
          <Table>
            <TableHeader className="bg-slate-50/80">
              <TableRow className="border-slate-100 hover:bg-transparent">
                <TableHead className="h-9 text-xs font-semibold text-slate-600">Nama Produk</TableHead>
                <TableHead className="h-9 text-xs font-semibold text-slate-600">Merk</TableHead>
                <TableHead className="h-9 text-right text-xs font-semibold text-slate-600">
                  <button
                    type="button"
                    onClick={toggleSort}
                    className="inline-flex items-center justify-end gap-1.5 rounded px-1 py-0.5 transition-colors hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--company-primary,#94a3b8)]/40 cursor-pointer"
                  >
                    <span>Jumlah</span>
                    <ArrowUpDown
                      className={cn(
                        'h-3 w-3 transition-colors',
                        sortOrder !== null
                          ? 'text-[var(--company-primary,#0f172a)]'
                          : 'text-slate-400',
                      )}
                    />
                  </button>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedProducts.map((product, idx) => (
                <TableRow
                  key={`${product.name}-${idx}`}
                  className="border-slate-100 transition-colors hover:bg-slate-50/70"
                >
                  <TableCell className="py-2.5 text-xs font-medium text-slate-800 sm:text-[13px]">
                    {product.name}
                  </TableCell>
                  <TableCell className="py-2.5 text-xs text-slate-600 sm:text-[13px]">
                    {product.brandName || '-'}
                  </TableCell>
                  <TableCell className="py-2.5 text-right text-xs font-semibold text-slate-700 tabular-nums sm:text-[13px]">
                    {product.quantity.toLocaleString('id-ID')}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          icon={Package}
          title="Belum ada produk terjual"
          description="Daftar penjualan produk pada periode ini masih kosong."
          className="py-6"
        />
      )}
    </SectionCard>
  );
}
