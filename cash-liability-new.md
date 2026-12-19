# Cash Liability API Documentation (Next.js Frontend Guide)

> **Target Audience**: Next.js (App Router / Pages Router) Frontend & AI Integration  
> **Base Path**: `/wapi/finance`  
> **Auth**: Bearer Token + `feature:daily-cash-transactions`  
> **Permissions**: `finance:list`, `finance:create`, `finance:edit`, `finance:delete`

---

## 1. Architecture & Business Rules

1. **Two Ways to Create a Liability (`source_by`)**:
   - **Manual Entry (`source_by = 'manual'`)** (`POST /wapi/finance/cash-liability`): Admin creates a `CashLiability` directly with `date`, `description`, `amount`, and optional `due_date` (`cash_flow_id` is `null`).
   - **Via CashFlow (`source_by = 'system'`)** (`POST /wapi/finance/cash-flow` or `PUT /wapi/finance/cash-flow/{id}` with `has_liability = true`): Backend automatically creates/updates the linked `CashLiability` with `source_by = 'system'` using `cashFlow.date`, `cashFlow.note`, and the sum of `cash_flow_cashes`.
2. **Principal Nominal Resolution**:
   - `principal_amount` uses `cash_liabilities.amount` when `> 0`, falling back to `cash_flow -> cash_flow_cashes` sum if `amount <= 0` and `cash_flow_id` is set.
3. **Liability Payment (`POST /wapi/finance/cash-flow`)**:
   - Set `flow_type: "liability_payment"` and `cash_liability_id: <id>`.
   - `has_liability = true` and `due_date` are **prohibited** (`422` if sent).
   - **Currency Validation**:
     - If the `CashLiability` is linked to a `CashFlow` (`cash_flow_id != null`), every `cash_id` in `cash_flow_cashes` **must** match the reference `CashFlow`'s `cash.currency_type` (`idr` or `usd`).
     - If the `CashLiability` was created **manually** (`cash_flow_id == null`), currency matching validation is skipped.
4. **Payable vs Receivable (`liability_type`)**:
   - Stored directly in `cash_liabilities.liability_type` (`'payable' | 'receivable'`).
   - When generated via `CashFlow`: `cashFlow.transaction_type === 'debet'` → `'payable'`; `cashFlow.transaction_type === 'credit'` → `'receivable'`.
   - When created manually (`POST /wapi/finance/cash-liability`): pass `liability_type: 'payable' | 'receivable'` (defaults to `'payable'`).

---

## 2. Endpoints (`CashLiabilityController`)

| Method | Endpoint | Action | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/wapi/finance/cash-liability` | `index` | Paginated list (optimized column projection, no nested `cash_flow_cashes`). |
| `POST` | `/wapi/finance/cash-liability` | `store` | Create a manual `CashLiability` (or link to an existing `cash_flow_id`). |
| `GET` | `/wapi/finance/cash-liability/{id}` | `show` | Detail with `cash_flow` and `payment_cash_flows`. |
| `PUT` | `/wapi/finance/cash-liability/{id}` | `update` | Update `date`, `description`, `amount`, or `due_date`. |
| `DELETE` | `/wapi/finance/cash-liability/{id}` | `destroy` | Delete a `CashLiability` (rejected `422` if payment cash flows exist). |

### Query Parameters (`GET /wapi/finance/cash-liability`)

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `company_id` | `number` | From `company-id` / `X-Company-ID` header | Filter directly by `cash_liabilities.company_id`. |
| `liability_type` | `'payable' \| 'receivable'` | - | Filter directly by `cash_liabilities.liability_type` (alias `transaction_type` also accepted). |
| `transaction_type` | `'payable' \| 'receivable'` | - | Alias for `liability_type`. |
| `source_by` | `'system' \| 'manual'` | - | Filter by liability origin (`system` = generated via CashFlow, `manual` = created manually). |
| `is_paid` | `boolean \| 0 \| 1 \| 'true' \| 'false'` | - | Filter by paid status. |
| `search` | `string` | - | Search across `cash_liabilities.code`, `description`, `cashFlow.code`, `cashFlow.note`. |
| `start_date` / `end_date` | `string (YYYY-MM-DD)` | - | Matches `date` or `due_date` between range. |
| `per_page` | `number` | `10` | Max `100`. |
| `page` | `number` | `1` | Page number. |

---

## 3. Request Payloads

### A. Create Manual Liability (`POST /wapi/finance/cash-liability`)

```json
{
  "company_id": 1,
  "liability_type": "payable",
  "date": "2026-12-18",
  "description": "Hutang operasional manual",
  "amount": 15000000,
  "due_date": "2026-12-31"
}
```

### B. Update Liability (`PUT /wapi/finance/cash-liability/{id}`)

```json
{
  "date": "2026-12-18",
  "description": "Revisi keterangan hutang",
  "amount": 17500000,
  "due_date": "2027-01-15"
}
```

### C. Pay Liability via CashFlow (`POST /wapi/finance/cash-flow`)

```json
{
  "company_id": 1,
  "transaction_of": "other",
  "flow_type": "liability_payment",
  "cash_liability_id": 1,
  "date": "2026-12-19",
  "note": "Pembayaran cicilan hutang",
  "cash_flow_cashes": [
    {
      "cash_id": 2,
      "amount": 5000000,
      "amount_original": 5000000,
      "type": "credit"
    }
  ]
}
```

---

## 4. TypeScript Interfaces & Next.js Fetch Helpers

```ts
export type CashLiabilityTransactionType = 'payable' | 'receivable';
export type CashLiabilitySourceBy = 'system' | 'manual';

