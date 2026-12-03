'use client';

import { useMemo } from 'react';
import {
  Boxes,
  Building2,
  CheckCircle2,
  Clock,
  ShoppingBag,
  Sparkles,
  Users,
} from 'lucide-react';
import { useStockSparepartStats } from '@/hooks/useStockSparepart';
import type { StockSparepartFilterParams } from '@/@types/stock-sparepart.types';
import {
  formatWarehouseStatsLabel,
  STATUS_LABEL_MAP,
  STOCK_STATE_LABEL_MAP,
  WAREHOUSE_CHART_PALETTE,
  WarehouseStatsBoard,
  type WarehouseDonutChartConfig,
  type WarehouseEntityBreakdownConfig,
  type WarehouseSummaryItem,
} from '@/components/features/warehouse/WarehouseStatsBoard';

interface StockSparepartStatsOverviewProps {
  companyId: number | string | null | undefined;
  filters?: StockSparepartFilterParams;
  title?: string;
  description?: string;
  defaultExpanded?: boolean;
  hideOnError?: boolean;
}

export function StockSparepartStatsOverview({
  companyId,
  filters = {},
  title = 'Statistik Stok Sparepart',
  description = 'Ringkasan ketersediaan, status kondisi, alur stok, serta supplier & customer sparepart',
  defaultExpanded = true,
  hideOnError = false,
}: StockSparepartStatsOverviewProps) {
  const { data, isLoading, isError } = useStockSparepartStats(companyId ?? null, filters);

  const summaryItems = useMemo<WarehouseSummaryItem[]>(() => {
    const s = data?.summary;
    const totalVal = s?.total_units ?? s?.total_spareparts ?? s?.total_items ?? s?.total_qty ?? 0;
    return [
      { label: 'Total Sparepart', value: totalVal, icon: Boxes, tone: 'bg-blue-50 text-blue-700 border-blue-200/70' },
      { label: 'Tersedia (Available)', value: s?.total_available ?? 0, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700 border-emerald-200/70' },
      { label: 'Direservasi', value: s?.total_reserved ?? 0, icon: Clock, tone: 'bg-indigo-50 text-indigo-700 border-indigo-200/70' },
      { label: 'Forecast', value: s?.total_forecast ?? 0, icon: Sparkles, tone: 'bg-amber-50 text-amber-700 border-amber-200/70' },
      { label: 'Terjual (Sold)', value: s?.total_sold ?? 0, icon: ShoppingBag, tone: 'bg-rose-50 text-rose-700 border-rose-200/70' },
    ];
  }, [data?.summary]);

  const donutCharts = useMemo<WarehouseDonutChartConfig[]>(
    () => [
      {
        key: 'status',
        title: 'Berdasarkan Status Kondisi',
        subtitle: 'Distribusi kondisi fisik sparepart',
        group: data?.by_status,
        resolveLabel: (raw) => STATUS_LABEL_MAP[raw]?.label ?? formatWarehouseStatsLabel(raw),
        resolveColor: (raw, idx) =>
          STATUS_LABEL_MAP[raw]?.color ?? WAREHOUSE_CHART_PALETTE[idx % WAREHOUSE_CHART_PALETTE.length],
      },
      {
        key: 'stock_state',
        title: 'Berdasarkan State Stok',
        subtitle: 'Posisi alur penerimaan & persiapan sparepart',
        group: data?.by_stock_state,
        resolveLabel: (raw) => STOCK_STATE_LABEL_MAP[raw]?.label ?? formatWarehouseStatsLabel(raw),
        resolveColor: (raw, idx) =>
          STOCK_STATE_LABEL_MAP[raw]?.color ?? WAREHOUSE_CHART_PALETTE[idx % WAREHOUSE_CHART_PALETTE.length],
      },
    ],
    [data?.by_status, data?.by_stock_state],
  );

  const entityBreakdowns = useMemo<WarehouseEntityBreakdownConfig[]>(
    () => [
      {
        key: 'supplier',
        title: 'Distribusi per Supplier',
        icon: Building2,
        items: (data?.by_supplier ?? []).map((item) => ({
          id: item.supplier_id,
          name: item.supplier_name,
          code: item.supplier_code,
          total: item.total_units,
        })),
        emptyText: 'Belum ada data supplier',
        accentClass: 'bg-blue-600',
      },
      {
        key: 'customer',
        title: 'Distribusi per Customer',
        icon: Users,
        items: (data?.by_customer ?? []).map((item) => ({
          id: item.customer_id,
          name: item.customer_name,
          code: item.customer_code,
          total: item.total_units,
        })),
        emptyText: 'Belum ada data customer',
        accentClass: 'bg-emerald-600',
      },
    ],
    [data?.by_supplier, data?.by_customer],
  );

  if (!companyId) return null;

  return (
    <WarehouseStatsBoard
      title={title}
      description={description}
      warehouse={data?.warehouse}
      summaryItems={summaryItems}
      donutCharts={donutCharts}
      entityBreakdowns={entityBreakdowns}
      unitLabel="pcs"
      isLoading={isLoading}
      isError={isError}
      hasData={Boolean(data)}
      errorText="Gagal memuat statistik stok sparepart."
      defaultExpanded={defaultExpanded}
      hideOnError={hideOnError}
    />
  );
}
