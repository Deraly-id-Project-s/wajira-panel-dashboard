import type {
  DocumentTemplate,
  DocumentTemplateLanguageCode,
  DocumentTemplateListParams,
  DocumentTemplateListResponse,
  DocumentTemplatePayload,
  DocumentTemplateSignerLocation,
  DocumentTemplateSupportedLanguage,
} from '@/@types/document-template.types';
import { apiClient } from '@/lib/api/client';
import { buildLaravelPaginationQuery } from '@/lib/api/pagination';
import { ApiResponseError, ensureSuccess, LaravelApiResponse, toPaginatedResult } from '@/lib/api/response';

const basePath = '/wapi/other/document-template';

export const DOCUMENT_TEMPLATE_LANGUAGE_OPTIONS: {
  code: DocumentTemplateLanguageCode;
  label: string;
  flag: string;
  nativeName: string;
}[] = [
  { code: 'id', label: 'Bahasa Indonesia', flag: '🇮🇩', nativeName: 'Bahasa Indonesia' },
  { code: 'en', label: 'English', flag: '🇬🇧', nativeName: 'English' },
  { code: 'zh', label: 'Chinese (中文)', flag: '🇨🇳', nativeName: '中文 (Zhōngwén)' },
  { code: 'es', label: 'Spanish (Español)', flag: '🇪🇸', nativeName: 'Español' },
  { code: 'ja', label: 'Japanese (日本語)', flag: '🇯🇵', nativeName: '日本語' },
  { code: 'hi', label: 'Hindi (हिन्दी)', flag: '🇮🇳', nativeName: 'हिन्दी' },
];

export const SUPPORTED_DOCUMENT_TEMPLATE_LANGUAGES: DocumentTemplateSupportedLanguage[] = [
  { code: 'id', name: 'Indonesian', native_name: 'Bahasa Indonesia', alias: 'id' },
  { code: 'en', name: 'English', native_name: 'English', alias: 'en' },
  { code: 'zh', name: 'Chinese', native_name: '中文 (Zhōngwén)', alias: 'cn' },
  { code: 'es', name: 'Spanish', native_name: 'Español', alias: 'esp' },
  { code: 'ja', name: 'Japanese', native_name: '日本語 (Nihongo)', alias: 'jpn' },
  { code: 'hi', name: 'Hindi', native_name: 'हिन्दी (Hindi / Indian)', alias: 'ind' },
];

export const normalizeMultilingualField = (val: any): Record<string, string> => {
  if (!val) return {};
  if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
    return val;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        // Fallback to plain string below
      }
    }
    return { id: val };
  }
  return {};
};

export const getLocalizedContent = (
  field: string | Record<string, string> | undefined | null,
  lang: string = 'id',
  fallbackLang: string = 'id'
): string => {
  if (!field) return '';
  if (typeof field === 'string') {
    const trimmed = field.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed === 'object' && parsed !== null) {
          return parsed[lang] || parsed[fallbackLang] || Object.values(parsed)[0] || '';
        }
      } catch {
        return field;
      }
    }
    return field;
  }
  if (typeof field === 'object' && field !== null) {
    if (field[lang]) return field[lang];
    if (field[fallbackLang]) return field[fallbackLang];
    const firstVal = Object.values(field)[0];
    return typeof firstVal === 'string' ? firstVal : '';
  }
  return '';
};

export const getAvailableLanguages = (
  template: DocumentTemplate | null | undefined
): string[] => {
  if (!template) return [];
  const langs = new Set<string>();
  const addFromMap = (m: any) => {
    if (m && typeof m === 'object' && !Array.isArray(m)) {
      Object.entries(m).forEach(([k, v]) => {
        if (typeof v === 'string' && v.trim()) langs.add(k);
      });
    }
  };
  addFromMap(template.subject);
  addFromMap(template.headerInformation);
  addFromMap(template.footerInformation);
  return Array.from(langs);
};