export interface CashLiabilitySummaryCashFlow {
  id: number;
  uuid: string;
  company_id: number;
  code: string;
  transaction_type: 'debet' | 'credit';
  date: string;
  note: string | null;
  is_paid: boolean;
}

export interface CashLiabilityItem {
  id: number;
  uuid: string;
  company_id: number | null;
  code: string;
  source_by: CashLiabilitySourceBy;
  liability_type: CashLiabilityTransactionType;
  cash_flow_id: number | null;
  last_payment_at: string | null;
  date: string | null;
  description: string | null;
  amount: number;
  due_date: string | null;
  is_paid: boolean;
  created_at: string;
  transaction_type: CashLiabilityTransactionType;
  principal_amount: number;
  total_paid: number;
  remaining_amount: number;
  paid_percentage: number;
  cash_flow?: CashLiabilitySummaryCashFlow | null;
}

export interface CreateCashLiabilityPayload {
  company_id?: number;
  cash_flow_id?: number | null;
  liability_type?: CashLiabilityTransactionType;
  date: string;
  description?: string | null;
  amount: number;
  due_date?: string | null;
}

export async function fetchCashLiabilities(
  token: string,
  params: {
    company_id?: number;
    liability_type?: CashLiabilityTransactionType;
    transaction_type?: CashLiabilityTransactionType;
    source_by?: CashLiabilitySourceBy;
    is_paid?: boolean;
    search?: string;
    start_date?: string;
    end_date?: string;
    page?: number;
    per_page?: number;
  } = {}
) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });

  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/wapi/finance/cash-liability?${sp.toString()}`,
    {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      cache: 'no-store',
    }
  );
  if (!res.ok) throw new Error(`Failed to fetch cash liabilities: ${res.status}`);
  return res.json();
}

export async function createCashLiability(
  token: string,
  payload: CreateCashLiabilityPayload
) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/wapi/finance/cash-liability`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to create cash liability: ${res.status}`);
  return res.json();
}
```

---

## 5. Detail Endpoint (`GET /wapi/finance/cash-liability/{id}`)

- Accepts either numeric `id` or `uuid`.
- Optional company scoping via `company-id` / `X-Company-ID` header or `company_id` query parameter.
- Stabilized for both `source_by = 'manual'` (`cash_flow: null`) and `source_by = 'system'` (falls back `date` / `description` from `cash_flow` if empty).
- Includes `company`, `cash_flow`, `payment_count`, and `payment_cash_flows` (each with a precomputed `nominal` field).

### Sample Detail Response (`200 OK`)

```json
{
  "status": true,
  "message": "Cash liability retrieved successfully",
  "data": {
    "id": 1,
    "uuid": "550e8400-e29b-41d4-a716-446655440000",
    "company_id": 1,
    "code": "CL-20261218-0001",
    "source_by": "manual",
    "liability_type": "payable",
    "transaction_type": "payable",
    "cash_flow_id": null,
    "date": "2026-12-18",
    "description": "Hutang operasional manual",
    "amount": 15000000,
    "due_date": "2026-12-31",
    "last_payment_at": "2026-12-19",
    "principal_amount": 15000000,
    "total_paid": 5000000,
    "remaining_amount": 10000000,
    "is_paid": false,
    "paid_percentage": 33.33,
    "payment_count": 1,
    "company": {
      "id": 1,
      "uuid": "...",
      "code": "1",
      "slug": "wajira-morindo"
    },
    "cash_flow": null,
    "payment_cash_flows": [
      {
        "id": 12,
        "code": "TRX2026121900001",
        "flow_type": "liability_payment",
        "date": "2026-12-19",
        "note": "Cicilan 1",
        "nominal": 5000000,
        "is_paid": true,
        "cash_flow_cashes": []
      }
    ]
  }
}
```
