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
  fetchCashLiabilityDetail,
  updateCashLiability,
} from '@/services/cashLiabilityService';

const CASH_LIABILITY_KEY = 'cash-liability';

export const cashLiabilityKeys = {
  all: [CASH_LIABILITY_KEY] as const,
  list: (params: CashLiabilityFilterParams) => [CASH_LIABILITY_KEY, 'list', params] as const,
  detail: (id: number | string | undefined) => [CASH_LIABILITY_KEY, 'detail', id] as const,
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

export function useCashLiabilityDetail(
  id?: number | string,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: cashLiabilityKeys.detail(id),
    queryFn: () => fetchCashLiabilityDetail(id as number | string),
    enabled: (options?.enabled ?? true) && Boolean(id),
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
