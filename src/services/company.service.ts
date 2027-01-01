import { apiClient } from '@/lib/api/client';
import { LaravelApiResponse, ensureSuccess } from '@/lib/api/response';
import { getParsedImageUrl } from '@/lib/utils/image';

export interface CompanyModule {
  id: number;
  name: string;
  slug?: string;
  description?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface CompanyPreferenceSummary {
  id?: number;
  company_id?: number;
  logo_path?: string | null;
  logo_dark_path?: string | null;
  app_name?: string | null;
  legal_name?: string | null;
  tagline?: string | null;
  primary_color?: string | null;
  secondary_color?: string | null;
  accent_color?: string | null;
  background_color?: string | null;
  text_color?: string | null;
  sidebar_color?: string | null;
  topbar_color?: string | null;
  sidebar_opacity?: number | string | null;
  topbar_opacity?: number | string | null;
  theme_mode?: string | null;
}

export interface Company {
  id: number;
  uuid?: string;
  name: string;
  slug: string;
  code?: string;
  description?: string | null;
  type?: string;
  logo_url?: string | null;
  company_preference?: CompanyPreferenceSummary | null;
  created_at?: string | null;
  updated_at?: string | null;
  modules?: CompanyModule[];
}

type CompanyListApiResponse = LaravelApiResponse<Company[] | Company>;

interface FetchUserCompaniesOptions {
  forceRefresh?: boolean;
}

export async function fetchUserCompanies(options: FetchUserCompaniesOptions = {}): Promise<Company[]> {
  const CACHE_KEY = 'user_companies_v3';

  if (!options.forceRefresh && typeof window !== 'undefined') {
    localStorage.removeItem('user_companies');
    localStorage.removeItem('user_companies_v2');
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (err) {
        console.warn('[CompanyService] Failed to parse cached companies:', err);
      }
    }
  }

  const response = await apiClient.get<CompanyListApiResponse>('/wapi/global/company');
  const data = ensureSuccess(response.data);
  const rawList = Array.isArray(data) ? data : data ? [data] : [];
  const list = rawList.map((company) => ({
    ...company,
    logo_url:
      getParsedImageUrl(company.company_preference?.logo_path || company.logo_url) ||
      null,
    name:
      company.name ||
      company.company_preference?.legal_name ||
      company.description ||
      company.slug,
  }));

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(list));
    } catch (err) {
      console.warn('[CompanyService] Failed to save companies to localStorage:', err);
    }
  }

  return list;
}

export function clearCachedUserCompanies(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('user_companies');
    localStorage.removeItem('user_companies_v2');
    localStorage.removeItem('user_companies_v3');
  }
}

export async function fetchCompanyDetail(slug: string): Promise<Company> {
  const response = await apiClient.get<LaravelApiResponse<Company>>(`/wapi/global/company/${slug}`);
  const data = ensureSuccess(response.data);
  return data;
}

export interface PublicCompanyPreference extends CompanyPreferenceSummary {
  domain?: string | null;
  domains?: string[] | null;
  description?: string | null;
  logo_url?: string | null;
  logo_dark_url?: string | null;
  landing_background_path?: string | null;
  landing_background_url?: string | null;
  landing_title?: string | null;
  landing_subtitle?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  city?: string | null;
  province?: string | null;
  meta_title?: string | null;
  meta_description?: string | null;
  maintenance_mode?: boolean;
  maintenance_message?: string | null;
  company?: {
    id: number;
    uuid?: string;
    slug: string;
    code?: string;
    description?: string | null;
    type?: string | null;
  } | null;
}

export async function fetchCompanyPreferenceByDomain(domain?: string): Promise<PublicCompanyPreference | null> {
  try {
    const response = await apiClient.get<LaravelApiResponse<PublicCompanyPreference | null>>(
      '/wapi/global/company-preference/by-domain',
      {
        params: domain ? { domain } : undefined,
      },
    );
    return ensureSuccess(response.data) ?? null;
  } catch (err) {
    console.warn('[CompanyService] Failed to fetch company preference by domain:', err);
    return null;
  }
}
