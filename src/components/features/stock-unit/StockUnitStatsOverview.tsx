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
import { useStockUnitStats } from '@/hooks/useStockUnit';
import type { StockUnitFilterParams } from '@/@types/stock-unit.types';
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

interface StockUnitStatsOverviewProps {
  companyId: number | string | null | undefined;
  filters?: StockUnitFilterParams;
  title?: string;
  description?: string;
  defaultExpanded?: boolean;
  hideOnError?: boolean;
}

const COLOR_HEX_MAP: Record<string, string> = {
  HITAM: '#1E293B',
  BLACK: '#1E293B',
  PUTIH: '#CBD5E1',
  WHITE: '#CBD5E1',
  MERAH: '#DC2626',
  RED: '#DC2626',
  BIRU: '#2563EB',
  BLUE: '#2563EB',
  SILVER: '#94A3B8',
  ABU: '#64748B',
  'ABU-ABU': '#64748B',
  GRAY: '#64748B',
  GREY: '#64748B',
  HIJAU: '#16A34A',
  GREEN: '#16A34A',
  KUNING: '#EAB308',
  YELLOW: '#EAB308',
  ORANGE: '#EA580C',
  ORANYE: '#EA580C',
  COKLAT: '#92400E',
  BROWN: '#92400E',
  UNGU: '#7C3AED',
  PURPLE: '#7C3AED',
  PINK: '#DB2777',
  GOLD: '#CA8A04',
  EMAS: '#CA8A04',
};

const resolveColorForName = (raw: string, index: number) => {
  const normalized = raw.trim().toUpperCase();
  if (COLOR_HEX_MAP[normalized]) return COLOR_HEX_MAP[normalized];
  const matchedKey = Object.keys(COLOR_HEX_MAP).find((key) => normalized.includes(key));
  return matchedKey ? COLOR_HEX_MAP[matchedKey] : WAREHOUSE_CHART_PALETTE[index % WAREHOUSE_CHART_PALETTE.length];
};

export function StockUnitStatsOverview({
  companyId,
  filters = {},
  title = 'Statistik Stok Unit Kendaraan',
  description = 'Ringkasan distribusi status, alur stok, warna, serta supplier & customer',
  defaultExpanded = true,
  hideOnError = false,
}: StockUnitStatsOverviewProps) {
  const { data, isLoading, isError } = useStockUnitStats(companyId ?? null, filters);

  const summaryItems = useMemo<WarehouseSummaryItem[]>(() => {
    const s = data?.summary;
    return [
      {
        label: 'Total Unit',
        value: s?.total_units ?? 0,
        icon: Boxes,
        tone: 'bg-blue-50 text-blue-700 border-blue-200/70',
        tooltip: 'Total keseluruhan unit kendaraan yang tercatat di sistem.',
      },
      {
        label: 'Tersedia (Available)',
        value: s?.total_available ?? 0,
        icon: CheckCircle2,
        tone: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
        tooltip: 'Unit yang tersedia di gudang dan siap dijual, tidak termasuk unit yang sedang direservasi atau dalam proses order invoice.',
      },
      {
        label: 'Direservasi',
        value: s?.total_reserved ?? 0,
        icon: Clock,
        tone: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
        tooltip: 'Unit yang sedang direservasi atau tergabung pada invoice pembelian/penjualan aktif sehingga berstatus tidak tersedia.',
      },
      {
        label: 'Forecast',
        value: s?.total_forecast ?? 0,
        icon: Sparkles,
        tone: 'bg-amber-50 text-amber-700 border-amber-200/70',
        tooltip: 'Perkiraan stok unit yang belum dihitung sebagai stok tersedia karena masih dalam proses reservasi atau penyelesaian invoice.',
      },
      {
        label: 'Terjual (Sold)',
        value: s?.total_sold ?? 0,
        icon: ShoppingBag,
        tone: 'bg-rose-50 text-rose-700 border-rose-200/70',
        tooltip: 'Unit yang telah berhasil terjual dan tidak lagi tersedia di gudang.',
      },
    ];
  }, [data?.summary]);

  const donutCharts = useMemo<WarehouseDonutChartConfig[]>(
    () => [
      {
        key: 'status',
        title: 'Berdasarkan Status Kondisi',
        subtitle: 'Distribusi kondisi fisik unit',
        group: data?.by_status,
        resolveLabel: (raw) => STATUS_LABEL_MAP[raw]?.label ?? formatWarehouseStatsLabel(raw),
        resolveColor: (raw, idx) =>
          STATUS_LABEL_MAP[raw]?.color ?? WAREHOUSE_CHART_PALETTE[idx % WAREHOUSE_CHART_PALETTE.length],
      },
      {
        key: 'stock_state',
        title: 'Berdasarkan State Stok',
        subtitle: 'Posisi alur penerimaan & persiapan unit',
        group: data?.by_stock_state,
        resolveLabel: (raw) => STOCK_STATE_LABEL_MAP[raw]?.label ?? formatWarehouseStatsLabel(raw),
        resolveColor: (raw, idx) =>
          STOCK_STATE_LABEL_MAP[raw]?.color ?? WAREHOUSE_CHART_PALETTE[idx % WAREHOUSE_CHART_PALETTE.length],
      },
      {
        key: 'color',
        title: 'Berdasarkan Warna Unit',
        subtitle: 'Komposisi warna unit di gudang',
        group: data?.by_color,
        resolveLabel: (raw) => raw.toUpperCase(),
        resolveColor: resolveColorForName,
      },
    ],
    [data?.by_status, data?.by_stock_state, data?.by_color],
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
      unitLabel="unit"
      isLoading={isLoading}
      isError={isError}
      hasData={Boolean(data)}
      errorText="Gagal memuat statistik stok unit kendaraan."
      defaultExpanded={defaultExpanded}
      hideOnError={hideOnError}
    />
  );
}
