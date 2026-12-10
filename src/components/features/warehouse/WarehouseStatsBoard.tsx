'use client';

import { useMemo } from 'react';
import type { ApexOptions } from 'apexcharts';
import { BarChart3, Info, Warehouse } from 'lucide-react';
import { ApexChart } from '@/components/ui/apex-chart';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CollapsibleBox } from '@/components/ui/collapsible-box';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { StockUnitStatsChartGroup } from '@/@types/stock-unit.types';

export const WAREHOUSE_CHART_PALETTE = [
  '#2563EB',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#EF4444',
  '#6366F1',
  '#14B8A6',
];

export const STATUS_LABEL_MAP: Record<string, { label: string; color: string }> = {
  normal: { label: 'Normal', color: '#10B981' },
  minor_damage: { label: 'Rusak Ringan', color: '#F59E0B' },
  major_damage: { label: 'Rusak Berat', color: '#EF4444' },
  returned: { label: 'Retur Beli', color: '#8B5CF6' },
  refunded: { label: 'Refund Jual', color: '#EC4899' },
  lost: { label: 'Hilang', color: '#64748B' },
  in_repair: { label: 'Dalam Perbaikan', color: '#06B6D4' },
};

export const STOCK_STATE_LABEL_MAP: Record<string, { label: string; color: string }> = {
  receipt: { label: 'Diterima (Receipt)', color: '#10B981' },
  inbound_receipt: { label: 'Diterima (Receipt)', color: '#10B981' },
  in_transit: { label: 'Dalam Perjalanan', color: '#3B82F6' },
  inbound_incoming_goods: { label: 'Dalam Perjalanan', color: '#3B82F6' },
  prepare: { label: 'Persiapan', color: '#F59E0B' },
  purchase_order: { label: 'Purchase Order', color: '#8B5CF6' },
  inbound_purcase_order: { label: 'Purchase Order', color: '#8B5CF6' },
  draft: { label: 'Draft', color: '#94A3B8' },
  cancel: { label: 'Dibatalkan', color: '#EF4444' },
  process: { label: 'Proses', color: '#3B82F6' },
  done: { label: 'Selesai', color: '#10B981' },
  outbound_reserved: { label: 'Direservasi', color: '#6366F1' },
  outbound_delivered: { label: 'Terkirim', color: '#06B6D4' },
};

export const formatWarehouseStatsLabel = (raw: string) =>
  raw.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());

export interface WarehouseSummaryItem {
  label: string;
  value: number;
  icon: React.ElementType;
  tone: string;
  tooltip?: string;
}

export interface WarehouseDonutChartConfig {
  key: string;
  title: string;
  subtitle: string;
  group?: StockUnitStatsChartGroup;
  resolveLabel: (raw: string) => string;
  resolveColor: (raw: string, index: number) => string;
}

export interface WarehouseEntityBreakdownConfig {
  key: string;
  title: string;
  icon: React.ElementType;
  items: Array<{ id: number; name: string; code?: string | null; total: number }>;
  emptyText: string;
  accentClass: string;
}

interface WarehouseStatsBoardProps {
  title: string;
  description: string;
  warehouse?: { name: string; capacity?: number | null } | null;
  summaryItems: WarehouseSummaryItem[];
  donutCharts: WarehouseDonutChartConfig[];
  entityBreakdowns?: WarehouseEntityBreakdownConfig[];
  unitLabel?: string;
  isLoading: boolean;
  isError: boolean;
  hasData: boolean;
  errorText?: string;
  defaultExpanded?: boolean;
  hideOnError?: boolean;
}

function DonutStatsCard({
  title,
  subtitle,
  group,
  unitLabel = 'unit',
  resolveLabel,
  resolveColor,
}: {
  title: string;
  subtitle: string;
  group?: StockUnitStatsChartGroup;
  unitLabel?: string;
  resolveLabel: (raw: string) => string;
  resolveColor: (raw: string, index: number) => string;
}) {
  const labels = useMemo(() => (group?.labels ?? []).map(resolveLabel), [group?.labels, resolveLabel]);
  const series = useMemo(() => group?.series ?? [], [group?.series]);
  const colors = useMemo(
    () => (group?.labels ?? []).map((raw, idx) => resolveColor(raw, idx)),
    [group?.labels, resolveColor],
  );
  const totalCount = useMemo(() => series.reduce((sum, val) => sum + Number(val || 0), 0), [series]);

  const options = useMemo<ApexOptions>(
    () => ({
      labels,
      colors,
      stroke: { width: 2, colors: ['#ffffff'] },
      dataLabels: { enabled: false },
      legend: {
        position: 'bottom',
        fontSize: '12px',
        labels: { colors: '#475569' },
        markers: { size: 6, shape: 'circle' },
      },
      plotOptions: {
        pie: {
          donut: {
            size: '68%',
            labels: {
              show: true,
              name: { show: true, fontSize: '12px', color: '#64748B' },
              value: {
                show: true,
                fontSize: '18px',
                fontWeight: 700,
                color: '#0F172A',
                formatter: (val) => Number(val).toLocaleString('id-ID'),
              },
              total: {
                show: true,
                label: 'Total',
                fontSize: '11px',
                color: '#64748B',
                formatter: (w) =>
                  w.globals.seriesTotals
                    .reduce((a: number, b: number) => a + b, 0)
                    .toLocaleString('id-ID'),
              },
            },
          },
        },
      },
      tooltip: {
        y: {
          formatter: (val) => `${Number(val).toLocaleString('id-ID')} ${unitLabel}`,
        },
      },
    }),
    [labels, colors, unitLabel],
  );

  return (
    <Card className="rounded-md border border-slate-200 bg-white shadow-xs">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-slate-900">{title}</CardTitle>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </CardHeader>
      <CardContent className="pt-2">
        {series.length === 0 || totalCount === 0 ? (
          <div className="flex h-[240px] flex-col items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-400">
            Belum ada data grafik
          </div>
        ) : (
          <ApexChart type="donut" series={series} options={options} height={255} />
        )}
      </CardContent>
    </Card>
  );
}

function EntityBreakdownCard({
  title,
  icon: Icon,
  items,
  emptyText,
  accentClass,
  unitLabel = 'unit',
}: WarehouseEntityBreakdownConfig & { unitLabel?: string }) {
  const maxUnits = useMemo(() => Math.max(...items.map((item) => item.total), 1), [items]);

  return (
    <Card className="rounded-md border border-slate-200 bg-white shadow-xs">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-slate-600" />
          <CardTitle className="text-sm font-semibold text-slate-900">{title}</CardTitle>
        </div>
        <Badge variant="outline" className="text-[11px] font-medium text-slate-600">
          {items.length} entitas
        </Badge>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">{emptyText}</p>
        ) : (
          <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
            {items.slice(0, 8).map((item) => {
              const widthPct = Math.round((item.total / maxUnits) * 100);
              return (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span className="truncate font-medium text-slate-800">{item.name}</span>
                      {item.code && (
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                          {item.code}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                      {item.total.toLocaleString('id-ID')} {unitLabel}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn('h-full rounded-full transition-all', accentClass)}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function WarehouseStatsBoard({
  title,
  description,
  warehouse,
  summaryItems,
  donutCharts,
  entityBreakdowns = [],
  unitLabel = 'unit',
  isLoading,
  isError,
  hasData,
  errorText = 'Gagal memuat statistik.',
  defaultExpanded = true,
  hideOnError = false,
}: WarehouseStatsBoardProps) {
  if (isError && hideOnError) return null;

  const visibleBreakdowns = entityBreakdowns.filter((b) => b.items.length > 0);
  return (
    <CollapsibleBox
      title={title}
      description={description}
      icon={BarChart3}
      defaultExpanded={defaultExpanded}
    >
      {isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: summaryItems.length || 5 }).map((_, idx) => (
              <Skeleton key={idx} className="h-20 rounded-md" />
            ))}
          </div>
          <div
            className={cn(
              'grid grid-cols-1 gap-4',
              donutCharts.length <= 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3',
            )}
          >
            {donutCharts.map((c) => (
              <Skeleton key={c.key} className="h-[310px] rounded-md" />
            ))}
          </div>
        </div>
      ) : isError || !hasData ? (
        <div className="rounded-md border border-dashed border-rose-200 bg-rose-50/50 p-6 text-center text-sm text-rose-600">
          {errorText}
        </div>
      ) : (
        <div className="space-y-5">
          <div
            className={cn(
              'grid grid-cols-2 gap-3 sm:grid-cols-3',
              summaryItems.length >= 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4',
            )}
          >
            {summaryItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-3 rounded-md border border-slate-200 bg-white p-3.5 shadow-2xs"
                >
                  <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-md border', item.tone)}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <p className="truncate text-[11px] font-medium uppercase tracking-wider text-slate-500">
                        {item.label}
                      </p>
                      {item.tooltip && (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                aria-label={`Info ${item.label}`}
                                className="inline-flex shrink-0 cursor-help text-slate-400 hover:text-slate-600 focus:outline-none"
                              >
                                <Info className="h-3.5 w-3.5" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="max-w-xs text-xs">
                              {item.tooltip}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                    </div>
                    <p className="text-lg font-bold tabular-nums text-slate-900">
                      {item.value.toLocaleString('id-ID')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className={cn(
              'grid grid-cols-1 gap-4',
              donutCharts.length <= 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3',
            )}
          >
            {donutCharts.map((chart) => (
              <DonutStatsCard
                key={chart.key}
                title={chart.title}
                subtitle={chart.subtitle}
                group={chart.group}
                unitLabel={unitLabel}
                resolveLabel={chart.resolveLabel}
                resolveColor={chart.resolveColor}
              />
            ))}
          </div>

          {visibleBreakdowns.length > 0 && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {entityBreakdowns.map((breakdown) => (
                <EntityBreakdownCard {...breakdown} key={breakdown.key} unitLabel={unitLabel} />
              ))}
            </div>
          )}
        </div>
      )}
    </CollapsibleBox>
  );
}
