import type { PaginationMeta } from './pagination.types';

export type UserLogType = 'auth' | 'model' | 'system' | string;
export type UserLogAction = 'create' | 'update' | 'delete' | 'login' | 'logout' | string;
export type UserLogState = 'success' | 'soft_deleted' | string;

export interface UserLogUser {
  id: number;
  uuid?: string;
  name: string;
  username?: string | null;
  email?: string | null;
}

export interface UserLogItem {
  id: number;
  email: string;
  user_id?: number | null;
  type: UserLogType;
  action: UserLogAction;
  state: UserLogState;
  message: string;
  created_at: string;
  updated_at?: string;
  user?: UserLogUser | null;
}

export interface UserLogReportParams {
  page?: number;
  per_page?: number;
  search?: string;
  user_id?: number;
  email?: string;
  type?: string;
  action?: string;
  state?: string;
  start_date?: string;
  end_date?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
  company_id?: string | number | null;
}

export interface UserLogReportResponse {
  data: UserLogItem[];
  meta: PaginationMeta;
}
