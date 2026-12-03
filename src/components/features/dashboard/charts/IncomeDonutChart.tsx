import { useMemo } from 'react';
import type { ApexOptions } from 'apexcharts';
import { ApexChart } from '@/components/ui/apex-chart';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useDashboardData } from '@/hooks/useDashboardData';
import { formatNumber } from '@/lib/utils/format';

/**
 * Exact Figma Colors - CLOCKWISE ORDER
 * BCA IDR → #ECB45B (gold)
 * BCA USD → #B0160D (red)
 * CASH → #1C3A58 (navy)
 */
const COLORS = ['#ECB45B', '#B0160D', '#1C3A58'];

/**
 * Income Donut Chart - Exact Figma Specifications
 *
 * SPECS:
 * - Diameter: 187px
 * - Thickness: ~20px
 * - Inner radius: ~73px, Outer radius: ~93px
 * - Colors (clockwise): BCA IDR #ECB45B, BCA USD #B0160D, CASH #1C3A58
 * - Legend: 10px indicator, 2px radius, 1px border #E5E5E5, 8px radius, 12px padding, 12px font
 */
export function IncomeDonutChart() {
  const { data, isLoading } = useDashboardData();
  const breakdown = useMemo(() => data?.incomeBreakdown || [], [data?.incomeBreakdown]);

  const chartOptions = useMemo<ApexOptions>(
    () => ({
      labels: breakdown.map((item) => item.category),
      colors: COLORS,
      dataLabels: { enabled: false },
      stroke: { width: 0 },
      legend: { show: false },
      plotOptions: { pie: { donut: { size: '78%' } } },
      tooltip: { y: { formatter: (value: number) => formatNumber(value) } },
    }),
    [breakdown],
  );

  if (isLoading) {
    return (
      <Card className="h-full rounded-md">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Pemasukan</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[187px] animate-pulse rounded-md bg-muted" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full rounded-md shadow-sm">
      <CardHeader>
        <CardTitle className="text-base font-semibold">Pemasukan</CardTitle>
      </CardHeader>

      <CardContent>
        {/* Donut Chart - 187px diameter */}
        <ApexChart type="donut" series={breakdown.map((item) => item.value)} options={chartOptions} height={187} />

        {/* Legend - Exact Figma Specs */}
        <div className="mt-4 space-y-2">
          {(data?.incomeBreakdown || []).map((item, i) => (
            <div
              key={item.category}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                border: '1px solid #E5E5E5',
                borderRadius: '8px',
                padding: '12px',
              }}
            >
              <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
                {/* Indicator: 10px, 2px radius */}
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '2px',
                    backgroundColor: COLORS[i % COLORS.length],
                  }}
                />
                {/* Label: 12px font */}
                <span style={{ fontSize: '12px', fontWeight: '500' }}>{item.category}</span>
              </div>
              {/* Value: 12px font, semibold */}
              <span style={{ fontSize: '12px', fontWeight: '600' }}>{formatNumber(item.value)}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
