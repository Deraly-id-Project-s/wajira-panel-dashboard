import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { CashLiabilityFilterParams } from '@/@types/cash-liability.types';
import { fetchCashLiabilities } from '@/services/cashLiabilityService';

const CASH_LIABILITY_KEY = 'cash-liability';

export const cashLiabilityKeys = {
  all: [CASH_LIABILITY_KEY] as const,
  list: (params: CashLiabilityFilterParams) => [CASH_LIABILITY_KEY, 'list', params] as const,
};

export function useCashLiabilities(
  params: CashLiabilityFilterParams,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: cashLiabilityKeys.list(params),
    queryFn: () => fetchCashLiabilities(params),
    enabled: options?.enabled ?? true,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: false,
  });
}
