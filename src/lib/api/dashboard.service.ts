/**
 * Dashboard API Service
 * Service layer untuk semua dashboard-related API calls
 */

import { DashboardApiResponse, BillingStatsRaw, CustomerStatsRaw, ProductStatsRaw, TransactionStatsRaw, FinanceSeriesPoint, AccountOverview, CustomerOverview, ProductOverview, CashflowSummary, TransactionEntry, ProductTransactionOverviewResponse } from '@/@types/dashboard';
import { apiClient } from './client';

const emptyProductMetrics = () => ({
  sales_transaction_count: 0,
  purchase_transaction_count: 0,
  sales_qty: 0,
  purchase_qty: 0,
  sales_amount: 0,
  purchase_amount: 0,
});

export const dashboardService = {
  async getBillingStats(params: {
    company_id: string | number;
    start_date?: string | null;
    end_date?: string | null;
    type?: 'sales' | 'purchase';
  }): Promise<BillingStatsRaw> {
    const response = await apiClient.get<{ status: boolean; data: BillingStatsRaw }>(
      '/wapi/stats/billing-stats',
      {
        params: {
          company_id: params.company_id,
          start_date: params.start_date || undefined,
          end_date: params.end_date || undefined,
          type: params.type || undefined,
        },
      },
    );
    return response.data.data;
  },
  async getProductTransactionOverview(params: {
    company_id?: string | number | null;
    range?: string;
    start_date?: string | null;
    end_date?: string | null;
    warehouse_id?: string | number;
    person_id?: string | number;
    unit_type_id?: string | number;
    sparepart_id?: string | number;
  }): Promise<ProductTransactionOverviewResponse> {
    try {
      const response = await apiClient.get<{ status: boolean; data: ProductTransactionOverviewResponse }>(
        '/wapi/stats/transaction-overview-stat',
        { params },
      );
      return response.data?.data || { summary: { total: emptyProductMetrics(), by_product_type: [] }, transaction_trend: [], product_trend: [] };
    } catch (err) {
      console.warn('[DashboardService] Failed to fetch product transaction overview:', err);
      return { summary: { total: emptyProductMetrics(), by_product_type: [] }, transaction_trend: [], product_trend: [] };
    }
  },
  async getDashboardData(companyId: string, startDate?: string | null, endDate?: string | null): Promise<DashboardApiResponse> {
    const defaultParams: any = { company_id: companyId };
    if (startDate) defaultParams.start_date = startDate;
    if (endDate) defaultParams.end_date = endDate;

    const safeGet = async <T>(url: string, config: any, fallback: T): Promise<T> => {
      try {
        const response = await apiClient.get<{ status: boolean; data: T }>(url, config);
        return response.data.data;
      } catch (err) {
        console.warn(`[DashboardService] Failed to fetch from ${url}, using fallback:`, err);
        return fallback;
      }
    };

    // Fetch real data dari API secara paralel dengan penanganan error masing-masing
    const [stats, customerStats, productStats, transactionStats] = await Promise.all([
      safeGet<BillingStatsRaw>('/wapi/stats/billing-stats', { params: defaultParams }, {
        opening_balance: {
          debet: { bca_idr: 0, bca_usd: 0 },
          kredit: { bca_idr: 0, bca_usd: 0 }
        },
        mutation: {
          debet: { bca_idr: 0, bca_usd: 0 },
          kredit: { bca_idr: 0, bca_usd: 0 }
        },
        percentage: []
      }),
      safeGet<CustomerStatsRaw>('/wapi/stats/customer-stats', { params: defaultParams }, {
        summary: { total_customer: 0, total_revenue: 0, average_revenue_per_customer: 0 },
        customers: { current_page: 1, data: [], total: 0 }
      }),
      safeGet<ProductStatsRaw>('/wapi/stats/unit-type-stats', { params: defaultParams }, {
        summary: { total_unit_type: 0, total_unit_type_sold: 0 },
        data: { current_page: 1, data: [], total: 0 }
      }),
      safeGet<TransactionStatsRaw>('/wapi/transaction/unit-transaction/unit-transaction', {
        params: {
          sort_order: 'desc',
          per_page: 5,
          page: 1,
          is_paid: true,
          ...defaultParams,
        },
      }, {
        current_page: 1,
        data: [],
        total: 0
      })
    ]);

    // Transform ke AccountOverview
    const accounts = dashboardService.transformToAccounts(stats);

    // Generate chart data dari mutation total
    const financeSeries = dashboardService.generateChartData(stats);

    // Mapping Transaction
    const transactions: TransactionEntry[] = (transactionStats.data || []).map((t: any) => {
      let account = 'Unknown';
      const history = t.unit_transaction_billing?.unit_transaction_billing_histories?.[0];
      if (history) {
        if (history.bca_payment_amount > 0 || history.bca_payment_usd_amount > 0) {
          account = 'BCA';
        } else if (history.cash_payment_amount > 0) {
          account = 'CASH';
        }
      }

      return {
        note: t.code || '-',
        date: t.created_at || new Date().toISOString(),
        sale: t.type === 'purchase' ? 'Pembelian' : 'Penjualan',
        customer: t.person?.name || '-',
        account: account,
        total: t.billing_summary?.grand_total || 0,
        currency: 'IDR',
        description: t.unit_transaction_item_counts ? `${t.unit_transaction_item_counts} Unit` : '-',
        type: t.type === 'purchase' ? 'expense' : 'income'
      };
    });

    // Mapping dari customer response
    const customers: CustomerOverview = {
      totalCustomers: customerStats.summary?.total_customer || 0,
      totalRevenue: {
        idr: customerStats.summary?.total_revenue || 0,
        usd: 0 // Tidak tersedia di API, default 0
      },
      averageRevenue: customerStats.summary?.average_revenue_per_customer || 0,
      topCustomers: (customerStats.customers?.data || []).map((c: any) => ({
        name: c.name || c.customer_name || 'Unknown',
        revenue: c.total_revenue || c.revenue || 0,
      }))
    };

    // Mapping dari product response
    const rawProducts = productStats.data?.data || [];
    const totalSoldSum = rawProducts.reduce((acc: number, curr: any) => acc + (curr.total_sold ?? 0), 0);
    const totalActualSum = rawProducts.reduce((acc: number, curr: any) => acc + (curr.total_sold_actual ?? 0), 0);
    const totalForecastSum = rawProducts.reduce((acc: number, curr: any) => acc + (curr.total_sold_forecast ?? 0), 0);

    const products: ProductOverview = {
      totalProducts: productStats.summary?.total_unit_type || rawProducts.length || 0,
      totalSold: totalSoldSum || productStats.summary?.total_unit_type_sold || 0,
      totalSoldActual: totalActualSum,
      totalSoldForecast: totalForecastSum,
      topProducts: rawProducts.map((p: any) => ({
        name: p.unit_type_name || p.name || 'Unknown',
        brandName: p.unit_type_brand_name || '-',
        quantity: p.total_sold ?? 0,
        actual: p.total_sold_actual ?? 0,
        forecast: p.total_sold_forecast ?? 0,
        totalProducts: p.total_products ?? 0,
      }))
    };
    const kpis: any[] = [];
    const monthlyRevenue: any[] = [];
    const incomeBreakdown: any[] = [];
    const cashflow: CashflowSummary = { incomes: [], outcomes: [] };

    return {
      kpis,
      monthlyRevenue,
      incomeBreakdown,
      accounts,
      financeSeries,
      customers,
      products,
      cashflow,
      transactions,
      lastUpdated: new Date().toISOString()
    };
  },

  transformToAccounts(stats: BillingStatsRaw): AccountOverview[] {
    if (!stats || !stats.opening_balance || !stats.mutation) {
      return [];
    }
    const { opening_balance, mutation, closing_balance } = stats;

    const getBucketValue = (
      bucket: { cash?: number; cash_idr?: number; bca_idr?: number; bca_usd?: number } | undefined,
      key: 'bca_usd' | 'bca_idr' | 'cash_idr',
    ): number => {
      if (!bucket) return 0;
      if (key === 'cash_idr') return Number(bucket.cash_idr ?? bucket.cash ?? 0);
      return Number(bucket[key] ?? 0);
    };

    const configs: Array<{
      id: string;
      key: 'bca_usd' | 'bca_idr' | 'cash_idr';
      name: string;
      subtitle: string;
      type: 'bank' | 'cash';
      currency: 'USD' | 'IDR';
      accentColor: string;
    }> = [
      {
        id: 'bca_usd',
        key: 'bca_usd',
        name: 'BCA USD',
        subtitle: 'Bank BCA Dollar',
        type: 'bank',
        currency: 'USD',
        accentColor: '#2563eb',
      },
      {
        id: 'bca_idr',
        key: 'bca_idr',
        name: 'BCA IDR',
        subtitle: 'Bank BCA Rupiah',
        type: 'bank',
        currency: 'IDR',
        accentColor: '#dc2626',
      },
      {
        id: 'cash',
        key: 'cash_idr',
        name: 'CASH IDR',
        subtitle: 'Saldo Kas Tunai',
        type: 'cash',
        currency: 'IDR',
        accentColor: '#16a34a',
      },
    ];

    return configs.map((cfg) => {
      const openingDebet = getBucketValue(opening_balance.debet, cfg.key);
      const openingKredit = getBucketValue(opening_balance.kredit, cfg.key);
      const openingBalance = openingDebet - openingKredit;
      const debit = getBucketValue(mutation.debet, cfg.key);
      const credit = getBucketValue(mutation.kredit, cfg.key);
      const closingBalance = closing_balance
        ? getBucketValue(closing_balance, cfg.key)
        : openingBalance + debit - credit;

      return {
        id: cfg.id,
        name: cfg.name,
        subtitle: cfg.subtitle,
        type: cfg.type,
        currency: cfg.currency,
        openingBalance,
        debit,
        credit,
        closingBalance,
        accentColor: cfg.accentColor,
      };
    });
  },

  generateChartData(stats: BillingStatsRaw): FinanceSeriesPoint[] {
    if (!stats) {
      return [];
    }
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const formatDateLabel = (dateStr: string) => {
      const parts = dateStr.split('-');
      if (parts.length < 3) return dateStr;
      const day = parseInt(parts[2], 10);
      const monthNum = parseInt(parts[1], 10);
      if (isNaN(day) || isNaN(monthNum) || monthNum < 1 || monthNum > 12) return dateStr;
      return `${day} ${monthsShort[monthNum - 1]}`;
    };

    // Jika response API memiliki data `percentage` harian, tampilkan per tanggal/hari
    if (stats.percentage && Array.isArray(stats.percentage) && stats.percentage.length > 0) {
      let percentageItems = stats.percentage;

      // Jika hanya terdapat 1 data (misal untuk hari ini saja), buat data dummy kemarin dan besok dengan nilai 0
      // agar membentuk grafik gunung (peak)
      if (percentageItems.length === 1) {
        const singleItem = percentageItems[0];
        const parts = singleItem.date.split('-');
        if (parts.length === 3) {
          const y = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10) - 1;
          const d = parseInt(parts[2], 10);

          const singleDate = new Date(y, m, d);

          const yesterday = new Date(singleDate);
          yesterday.setDate(singleDate.getDate() - 1);

          const tomorrow = new Date(singleDate);
          tomorrow.setDate(singleDate.getDate() + 1);

          const formatDateString = (dt: Date) => {
            const year = dt.getFullYear();
            const month = String(dt.getMonth() + 1).padStart(2, '0');
            const day = String(dt.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
          };

          const zeroData = {
            cash_idr: 0,
            bca_idr: 0,
            bca_usd: 0
          };

          percentageItems = [
            {
              date: formatDateString(yesterday),
              debet: zeroData,
              kredit: zeroData,
              debet_percentage: zeroData,
              kredit_percentage: zeroData
            },
            singleItem,
            {
              date: formatDateString(tomorrow),
              debet: zeroData,
              kredit: zeroData,
              debet_percentage: zeroData,
              kredit_percentage: zeroData
            }
          ];
        }
      }

      // Urutkan item secara kronologis berdasarkan string tanggal YYYY-MM-DD
      const sortedPercentageItems = [...percentageItems].sort((a, b) => a.date.localeCompare(b.date));

      return sortedPercentageItems.map((item) => {
        const itemDebet = item.debet || {};
        const itemKredit = item.kredit || {};
        const debetBcaUsd = itemDebet.bca_usd || 0;
        const debetBcaIdr = itemDebet.bca_idr || 0;
        const debetCash = itemDebet.cash_idr ?? itemDebet.cash ?? 0;

        const kreditBcaUsd = itemKredit.bca_usd || 0;
        const kreditBcaIdr = itemKredit.bca_idr || 0;
        const kreditCash = itemKredit.cash_idr ?? itemKredit.cash ?? 0;

        return {
          month: formatDateLabel(item.date),
          income: {
            bcaUsd: debetBcaUsd,
            bcaIdr: debetBcaIdr,
            cash: debetCash,
            sales: {
              bcaUsd: debetBcaUsd,
              bcaIdr: debetBcaIdr,
              cash: debetCash,
            },
            purchase: {
              bcaUsd: debetBcaUsd,
              bcaIdr: debetBcaIdr,
              cash: debetCash,
            },
          },
          expense: {
            bcaUsd: kreditBcaUsd,
            bcaIdr: kreditBcaIdr,
            cash: kreditCash,
            sales: {
              bcaUsd: kreditBcaUsd,
              bcaIdr: kreditBcaIdr,
              cash: kreditCash,
            },
            purchase: {
              bcaUsd: kreditBcaUsd,
              bcaIdr: kreditBcaIdr,
              cash: kreditCash,
            },
          },
        };
      });
    }

    // Fallback: Generate data secara sintetis menggunakan total mutation jika data `percentage` tidak tersedia
    if (!stats.mutation) {
      return [];
    }
    const { mutation } = stats;
    const currentMonth = new Date().getMonth() + 1; // Jan=1, Dec=12

    const totalCashDebit = mutation.debet.cash_idr ?? mutation.debet.cash ?? 0;
    const totalBcaIdrDebit = mutation.debet.bca_idr || 0;
    const totalBcaUsdDebit = mutation.debet.bca_usd || 0;
    const totalCashCredit = mutation.kredit.cash_idr ?? mutation.kredit.cash ?? 0;
    const totalBcaIdrCredit = mutation.kredit.bca_idr || 0;
    const totalBcaUsdCredit = mutation.kredit.bca_usd || 0;

    const series: FinanceSeriesPoint[] = [];

    for (let i = 0; i < currentMonth; i++) {
      const progress = (i + 1) / currentMonth;

      const cumulativeCashDebit = totalCashDebit * progress;
      const cumulativeBcaIdrDebit = totalBcaIdrDebit * progress;
      const cumulativeBcaUsdDebit = totalBcaUsdDebit * progress;

      const cumulativeCashCredit = totalCashCredit * progress;
      const cumulativeBcaIdrCredit = totalBcaIdrCredit * progress;
      const cumulativeBcaUsdCredit = totalBcaUsdCredit * progress;

      series.push({
        month: months[i],
        income: {
          bcaUsd: cumulativeBcaUsdDebit,
          bcaIdr: cumulativeBcaIdrDebit,
          cash: cumulativeCashDebit,
          sales: {
            bcaUsd: cumulativeBcaUsdDebit,
            cash: cumulativeCashDebit,
            bcaIdr: cumulativeBcaIdrDebit,
          },
          purchase: {
            cash: cumulativeCashDebit,
            bcaIdr: cumulativeBcaIdrDebit,
            bcaUsd: cumulativeBcaUsdDebit,
          },
        },
        expense: {
          bcaUsd: cumulativeBcaUsdCredit,
          bcaIdr: cumulativeBcaIdrCredit,
          cash: cumulativeCashCredit,
          sales: {
            cash: cumulativeCashCredit,
            bcaIdr: cumulativeBcaIdrCredit,
            bcaUsd: cumulativeBcaUsdCredit,
          },
          purchase: {
            cash: cumulativeCashCredit,
            bcaIdr: cumulativeBcaIdrCredit,
            bcaUsd: cumulativeBcaUsdCredit,
          },
        },
      });
    }

    return series;
  },

  async refreshDashboard(companyId: string, startDate?: string | null, endDate?: string | null): Promise<DashboardApiResponse> {
    return dashboardService.getDashboardData(companyId, startDate, endDate);
  },

  async getUnitTypeSalesTrend(params: {
    company_id?: string | number;
    warehouse_id?: string | number;
    unit_type_id?: string | number;
    range?: string;
    start_date?: string;
    end_date?: string;
  }): Promise<Array<{
    unit_type_id: number;
    unit_type_name: string;
    brand_name: string;
    trend: Array<{ label: string; total_sales: number }>;
  }>> {
    try {
      const response = await apiClient.get<{ status: boolean; data: any[] }>(
        '/wapi/stats/unit-transaction-sales-unit-type-trend',
        { params }
      );
      return response.data?.data || [];
    } catch (err) {
      console.warn('[DashboardService] Failed to fetch unit type sales trend:', err);
      return [];
    }
  },

  async getUnitTransactionTrend(params: {
    company_id?: string | number;
    start_date?: string | null;
    end_date?: string | null;
  }): Promise<{
    summary: {
      total_sales_transactions: number;
      total_purchase_transactions: number;
    };
    trend: Array<{ label: string; sales_count: number; purchase_count: number }>;
  }> {
    try {
      const response = await apiClient.get(
        '/wapi/stats/unit-transaction-trend',
        { params }
      );
      return response.data?.data || { summary: { total_sales_transactions: 0, total_purchase_transactions: 0 }, trend: [] };
    } catch (err) {
      console.warn('[DashboardService] Failed to fetch unit transaction trend:', err);
      return { summary: { total_sales_transactions: 0, total_purchase_transactions: 0 }, trend: [] };
    }
  },

  async refreshCache(companyId: string): Promise<boolean> {
    try {
      const response = await apiClient.get<{ status: boolean; data: any }>(
        '/wapi/stats/refresh-cache',
        { params: { company_id: companyId } }
      );
      return response.data?.status === true;
    } catch (err) {
      console.warn('[DashboardService] Failed to refresh cache:', err);
      throw err;
    }
  },
};
