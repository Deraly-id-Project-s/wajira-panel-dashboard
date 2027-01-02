export type UserRole = 'admin' | 'employee' | string;

export interface UserRoleItem {
  id: number;
  name: string;
  guard_name?: string;
  role_level?: 'tenant' | 'system';
  created_at?: string;
  updated_at?: string;
  users_count?: number;
}

export interface User {
  id: number | string;
  uuid?: string;
  avatar?: string | null;
  name: string;
  email: string;
  username: string;
  firstname?: string | null;
  lastname?: string | null;
  isActive?: boolean | number;
  otpCodeRequired?: boolean;
  otp_code_required?: boolean;
  last_login?: string | null;
  emailVerifiedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  roles?: UserRoleItem[];
  companies?: Array<{ id: number; name: string; slug: string }>;
  company_list?: string;
}

export interface UserListParams {
  role?: string;
}

export interface UserExportParams {
  status?: string;
  company_id?: number | string;
  role?: string;
  search?: string;
  strict?: string;
}

export interface CreateUserRequest {
  name: string;
  email: string;
  username: string;
  firstname?: string;
  lastname?: string;
  avatar?: File | null;
  password?: string;
  password_confirmation?: string;
  roles?: string;
  otp_code_required?: boolean;
}

export interface UpdateUserRequest extends Partial<CreateUserRequest> {
  id: number | string;
}

export interface UserStatusResponse {
  total?: number;
  active?: number;
  inactive?: number;
}
