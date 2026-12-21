import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  LiabilityReportFilterParams,
  UpdateLiabilityPaidStatusPayload,
} from '@/@types/cash-liability.types';
import {
  fetchLiabilityReport,
  fetchLiabilityReportDetail,
  updateLiabilityReportPaidStatus,
} from '@/services/report/liabilityReport.service';
import { cashLiabilityKeys } from '@/hooks/useCashLiability';

const LIABILITY_REPORT_KEY = 'liability-report';

export const liabilityReportKeys = {
  all: [LIABILITY_REPORT_KEY] as const,
  list: (params: LiabilityReportFilterParams) => [LIABILITY_REPORT_KEY, 'list', params] as const,
  detail: (id: number | string | undefined) => [LIABILITY_REPORT_KEY, 'detail', id] as const,
};

/**
 * Query paginated liability report data.
 */
export function useLiabilityReport(
  params: LiabilityReportFilterParams,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: liabilityReportKeys.list(params),
    queryFn: () => fetchLiabilityReport(params),
    enabled: options?.enabled ?? true,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: false,
  });
}

/**
 * Query single liability report detail.
 */
export function useLiabilityReportDetail(
  id?: number | string,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: liabilityReportKeys.detail(id),
    queryFn: () => fetchLiabilityReportDetail(id as number | string),
    enabled: (options?.enabled ?? true) && Boolean(id),
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: false,
  });
}

/**
 * Mutation to toggle paid status on a liability report item.
 */
export function useUpdateLiabilityReportPaidStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: number | string; payload: UpdateLiabilityPaidStatusPayload }) =>
      updateLiabilityReportPaidStatus(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: liabilityReportKeys.all });
      void queryClient.invalidateQueries({ queryKey: cashLiabilityKeys.all });
    },
  });
}
