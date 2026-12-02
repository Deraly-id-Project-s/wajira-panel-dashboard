import type { PaginatedResult, PaginationParams } from './pagination.types';

export type DocumentTemplateLanguageCode = 'id' | 'en' | 'zh' | 'es' | 'ja' | 'hi';

export interface DocumentTemplateSupportedLanguage {
  code: DocumentTemplateLanguageCode | string;
  name: string;
  native_name: string;
  alias?: string;
}

export interface DocumentTemplateSignerLocation {
  x: number;
  y: number;
  width?: number;
  scale?: number;
}

export interface DocumentTemplateSigner {
  id?: number | string;
  document_template_id?: number | string;
  signer_name: string;
  signer_type: string;
  signature?: string | File | null;
  signer_order?: number;
  location?: DocumentTemplateSignerLocation | string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface DocumentTemplateAdditionalContent<TLocation = any> {
  type: 'text' | 'image' | string;
  content: string;
  location: TLocation;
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
  personSigner?: string;
  documentTemplate?: string | null;
  signers?: DocumentTemplateSigner[];
  additional_contents?: DocumentTemplateAdditionalContent[] | null;
  additionalContents?: DocumentTemplateAdditionalContent[] | null;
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
  personSigner?: string | null;
  documentTemplate?: File | null;
  signers?: Array<{
    id?: number | string;
    signer_name: string;
    signer_type: string;
    signer_order?: number;
    signature?: File | string | null;
    location?: DocumentTemplateSignerLocation | string | null;
  }>;
  additional_contents?: string | DocumentTemplateAdditionalContent[];
}

export interface DocumentTemplateListParams extends PaginationParams {
  search?: string;
  is_default?: boolean | string;
}

export type DocumentTemplateListResponse = PaginatedResult<DocumentTemplate>;
