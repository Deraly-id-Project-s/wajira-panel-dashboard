import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CashLiabilityFilterParams,
  CreateCashLiabilityPayload,
  UpdateCashLiabilityPayload,
} from '@/@types/cash-liability.types';
import {
  createCashLiability,
  deleteCashLiability,
  fetchCashLiabilities,
  updateCashLiability,
} from '@/services/cashLiabilityService';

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

export function useCreateCashLiability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCashLiabilityPayload) => createCashLiability(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cashLiabilityKeys.all });
    },
  });
}

export function useUpdateCashLiability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: UpdateCashLiabilityPayload }) =>
      updateCashLiability(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cashLiabilityKeys.all });
    },
  });
}

export function useDeleteCashLiability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number | string) => deleteCashLiability(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: cashLiabilityKeys.all });
    },
  });
}
