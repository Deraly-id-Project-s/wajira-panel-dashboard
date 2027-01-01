export interface User {
  id: number;
  avatar: string | null;
  is_active: number; // 1 | 0
  name: string;
  email: string;
  username: string;
  firstname: string;
  lastname: string;
  role?: string;
  roles?: {
    id: number;
    name: string;
    guard_name: string;
    role_level?: 'tenant' | 'system';
  }[];
  role_level?: 'tenant' | 'system';
  has_company?: boolean;
  company_notice?: string | null;
  email_verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthData {
  access_token: string;
  token_type: string;
  expires_in: number;
  role_level?: 'tenant' | 'system';
  has_company?: boolean;
  company_notice?: string | null;
  user: User;
}

export interface AuthResponse {
  status: boolean;
  message: string;
  errors: string | null;
  data: AuthData | null;
}

export interface ProfileResponse {
  status: boolean;
  message: string;
  errors: string | null;
  data: User | null;
}

export interface LoginRequest {
  /** backend accepts `login` (email/username) */
  login?: string;
  email?: string; // kept for backward compatibility; mapped to `login` in service
  password?: string;
}

/**
 * Response from proactive token validation endpoint
 * Used in the token check flow to validate if the current token is still valid
 * before it expires or becomes invalid.
 */
export interface CheckTokenResponse {
  status: boolean;
  message: string;
  data: null;
}
