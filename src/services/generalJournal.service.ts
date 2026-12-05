import type {
  GeneralJournal,
  GeneralJournalFilterParams,
  GeneralJournalPayload,
  GeneralJournalBillingPayment,
  GeneralJournalBillingPaymentPayload,
  GeneralJournalBillingPaymentUpdatePayload,
} from '@/@types/general-journal.types';
import type { PaginationMeta } from '@/@types/pagination.types';
import { apiClient } from '@/lib/api/client';
import { ensureSuccess, mapLaravelPaginationMeta, type LaravelApiResponse } from '@/lib/api/response';

const BASE_PATH = '/wapi/finance/general-journal';
const BILLING_PAYMENT_BASE_PATH = '/wapi/finance/general-journal-payment';
const BILLING_PAYMENT_LEGACY_PATH = '/wapi/finance/general-journal-billing-payment';

export interface GeneralJournalListResult {
  data: GeneralJournal[];
  meta: PaginationMeta;
}

const buildJournalFormData = (payload: GeneralJournalPayload, isUpdate = false): FormData => {
  const formData = new FormData();
  if (isUpdate) {
    formData.append('_method', 'PUT');
  }

  formData.append('company_id', String(payload.company_id));
  formData.append('date', payload.date);
  if (payload.note) formData.append('note', payload.note);

  if (payload.is_paid !== undefined) {
    formData.append('is_paid', payload.is_paid ? 'true' : 'false');
  }

  if (payload.payment_proof instanceof File) {
    formData.append('payment_proof', payload.payment_proof);
  }

  if (payload.payments && payload.payments.length > 0) {
    payload.payments.forEach((payment, pIndex) => {
      if (payment.id) formData.append(`payments[${pIndex}][id]`, String(payment.id));
      formData.append(`payments[${pIndex}][account_id]`, String(payment.account_id));
      if (payment.type) formData.append(`payments[${pIndex}][type]`, payment.type);
      formData.append(`payments[${pIndex}][amount]`, String(payment.amount));
      if (payment.note) formData.append(`payments[${pIndex}][note]`, payment.note);
    });
  }

  return formData;
};

export const fetchGeneralJournals = async (
  params: GeneralJournalFilterParams = {},
): Promise<GeneralJournalListResult> => {
  const queryParams = Object.entries(params).reduce<Record<string, unknown>>((acc, [key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      acc[key] = value;
    }
    return acc;
  }, {});

  const response = await apiClient.get<LaravelApiResponse<{ data: GeneralJournal[]; current_page: number; per_page: number; total: number; last_page: number }>>(
    BASE_PATH,
    { params: queryParams },
  );

  const payload = ensureSuccess(response.data);
  return {
    data: payload.data ?? [],
    meta: mapLaravelPaginationMeta(payload),
  };
};

export const fetchGeneralJournalDetail = async (id: number | string): Promise<GeneralJournal> => {
  const response = await apiClient.get<LaravelApiResponse<GeneralJournal>>(`${BASE_PATH}/${id}`);
  return ensureSuccess(response.data);
};

