import { apiClient } from '@/lib/api/client';
import { ensureSuccess, type LaravelApiResponse } from '@/lib/api/response';
import type { PublicCompanyPreference } from '@/services/company.service';

export interface CompanyPreferenceFormPayload {
  app_name?: string;
  legal_name?: string;
  tagline?: string;
  description?: string;
  primary_color?: string;
  secondary_color?: string;
  accent_color?: string;
  background_color?: string;
  text_color?: string;
  sidebar_color?: string;
  topbar_color?: string;
  sidebar_opacity?: number;
  topbar_opacity?: number;
  email?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  city?: string;
  province?: string;
  maintenance_mode?: boolean;
  maintenance_message?: string;
  logo?: File | null;
  landing_background?: File | null;
}

export async function getCompanyPreference(companyId: string | number): Promise<PublicCompanyPreference> {
  const response = await apiClient.get<LaravelApiResponse<PublicCompanyPreference>>(
    '/wapi/settings/company-preference',
    { params: { company_id: companyId } },
  );
  return ensureSuccess(response.data);
}

export async function updateCompanyPreference(
  companyId: string | number,
  payload: CompanyPreferenceFormPayload,
): Promise<PublicCompanyPreference> {
  const body = new FormData();
  body.append('_method', 'PUT');
  body.append('company_id', String(companyId));

  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (value instanceof File) {
      body.append(key, value);
      return;
    }
    if (typeof value === 'boolean') {
      body.append(key, value ? '1' : '0');
      return;
    }
    body.append(key, String(value));
  });

  const response = await apiClient.post<LaravelApiResponse<PublicCompanyPreference>>(
    '/wapi/settings/company-preference',
    body,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  );

  return ensureSuccess(response.data);
}
