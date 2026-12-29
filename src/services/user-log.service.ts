import type {
  UserLogItem,
  UserLogReportParams,
  UserLogReportResponse,
} from '@/@types/user-log.types';
import { apiClient } from '@/lib/api/client';
import { ensureSuccess, type LaravelApiResponse, toPaginatedResult } from '@/lib/api/response';

const basePath = '/wapi/report/user-log-report';

const mapUserLogItem = (item: any): UserLogItem => ({
  id: Number(item?.id ?? 0),
  email: item?.email ?? item?.user?.email ?? '-',
  user_id: item?.user_id != null ? Number(item.user_id) : null,
  type: String(item?.type ?? 'system'),
  action: String(item?.action ?? '-'),
  state: String(item?.state ?? 'success'),
  message: String(item?.message ?? '-'),
  created_at: String(item?.created_at ?? ''),
  updated_at: item?.updated_at ? String(item.updated_at) : undefined,
  user: item?.user
    ? {
        id: Number(item.user.id ?? 0),
        uuid: item.user.uuid ? String(item.user.uuid) : undefined,
        name: String(item.user.name ?? '-'),
        username: item.user.username ?? null,
        email: item.user.email ?? null,
      }
    : null,
});

const buildQueryParams = (params: UserLogReportParams) => ({
  page: params.page ?? 1,
  per_page: params.per_page ?? 15,
  search: params.search || undefined,
  user_id: params.user_id || undefined,
  email: params.email || undefined,
  type: params.type && params.type !== 'all' ? params.type : undefined,
  action: params.action && params.action !== 'all' ? params.action : undefined,
  state: params.state && params.state !== 'all' ? params.state : undefined,
  start_date: params.start_date || undefined,
  end_date: params.end_date || undefined,
  sort_by: params.sort_by || 'id',
  sort_order: params.sort_order || 'desc',
});

export const userLogService = {
  async getUserLogReports(params: UserLogReportParams): Promise<UserLogReportResponse> {
    const response = await apiClient.get<LaravelApiResponse<any>>(basePath, {
      params: buildQueryParams(params),
    });
    const payload = ensureSuccess(response.data);
    return toPaginatedResult(payload, mapUserLogItem);
  },

  async getUserLogReportDetail(id: string | number): Promise<UserLogItem> {
    const response = await apiClient.get<LaravelApiResponse<any>>(`${basePath}/${id}`);
    const payload = ensureSuccess(response.data);
    return mapUserLogItem(payload);
  },

  async exportUserLogReports(params: UserLogReportParams): Promise<Blob> {
    const query = buildQueryParams(params);
    const response = await apiClient.get(`${basePath}/export`, {
      params: {
        ...query,
        page: undefined,
        per_page: undefined,
      },
      responseType: 'blob',
    });
    return response.data;
  },
};