export const parseSignerLocation = (
  location: unknown,
  index: number = 0
): Required<DocumentTemplateSignerLocation> => {
  const fallback: Required<DocumentTemplateSignerLocation> = {
    x: index === 0 ? 520 : 80 + index * 210,
    y: 920,
    width: 190,
    scale: 1,
  };

  if (!location) return fallback;

  let parsed: unknown = location;
  if (typeof location === 'string') {
    const trimmed = location.trim();
    if (!trimmed) return fallback;

    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        return fallback;
      }
    } else if (/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(trimmed)) {
      const [rawX, rawY] = trimmed.split(',').map((v) => Number(v.trim()));
      return {
        ...fallback,
        x: Number.isFinite(rawX) ? rawX : fallback.x,
        y: Number.isFinite(rawY) ? rawY : fallback.y,
      };
    } else {
      return fallback;
    }
  }

  if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
    const obj = parsed as Record<string, unknown>;
    const toNum = (val: unknown, def: number) => {
      const n = typeof val === 'number' ? val : Number(val);
      return Number.isFinite(n) ? n : def;
    };
    return {
      x: toNum(obj.x, fallback.x),
      y: toNum(obj.y, fallback.y),
      width: toNum(obj.width, fallback.width),
      scale: toNum(obj.scale, fallback.scale),
    };
  }

  return fallback;
};

export const mapDocumentTemplate = (item: any): DocumentTemplate => {
  const signers = Array.isArray(item.signers)
    ? item.signers.map((s: any) => ({
        id: s.id,
        document_template_id: s.document_template_id,
        signer_name: s.signer_name ?? '',
        signer_type: s.signer_type ?? '',
        signature: s.signature ?? null,
        signer_order: s.signer_order ?? 1,
        location: s.location ?? null,
        createdAt: s.created_at ?? s.createdAt,
        updatedAt: s.updated_at ?? s.updatedAt,
      }))
    : [];

  const rawAdditional = item.additional_contents ?? item.additionalContents;
  let additionalContents = null;
  if (Array.isArray(rawAdditional)) {
    additionalContents = rawAdditional;
  } else if (typeof rawAdditional === 'string') {
    try {
      const parsed = JSON.parse(rawAdditional);
      if (Array.isArray(parsed)) additionalContents = parsed;
    } catch {
      // ignore
    }
  }

  return {
    id: item.id ?? item.uuid,
    uuid: item.uuid,
    name: item.name ?? '',
    isLock: Boolean(item.is_lock ?? item.isLock ?? false),
    isDefault: Boolean(item.is_default ?? item.isDefault ?? false),
    subject: normalizeMultilingualField(item.subject),
    headerInformation: normalizeMultilingualField(item.header_information ?? item.headerInformation),
    footerInformation: normalizeMultilingualField(item.footer_information ?? item.footerInformation),
    tableColor: item.table_color ?? item.tableColor ?? '#1f4163',
    personSignature: item.person_signature ?? item.personSignature ?? (signers[0]?.signature ? String(signers[0].signature) : null),
    personSigner: item.person_signer ?? item.personSigner ?? (signers[0]?.signer_name ?? ''),
    documentTemplate: item.document_template ?? item.documentTemplate ?? null,
    signers,
    additional_contents: additionalContents,
    additionalContents,
    createdAt: item.created_at ?? item.createdAt,
    updatedAt: item.updated_at ?? item.updatedAt,
  };
};

export const getDocumentTemplateLanguages = async (): Promise<DocumentTemplateSupportedLanguage[]> => {
  try {
    const response = await apiClient.get<LaravelApiResponse<DocumentTemplateSupportedLanguage[]>>(
      `${basePath}/languages`
    );
    const data = ensureSuccess(response.data) as DocumentTemplateSupportedLanguage[] | { data?: DocumentTemplateSupportedLanguage[] };
    return Array.isArray(data) ? data : (data?.data ?? SUPPORTED_DOCUMENT_TEMPLATE_LANGUAGES);
  } catch {
    return SUPPORTED_DOCUMENT_TEMPLATE_LANGUAGES;
  }
};

