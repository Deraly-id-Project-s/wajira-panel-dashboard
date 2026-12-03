import { useQuery } from '@tanstack/react-query';
import { getStockSpareparts, getStockSparepartStats } from '@/services/stock-sparepart.service';
import type { PaginationParams } from '@/@types/pagination.types';
import type { StockSparepartFilterParams } from '@/@types/stock-sparepart.types';

export const useStockSpareparts = (
  companyId: number | string | null,
  params: PaginationParams & StockSparepartFilterParams,
) =>
  useQuery({
    queryKey: ['stock-sparepart', companyId, params],
    queryFn: () => getStockSpareparts(companyId!, params),
    enabled: !!companyId,
  });

export const useStockSparepartStats = (
  companyId: number | string | null,
  params: StockSparepartFilterParams = {},
) =>
  useQuery({
    queryKey: ['stock-sparepart-stats', companyId, params],
    queryFn: () => getStockSparepartStats(companyId!, params),
    enabled: !!companyId,
    placeholderData: (previous) => previous,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
