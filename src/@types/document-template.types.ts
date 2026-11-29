import type { PaginatedResult, PaginationParams } from './pagination.types';

export type DocumentTemplateLanguageCode = 'id' | 'en' | 'zh' | 'es' | 'ja' | 'hi';

export interface DocumentTemplateSupportedLanguage {
  code: DocumentTemplateLanguageCode | string;
  name: string;
  native_name: string;
  alias?: string;
}

export interface DocumentTemplate {
  id: string | number;
  uuid?: string;
  name: string;
  isLock?: boolean;
  isDefault?: boolean;
  subject: Record<string, string>;
  headerInformation: Record<string, string>;
  footerInformation: Record<string, string>;
  tableColor: string;
  personSignature?: string | null;
  personSigner: string;
  documentTemplate?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface DocumentTemplatePayload {
  name: string;
  is_default?: boolean;
  subject: string | Record<string, string>;
  headerInformation: string | Record<string, string>;
  footerInformation: string | Record<string, string>;
  tableColor: string;
  personSignature?: File | null;
  personSigner: string;
  documentTemplate?: File | null;
}

export interface DocumentTemplateListParams extends PaginationParams {
  search?: string;
  is_default?: boolean | string;
}

export type DocumentTemplateListResponse = PaginatedResult<DocumentTemplate>;