export const getDocumentTemplates = async (params: DocumentTemplateListParams): Promise<DocumentTemplateListResponse> => {
  const query: Record<string, any> = {
    ...buildLaravelPaginationQuery(params),
    is_default: typeof params.is_default !== 'undefined' ? params.is_default : undefined,
  };

  const response = await apiClient.get<LaravelApiResponse<any>>(basePath, {
    params: query,
  });
  const data = ensureSuccess(response.data);
  const pagination = data?.data ? data : { ...data, data: data ?? [] };
  return toPaginatedResult(pagination, mapDocumentTemplate);
};

export const getDocumentTemplateById = async (id: string | number): Promise<DocumentTemplate> => {
  const response = await apiClient.get<LaravelApiResponse<any>>(`${basePath}/${id}`);
  return mapDocumentTemplate(ensureSuccess(response.data));
};

const serializeMultilingual = (val: string | Record<string, string>): string => {
  if (typeof val === 'object' && val !== null) {
    return JSON.stringify(val);
  }
  return String(val || '');
};

const toFormData = (payload: DocumentTemplatePayload, method?: 'PUT') => {
  const body = new FormData();
  if (method) body.append('_method', method);
  body.append('name', payload.name);
  if (typeof payload.is_default !== 'undefined') {
    body.append('is_default', payload.is_default ? '1' : '0');
  }
  body.append('subject', serializeMultilingual(payload.subject));
  body.append('header_information', serializeMultilingual(payload.headerInformation));
  body.append('footer_information', serializeMultilingual(payload.footerInformation));
  body.append('table_color', payload.tableColor);
  if (payload.personSignature) body.append('person_signature', payload.personSignature);
  if (payload.personSigner) body.append('person_signer', payload.personSigner);
  if (payload.documentTemplate) body.append('document_template', payload.documentTemplate);

  if (Array.isArray(payload.signers) && payload.signers.length > 0) {
    payload.signers.forEach((signer, index) => {
      if (signer.id) {
        body.append(`signers[${index}][id]`, String(signer.id));
      }
      body.append(`signers[${index}][signer_name]`, signer.signer_name ?? '');
      body.append(`signers[${index}][signer_type]`, signer.signer_type ?? '');
      body.append(`signers[${index}][signer_order]`, String(signer.signer_order ?? index + 1));
      body.append(
        `signers[${index}][signature]`,
        signer.signature instanceof File ? signer.signature : ''
      );
      if (typeof signer.location !== 'undefined' && signer.location !== null) {
        const serializedLocation =
          typeof signer.location === 'string'
            ? signer.location
            : JSON.stringify(signer.location);
        body.append(`signers[${index}][location]`, serializedLocation);
      }
    });
  }

  if (payload.additional_contents) {
    const serializedAdditional =
      typeof payload.additional_contents === 'string'
        ? payload.additional_contents
        : JSON.stringify(payload.additional_contents);
    body.append('additional_contents', serializedAdditional);
  }

  return body;
};

const assertSuccess = (payload: LaravelApiResponse<any>, fallback: string) => {
  if (!payload.status) throw new ApiResponseError(payload.message ?? fallback);
  return payload.data;
};

export const createDocumentTemplate = async (payload: DocumentTemplatePayload) => {
  const response = await apiClient.post<LaravelApiResponse<any>>(basePath, toFormData(payload), {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return mapDocumentTemplate(assertSuccess(response.data, 'Gagal menambahkan dokumen template'));
};

export const updateDocumentTemplate = async (id: string | number, payload: DocumentTemplatePayload) => {
  const response = await apiClient.post<LaravelApiResponse<any>>(`${basePath}/${id}`, toFormData(payload, 'PUT'), {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return mapDocumentTemplate(assertSuccess(response.data, 'Gagal mengubah dokumen template'));
};

export const deleteDocumentTemplate = async (id: string | number) => {
  const response = await apiClient.delete<LaravelApiResponse<any>>(`${basePath}/${id}`);
  assertSuccess(response.data, 'Gagal menghapus dokumen template');
};
