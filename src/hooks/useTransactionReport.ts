import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { useCompany } from '@/contexts/CompanyContext';
import {
  getSparepartTransactionReport,
  getTransactionReport,
  type SparepartTransactionReportRow,
  type TransactionReportQuery,
  type TransactionReportRow,
  type TransactionReportType,
} from '@/services/transaction-report.service';

export interface TransactionReportFilterValues {
  startDate: string | null;
  endDate: string | null;
  personName: string;
  unitTransactionId: number | null;
  unitTypeId: number | null;
  sparepartTransactionId: number | null;
  sparepartId: number | null;
  machineNumber: string;
  chassisNumber: string;
  minDpp: number | null;
  maxDpp: number | null;
  minPpn: number | null;
  maxPpn: number | null;
  search: string;
}

export const INITIAL_TRANSACTION_REPORT_FILTERS: TransactionReportFilterValues = {
  startDate: null,
  endDate: null,
  personName: '',
  unitTransactionId: null,
  unitTypeId: null,
  sparepartTransactionId: null,
  sparepartId: null,
  machineNumber: '',
  chassisNumber: '',
  minDpp: null,
  maxDpp: null,
  minPpn: null,
  maxPpn: null,
  search: '',
};

export function useTransactionReport(
  type: TransactionReportType,
  reportItem: 'unit' | 'sparepart' = 'unit',
) {
  const { companyId } = useCompany();
  const [data, setData] = useState<Array<TransactionReportRow | SparepartTransactionReportRow>>([]);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    lastPage: 1,
    perPage: 25,
    total: 0,
    from: 0,
    to: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [sortBy, setSortBy] = useState<TransactionReportQuery['sort_by']>('transaction_date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filters, setFiltersState] = useState<TransactionReportFilterValues>(
    INITIAL_TRANSACTION_REPORT_FILTERS,
  );
  const latestRequestRef = useRef(0);

  const fetchData = useCallback(async () => {
    const requestId = latestRequestRef.current + 1;
    latestRequestRef.current = requestId;

    setIsLoading(true);
    setError(null);

    try {
      const params: TransactionReportQuery = {
        type,
        page,
        per_page: perPage,
        company_id: companyId ? Number(companyId) : undefined,
        start_date: filters.startDate || undefined,
        end_date: filters.endDate || undefined,
        person_name: filters.personName.trim() || undefined,
        search: filters.search.trim() || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      };

      if (reportItem === 'unit') {
        params.unit_transaction_id = filters.unitTransactionId || undefined;
        params.unit_type_id = filters.unitTypeId || undefined;
        params.machine_number = filters.machineNumber.trim() || undefined;
        params.chassis_number = filters.chassisNumber.trim() || undefined;
        params.min_dpp = filters.minDpp !== null && filters.minDpp > 0 ? filters.minDpp : undefined;
        params.max_dpp = filters.maxDpp !== null && filters.maxDpp > 0 ? filters.maxDpp : undefined;
        params.min_ppn = filters.minPpn !== null && filters.minPpn > 0 ? filters.minPpn : undefined;
        params.max_ppn = filters.maxPpn !== null && filters.maxPpn > 0 ? filters.maxPpn : undefined;
      } else {
        params.sparepart_transaction_id = filters.sparepartTransactionId || undefined;
        params.sparepart_id = filters.sparepartId || undefined;
      }

      const result =
        reportItem === 'sparepart'
          ? await getSparepartTransactionReport(params)
          : await getTransactionReport(params);

      if (requestId !== latestRequestRef.current) return;

      setData(Array.isArray(result?.data) ? result.data : []);
      setPagination({
        currentPage: result?.current_page || 1,
        lastPage: result?.last_page || 1,
        perPage: result?.per_page || perPage,
        total: result?.total || 0,
        from: result?.from || 0,
        to: result?.to || 0,
      });
    } catch (err: any) {
      if (requestId !== latestRequestRef.current) return;
      const msg = err?.message || `Gagal mengambil data laporan ${type === 'purchase' ? 'pembelian' : 'penjualan'}`;
      setError(msg);
      toast.error('Gagal memuat data laporan');
    } finally {
      if (requestId === latestRequestRef.current) {
        setIsLoading(false);
      }
    }
  }, [type, reportItem, page, perPage, companyId, filters, sortBy, sortOrder]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const applyFilters = useCallback((next: Partial<TransactionReportFilterValues>) => {
    setFiltersState((prev) => ({ ...prev, ...next }));
    setPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setFiltersState(INITIAL_TRANSACTION_REPORT_FILTERS);
    setPage(1);
  }, []);

  const handleSortChange = useCallback((key: string, direction: 'asc' | 'desc') => {
    setSortBy(key as TransactionReportQuery['sort_by']);
    setSortOrder(direction);
    setPage(1);
  }, []);

  return {
    data,
    pagination,
    isLoading,
    error,
    filters,
    page,
    perPage,
    setPage,
    setPerPage,
    applyFilters,
    resetFilters,
    handleSortChange,
    refetch: fetchData,
  };
}