export const createGeneralJournal = async (payload: GeneralJournalPayload): Promise<GeneralJournal> => {
  if (payload.payment_proof instanceof File) {
    const formData = buildJournalFormData(payload, false);
    const response = await apiClient.post<LaravelApiResponse<GeneralJournal>>(BASE_PATH, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return ensureSuccess(response.data);
  }

  const jsonBody = {
    company_id: payload.company_id,
    date: payload.date,
    note: payload.note || null,
    ...(payload.is_paid !== undefined ? { is_paid: payload.is_paid } : {}),
    ...(payload.payments ? { payments: payload.payments } : {}),
  };

  const response = await apiClient.post<LaravelApiResponse<GeneralJournal>>(BASE_PATH, jsonBody);
  return ensureSuccess(response.data);
};

export const updateGeneralJournal = async (
  id: number | string,
  payload: GeneralJournalPayload,
): Promise<GeneralJournal> => {
  if (payload.payment_proof instanceof File) {
    const formData = buildJournalFormData(payload, true);
    const response = await apiClient.post<LaravelApiResponse<GeneralJournal>>(`${BASE_PATH}/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return ensureSuccess(response.data);
  }

  const jsonBody = {
    company_id: payload.company_id,
    date: payload.date,
    note: payload.note || null,
    ...(payload.is_paid !== undefined ? { is_paid: payload.is_paid } : {}),
    ...(payload.payments ? { payments: payload.payments } : {}),
  };

  const response = await apiClient.put<LaravelApiResponse<GeneralJournal>>(`${BASE_PATH}/${id}`, jsonBody);
  return ensureSuccess(response.data);
};

export const toggleGeneralJournalPaidStatus = async ({
  id,
  isPaid,
}: {
  id: number | string;
  isPaid: boolean;
}): Promise<GeneralJournal> => {
  try {
    const response = await apiClient.put<LaravelApiResponse<GeneralJournal>>(`${BASE_PATH}/${id}/paid-status`, {
      is_paid: isPaid,
    });
    return ensureSuccess(response.data);
  } catch (error: any) {
    if (error?.statusCode === 404 || error?.response?.status === 404) {
      const response = await apiClient.put<LaravelApiResponse<GeneralJournal>>(`/wapi/general-journal/${id}/paid-status`, {
        is_paid: isPaid,
      });
      return ensureSuccess(response.data);
    }
    throw error;
  }
};

export const deleteGeneralJournal = async (id: number | string): Promise<void> => {
  const response = await apiClient.delete<LaravelApiResponse<null>>(`${BASE_PATH}/${id}`);
  ensureSuccess(response.data);
};

// ==========================================
// Billing Payments Services
// ==========================================

export const createGeneralJournalBillingPayment = async (
  payload: GeneralJournalBillingPaymentPayload,
): Promise<GeneralJournalBillingPayment> => {
  const type = payload.type || 'debit';
  const generalJournalId = payload.general_journal_id ?? payload.general_journal_billing_id;

  if (payload.transaction_proof instanceof File) {
    const formData = new FormData();
    if (generalJournalId != null) {
      formData.append('general_journal_id', String(generalJournalId));
    }
    formData.append('account_id', String(payload.account_id));
    formData.append('type', type);
    formData.append('amount', String(payload.amount));
    if (payload.note) formData.append('note', payload.note);
    formData.append('transaction_proof', payload.transaction_proof);

    try {
      const response = await apiClient.post<LaravelApiResponse<GeneralJournalBillingPayment>>(
        BILLING_PAYMENT_BASE_PATH,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      return ensureSuccess(response.data);
    } catch (error: any) {
      if (error?.statusCode === 404 || error?.response?.status === 404) {
        const response = await apiClient.post<LaravelApiResponse<GeneralJournalBillingPayment>>(
          BILLING_PAYMENT_LEGACY_PATH,
          formData,
          { headers: { 'Content-Type': 'multipart/form-data' } },
        );
        return ensureSuccess(response.data);
      }
      throw error;
    }
  }

  const jsonBody = {
    general_journal_id: generalJournalId,
    account_id: payload.account_id,
    type,
    amount: payload.amount,
    note: payload.note ?? null,
  };

  try {
    const response = await apiClient.post<LaravelApiResponse<GeneralJournalBillingPayment>>(
      BILLING_PAYMENT_BASE_PATH,
      jsonBody,
    );
    return ensureSuccess(response.data);
  } catch (error: any) {
    if (error?.statusCode === 404 || error?.response?.status === 404) {
      const response = await apiClient.post<LaravelApiResponse<GeneralJournalBillingPayment>>(
        BILLING_PAYMENT_LEGACY_PATH,
        jsonBody,
      );
      return ensureSuccess(response.data);
    }
    throw error;
  }
};

export const updateGeneralJournalBillingPayment = async (
  id: number | string,
  payload: GeneralJournalBillingPaymentUpdatePayload,
): Promise<GeneralJournalBillingPayment> => {
  if (payload.transaction_proof instanceof File) {
    const formData = new FormData();
    formData.append('_method', 'PUT');
    if (payload.account_id !== undefined) formData.append('account_id', String(payload.account_id));
    if (payload.type !== undefined) formData.append('type', payload.type);
    if (payload.amount !== undefined) formData.append('amount', String(payload.amount));
    if (payload.note !== undefined && payload.note !== null) formData.append('note', payload.note);
    formData.append('transaction_proof', payload.transaction_proof);

    try {
      const response = await apiClient.post<LaravelApiResponse<GeneralJournalBillingPayment>>(
        `${BILLING_PAYMENT_BASE_PATH}/${id}`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      return ensureSuccess(response.data);
    } catch (error: any) {
      if (error?.statusCode === 404 || error?.response?.status === 404) {
        const response = await apiClient.post<LaravelApiResponse<GeneralJournalBillingPayment>>(
          `${BILLING_PAYMENT_LEGACY_PATH}/${id}`,
          formData,
          { headers: { 'Content-Type': 'multipart/form-data' } },
        );
        return ensureSuccess(response.data);
      }
      throw error;
    }
  }

  const jsonBody: Record<string, unknown> = {};
  if (payload.account_id !== undefined) jsonBody.account_id = payload.account_id;
  if (payload.type !== undefined) jsonBody.type = payload.type;
  if (payload.amount !== undefined) jsonBody.amount = payload.amount;
  if (payload.note !== undefined) jsonBody.note = payload.note;

  try {
    const response = await apiClient.put<LaravelApiResponse<GeneralJournalBillingPayment>>(
      `${BILLING_PAYMENT_BASE_PATH}/${id}`,
      jsonBody,
    );
    return ensureSuccess(response.data);
  } catch (error: any) {
    if (error?.statusCode === 404 || error?.response?.status === 404) {
      const response = await apiClient.put<LaravelApiResponse<GeneralJournalBillingPayment>>(
        `${BILLING_PAYMENT_LEGACY_PATH}/${id}`,
        jsonBody,
      );
      return ensureSuccess(response.data);
    }
    throw error;
  }
};

export const deleteGeneralJournalBillingPayment = async (id: number | string): Promise<void> => {
  try {
    const response = await apiClient.delete<LaravelApiResponse<null>>(`${BILLING_PAYMENT_BASE_PATH}/${id}`);
    ensureSuccess(response.data);
  } catch (error: any) {
    if (error?.statusCode === 404 || error?.response?.status === 404) {
      const response = await apiClient.delete<LaravelApiResponse<null>>(`${BILLING_PAYMENT_LEGACY_PATH}/${id}`);
      ensureSuccess(response.data);
      return;
    }
    throw error;
  }
};
