import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiValidationError } from '@/lib/api/response';
import { handleBackendError } from './errorLibrary';

type BackendErrorResponse = {
  status?: boolean;
  message?: string;
  errors?: Record<string, string[] | string> | string[] | string | null;
};

const fieldLabels: Record<string, string> = {
  company_id: "Company",
  cash_id: "Kas",
  account_id: "Akun",
  amount: "Nominal",
  date: "Tanggal",
  transaction_date: "Tanggal transaksi",
  payment_at: "Tanggal pembayaran",
  paid_date: "Tanggal bayar",
  bill_date: "Tanggal tagihan",
  receipt_date: "Tanggal terima",
  description: "Deskripsi",
  note: "Catatan",
  supplier_id: "Supplier",
  customer_id: "Customer",
  driver_id: "Driver",
  vehicle_fleet_id: "Kendaraan",
  vehicle_equipment_id: "Perlengkapan",
  material_id: "Material",
  qty: "Qty",
  price: "Harga",
  type: "Tipe",
  code: "Kode",
  name: "Nama",
  file: "File",
  invoice_file: "Nota",
  payment_proof: "Bukti pembayaran",
  ditlantas_process_id: "Proses Ditlantas",
  bbn_bill_id: "Tagihan BBN",
  bbn_bill_billing_id: "Billing Tagihan BBN",
  goods_transaction_id: "Transaksi barang",
  goods_transaction_billing_id: "Billing transaksi barang",
  unit_transaction_id: "Transaksi unit",
  unit_transaction_billing_id: "Billing transaksi unit",
  unit_transaction_item_detail_ids: "Unit yang dipilih",
};

const getFieldLabel = (field: string) => {
  return fieldLabels[field] || field.replace(/_/g, " ");
};

export const translateValidationMessage = (message: string, field?: string): string => {
  const label = field ? getFieldLabel(field) : "Data";
  const lowerMessage = message.toLowerCase();

  if (lowerMessage.includes("required")) {
    return `${label} wajib diisi.`;
  }

  if (lowerMessage.includes("must be greater than 0")) {
    return `${label} harus lebih dari 0.`;
  }

  if (lowerMessage.includes("must be a number") || lowerMessage.includes("must be numeric")) {
    return `${label} harus berupa angka.`;
  }

  if (lowerMessage.includes("must be a date")) {
    return `${label} harus berupa tanggal yang valid.`;
  }

  if (lowerMessage.includes("must be a file")) {
    return `${label} harus berupa file.`;
  }

  if (lowerMessage.includes("invalid")) {
    return `${label} tidak valid.`;
  }

  if (lowerMessage.includes("already exists") || lowerMessage.includes("has already been taken")) {
    return `${label} sudah digunakan.`;
  }

  if (lowerMessage.includes("already been processed") || lowerMessage.includes("sudah diproses")) {
    return "Registrasi kendaraan yang dipilih sudah diproses.";
  }

  const lockedBillingMatch = message.match(
    /Cannot (create|update) unit transaction item\. Item nominal \(([^)]+)\) exceeds locked billing grand total \(([^)]+)\)\.?/i,
  );
  if (lockedBillingMatch) {
    const actionLabel = lockedBillingMatch[1].toLowerCase() === 'create' ? 'menambahkan' : 'memperbarui';
    return `Tidak dapat ${actionLabel} item transaksi unit. Nominal item (${lockedBillingMatch[2]}) melebihi grand total tagihan yang dikunci (${lockedBillingMatch[3]}).`;
  }

  return message;
};

export const translateBackendMessage = (message: string, code?: string | number | null): string => {
  return handleBackendError(code, message);
};

