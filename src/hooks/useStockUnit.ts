import { useQuery } from '@tanstack/react-query';
import { getStockUnits, getStockUnitStats } from '@/services/stock-unit.service';
import type { PaginationParams } from '@/@types/pagination.types';
import type { StockUnitFilterParams } from '@/@types/stock-unit.types';

export const useStockUnits = (
  companyId: number | string | null,
  params: PaginationParams & StockUnitFilterParams,
) =>
  useQuery({
    queryKey: ['stock-unit', companyId, params],
    queryFn: () => getStockUnits(companyId!, params),
    enabled: !!companyId,
    placeholderData: (previous) => previous,
  });

export const useStockUnitStats = (
  companyId: number | string | null,
  params: StockUnitFilterParams = {},
) =>
  useQuery({
    queryKey: ['stock-unit-stats', companyId, params],
    queryFn: () => getStockUnitStats(companyId!, params),
    enabled: !!companyId,
    placeholderData: (previous) => previous,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });