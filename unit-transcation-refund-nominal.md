# Unit Transaction Refund Nominal API Documentation

> **Target Audience**: Next.js / Backend Consumers  
> **Controller**: `App\Http\Controllers\Transaction\UnitTransactionController::getRefundNominal`  
> **Model**: `App\Models\UnitTransaction`  
> **Auth**: Bearer Token + Permission `transaction:list`

---

## 1. Model Changes (`UnitTransaction`)

1. **Removed Methods**:
   - `getBrutoAmountRefund()`
   - `getBrutoAmountReturn()`
2. **New Methods**:
   - `getTotalPaidRefundNominal(): float` — sums `refund_amount` from `unitTransactionRefunds` where `is_paid === true`.
   - `getNetTotal(): float` — returns `getUnitTransactionPriceUsdTotal()` for USD transactions, or `max(0, getBrutoAmount() - getTotalDiscount())` for IDR transactions.
   - `getNetTotalAfterRefund(): float` — returns `max(0, getNetTotal() - getTotalPaidRefundNominal())`.
3. **`UnitTransactionController::show` Additions**:
   - `unit_transaction_refund_total`: `getTotalPaidRefundNominal()`
   - `unit_transaction_total_after_refund`: `getNetTotalAfterRefund()`

---

## 2. Endpoint Specification

```http
GET /wapi/unit-transaction/{id}/refund-nominal
```
*(Also available at `GET /wapi/transaction/unit-transaction/unit-transaction/{id}/refund-nominal`)*

### Path Parameters

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `number` | Yes | `unit_transactions.id` |

---

## 3. Sample Response (`200 OK`)

```json
{
  "status": true,
  "message": "Unit transaction refund nominal retrieved successfully",
  "data": {
    "unit_transaction_id": 1,
    "code": "PBL-WAJ/20261211-14514",
    "type": "purchase",
    "is_usd_transaction": false,
    "bruto_total": 100100000,
    "discount_total": 0,
    "unit_transaction_total": 100100000,
    "refund_total": 20000000,
    "total_after_refund": 80100000
  }
}
```

---

## 4. TypeScript Interface & Fetch Example (Next.js)

```ts
export interface UnitTransactionRefundNominal {
  unit_transaction_id: number;
  code: string;
  type: 'purchase' | 'sales';
  is_usd_transaction: boolean;
  bruto_total: number;
  discount_total: number;
  unit_transaction_total: number;
  refund_total: number;
  total_after_refund: number;
}

export async function fetchUnitTransactionRefundNominal(
  token: string,
  unitTransactionId: number
): Promise<{ status: boolean; message: string; data: UnitTransactionRefundNominal }> {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/wapi/unit-transaction/${unitTransactionId}/refund-nominal`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    throw new Error(`Failed to fetch unit transaction refund nominal: ${res.status}`);
  }

  return res.json();
}
```