export const getApiErrorMessage = (error: unknown): string => {
  if (!error) {
    return "Terjadi kesalahan. Silakan coba lagi.";
  }

  // Handle local application/network error (no response)
  const err = error as {
    response?: {
      status?: number;
      data?: BackendErrorResponse;
    };
    request?: unknown;
    message?: string;
    fieldErrors?: Record<string, string[]> | string;
    details?: Record<string, string[] | string> | string[] | string | null;
    code?: string;
    statusCode?: number;
  };

  // If there's an explicit ApiValidationError instance
  if (error instanceof ApiValidationError && error.fieldErrors) {
    if (typeof error.fieldErrors === 'string') {
      return translateValidationMessage(error.fieldErrors);
    }
    const errorMessages: string[] = [];
    Object.entries(error.fieldErrors).forEach(([field, messages]) => {
      if (Array.isArray(messages)) {
        messages.forEach((msg) => {
          errorMessages.push(translateValidationMessage(msg, field));
        });
      } else {
        errorMessages.push(translateValidationMessage(String(messages), field));
      }
    });
    if (errorMessages.length > 0) {
      return `Data belum valid:\n${errorMessages.map((msg) => `- ${msg}`).join("\n")}`;
    }
  }

  // Check for response status and backend payload
  const statusCode = err?.response?.status || err?.statusCode;
  const responseData = err?.response?.data;
  const backendMessage = responseData?.message || err?.message;
  const backendErrors = responseData?.errors ?? err?.details;
  const errorCode = err?.code || (responseData as any)?.code || (err as any)?.response?.data?.code;

  // Handle Network Error
  if (!err?.response && (err?.request || err?.message) && !err?.statusCode) {
    return "Tidak dapat terhubung ke server. Periksa koneksi internet Anda.";
  }

  if (statusCode && statusCode >= 500) {
    return "Terjadi kesalahan pada server. Silakan coba lagi beberapa saat.";
  }

  if (typeof backendErrors === "string" && backendErrors.trim()) {
    return translateValidationMessage(backendErrors);
  }

  const errorMessages: string[] = [];

  // Parse errors structure from backend
  if (backendErrors) {
    if (Array.isArray(backendErrors)) {
      backendErrors.forEach((item) => {
        errorMessages.push(translateValidationMessage(String(item)));
      });
    } else if (typeof backendErrors === "object") {
      Object.entries(backendErrors).forEach(([field, messages]) => {
        if (Array.isArray(messages)) {
          messages.forEach((msg) => {
            errorMessages.push(translateValidationMessage(String(msg), field));
          });
        } else {
          errorMessages.push(translateValidationMessage(String(messages), field));
        }
      });
    }
  }

  if (errorMessages.length > 0) {
    return `Data belum valid:\n${errorMessages.map((msg) => `- ${msg}`).join("\n")}`;
  }

  if (backendMessage && backendMessage !== "Validation error" && backendMessage !== "Request failed") {
    return translateBackendMessage(backendMessage, errorCode);
  }

  // Handle custom status fallback
  if (statusCode === 401) {
    return "Sesi Anda telah berakhir. Silakan login kembali.";
  }

  if (statusCode === 403) {
    return "Anda tidak memiliki akses untuk melakukan aksi ini.";
  }

  if (statusCode === 404) {
    return "Data yang diminta tidak ditemukan.";
  }

  if (statusCode === 422) {
    return "Data yang dikirim belum valid. Periksa kembali input Anda.";
  }

  // Fallback to error.message if present
  if (err.message && err.message !== "Validation error" && err.message !== "Request failed") {
    return translateBackendMessage(err.message, errorCode);
  }

  return "Terjadi kesalahan. Silakan coba lagi.";
};

const snakeToCamel = (value: string) =>
  value.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());

/**
 * Extract raw backend validation field errors (`errors` dictionary) from various error shapes.
 */
export function extractApiFieldErrors(error: unknown): Record<string, string[]> {
  if (!error) return {};

  if (error instanceof ApiValidationError && error.fieldErrors) {
    return error.fieldErrors;
  }

  const err = error as {
    fieldErrors?: Record<string, string[] | string>;
    details?: Record<string, string[] | string> | string;
    data?: { errors?: Record<string, string[] | string> | null };
    response?: { data?: BackendErrorResponse };
  };

  const candidates = [
    err?.fieldErrors,
    err?.response?.data?.errors,
    err?.data?.errors,
    typeof err?.details === 'object' && err?.details !== null ? err.details : undefined,
  ];

  const normalized: Record<string, string[]> = {};
  for (const candidate of candidates) {
    if (!candidate || Array.isArray(candidate) || typeof candidate !== 'object') continue;
    Object.entries(candidate).forEach(([field, messages]) => {
      const list = Array.isArray(messages)
        ? messages.map((msg) => String(msg)).filter(Boolean)
        : messages
          ? [String(messages)]
          : [];
      if (list.length > 0) {
        normalized[field] = list;
      }
    });
    if (Object.keys(normalized).length > 0) {
      return normalized;
    }
  }

  return normalized;
};

/**
 * Map backend validation field errors onto react-hook-form inputs via `setError`
 * and return a user-friendly summary message for toast display.
 */
export function applyApiFormErrors<TFieldValues extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
  options?: {
    fieldMap?: Record<string, Path<TFieldValues>>;
    knownFields?: readonly string[];
    focusFirstError?: boolean;
  },
): string {
  const fieldErrors = extractApiFieldErrors(error);
  const known = options?.knownFields;
  let focused = false;

  Object.entries(fieldErrors).forEach(([rawField, messages]) => {
    const firstMsg = messages[0];
    if (!firstMsg) return;

    const camelField = snakeToCamel(rawField);
    let targetField: Path<TFieldValues> | undefined = options?.fieldMap?.[rawField];

    if (!targetField) {
      if (known && known.length > 0) {
        if (known.includes(rawField)) {
          targetField = rawField as Path<TFieldValues>;
        } else if (known.includes(camelField)) {
          targetField = camelField as Path<TFieldValues>;
        } else {
          targetField = rawField as Path<TFieldValues>;
        }
      } else {
        targetField = rawField as Path<TFieldValues>;
      }
    }

    const shouldFocus = (options?.focusFirstError ?? true) && !focused;
    setError(
      targetField,
      {
        type: 'server',
        message: firstMsg,
      },
      { shouldFocus },
    );
    focused = true;
  });

  const originalMessages = Object.values(fieldErrors).flat().filter(Boolean);
  if (originalMessages.length > 0) {
    return originalMessages.join(', ');
  }

  const err = error as {
    response?: { data?: BackendErrorResponse };
    message?: string;
  };
  return err?.response?.data?.message || err?.message || getApiErrorMessage(error);
};
