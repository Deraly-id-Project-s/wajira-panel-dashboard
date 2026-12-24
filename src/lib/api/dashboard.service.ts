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
    const { opening_balance, mutation, closing_balance, cashes } = stats;

    const getBucketValue = (
      bucket: Record<string, number> | undefined,
      key: string,
    ): number => {
      if (!bucket) return 0;
      if (bucket[key] !== undefined) return Number(bucket[key] ?? 0);
      if (key === 'cash_idr' && bucket.cash !== undefined) return Number(bucket.cash ?? 0);
      return 0;
    };

    const subtitleByCode: Record<string, string> = {
      bca_usd: 'Bank BCA Dollar',
      bca_idr: 'Bank BCA Rupiah',
      cash_idr: 'Saldo Kas Tunai',
      bsi_sar: 'Bank BSI Riyal',
      petty_cash: 'Saldo Kas Kecil',
    };

    const accentByCode: Record<string, string> = {
      bca_usd: '#2563eb',
      bca_idr: '#dc2626',
      cash_idr: '#16a34a',
      bsi_sar: '#d97706',
      petty_cash: '#0f766e',
    };

    const configs: Array<{
      id: string;
      key: string;
      name: string;
      subtitle: string;
      type: 'bank' | 'cash';
      currency: 'USD' | 'IDR' | 'SAR';
      accentColor: string;
    }> =
      Array.isArray(cashes) && cashes.length > 0
        ? cashes.map((cash) => {
            const code = String(cash.code || cash.id);
            const rawCurrency = String(cash.currency_type || 'idr').toUpperCase();
            const currency: 'USD' | 'IDR' | 'SAR' =
              rawCurrency === 'USD' || rawCurrency === 'SAR' ? rawCurrency : 'IDR';
            const type: 'bank' | 'cash' = cash.type === 'cash' ? 'cash' : 'bank';
            return {
              id: String(cash.id ?? code),
              key: code,
              name: cash.cash_name || code.toUpperCase(),
              subtitle: subtitleByCode[code] ?? (type === 'cash' ? `Kas Tunai (${currency})` : `Rekening Bank (${currency})`),
              type,
              currency,
              accentColor: accentByCode[code] ?? (currency === 'USD' ? '#2563eb' : currency === 'SAR' ? '#d97706' : type === 'cash' ? '#16a34a' : '#dc2626'),
            };
          })
        : [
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
        code: cfg.key,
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

    const cashCodes = Array.from(
      new Set([
        ...(Array.isArray(stats.cashes) ? stats.cashes.map((c) => c.code).filter(Boolean) : []),
        ...Object.keys(stats.mutation?.debet ?? {}),
        ...Object.keys(stats.mutation?.kredit ?? {}),
      ]),
    );
    const resolvedCodes = cashCodes.length > 0 ? cashCodes : ['bca_usd', 'bca_idr', 'cash_idr'];

    const buildSeriesValues = (bucket: Record<string, number>, multiplier = 1) => {
      const byCode: Record<string, number> = {};
      resolvedCodes.forEach((code) => {
        const raw = bucket[code] ?? (code === 'cash_idr' ? bucket.cash : 0) ?? 0;
        byCode[code] = Number(raw) * multiplier;
      });
      return {
        bcaUsd: (bucket.bca_usd || 0) * multiplier,
        bcaIdr: (bucket.bca_idr || 0) * multiplier,
        cash: (bucket.cash_idr ?? bucket.cash ?? 0) * multiplier,
        byCode,
      };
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

          const zeroData: Record<string, number> = {};
          resolvedCodes.forEach((code) => {
            zeroData[code] = 0;
          });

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
        const incomeValues = buildSeriesValues(item.debet || {});
        const expenseValues = buildSeriesValues(item.kredit || {});

        return {
          month: formatDateLabel(item.date),
          income: {
            ...incomeValues,
            sales: { ...incomeValues },
            purchase: { ...incomeValues },
          },
          expense: {
            ...expenseValues,
            sales: { ...expenseValues },
            purchase: { ...expenseValues },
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

    const series: FinanceSeriesPoint[] = [];

    for (let i = 0; i < currentMonth; i++) {
      const progress = (i + 1) / currentMonth;
      const incomeValues = buildSeriesValues(mutation.debet || {}, progress);
      const expenseValues = buildSeriesValues(mutation.kredit || {}, progress);

      series.push({
        month: months[i],
        income: {
          ...incomeValues,
          sales: { ...incomeValues },
          purchase: { ...incomeValues },
        },
        expense: {
          ...expenseValues,
          sales: { ...expenseValues },
          purchase: { ...expenseValues },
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
