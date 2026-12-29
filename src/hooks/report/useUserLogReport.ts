import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { UserLogReportParams } from '@/@types/user-log.types';
import { userLogService } from '@/services/user-log.service';
import { getApiErrorMessage } from '@/utils/apiErrorHandler';

export const USER_LOG_REPORT_QUERY_KEY = 'user-log-reports';

export function useUserLogReports(params: UserLogReportParams, enabled = true) {
  return useQuery({
    queryKey: [USER_LOG_REPORT_QUERY_KEY, params],
    queryFn: () => userLogService.getUserLogReports(params),
    enabled,
    placeholderData: (previousData) => previousData,
  });
}

export function useUserLogReportDetail(id: string | number | null, enabled = true) {
  return useQuery({
    queryKey: [USER_LOG_REPORT_QUERY_KEY, 'detail', id],
    queryFn: () => userLogService.getUserLogReportDetail(id as string | number),
    enabled: enabled && id !== null && id !== undefined && id !== '',
  });
}

export function useExportUserLogReports() {
  return useMutation({
    mutationFn: (params: UserLogReportParams) => userLogService.exportUserLogReports(params),
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'wajira_user_log_report.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Laporan aktivitas pengguna berhasil diekspor');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error) || 'Gagal mengekspor laporan aktivitas pengguna');
    },
  });
}
