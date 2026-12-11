# Liability Report & Paid Status Rules (`liability-new.md`)

> **Controller**: `App\Http\Controllers\Report\LiabilityReportController`  
> **Auth**: Bearer Token  
> **Permissions**: `report:list` (`index`, `show`), `finance:edit` atau `report:edit` (`updatePaidStatus`)

---

## 1. Ketentuan Bisnis & Aturan Sistem

1. **Definisi Liability (Hutang)**:
   - Data hutang diambil langsung dari tabel `cash_flows` (`unit_transaction_billing_id IS NOT NULL`) dengan kondisi **`is_paid == false`**.
   - `LiabilityReportController` **tidak lagi mengacu ke `financeBillings`** (baik untuk status lunas maupun total terbayar).
2. **Tidak Ada Opsi Bayar / Input Nominal di Liability**:
   - Pada controller/halaman Liability **tidak ada** endpoint pembuatan pembayaran (`store`), edit nominal (`update`), ataupun cicilan.
   - Satu-satunya aksi perubahan data yang tersedia adalah **update status bayar (`is_paid`)** melalui endpoint `PUT /wapi/report/liability-report/{id}/paid-status`.
3. **Sinkronisasi Saldo Kas saat Update `is_paid`**:
   - `LiabilityReportController::updatePaidStatus()` mendelegasikan proses ke `DailyCashFlowController::updatePaidStatus()`.
   - Saat `is_paid` berubah dari `false` → `true` (atau sebaliknya), sistem otomatis menyesuaikan saldo kas berdasarkan `cashFlowCashes` dan memproses PPN unit detail (`handleUnitTypeDetailPpn`), tanpa menunggu `is_valid`.

---

## 2. Daftar Endpoint

| Method | Endpoint | Controller Action | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/wapi/report/liability-report` | `index` | List data hutang (default `is_paid = false`). |
| `GET` | `/wapi/report/liability-report/{id}` | `show` | Detail hutang beserta `billing_summary`. |
| `PUT` | `/wapi/report/liability-report/{id}/paid-status` | `updatePaidStatus` | Update status `is_paid` (`true` / `false`). |

---

## 3. Spesifikasi `updatePaidStatus`

```http
PUT /wapi/report/liability-report/{id}/paid-status
```

### Request Body (JSON)

| Field | Type | Required | Accepted Values |
| :--- | :--- | :--- | :--- |
| `is_paid` | `boolean \| number \| string` | Yes | `true`, `false`, `1`, `0`, `'true'`, `'false'`, `'1'`, `'0'` |

```json
{
  "is_paid": true
}
```

### Response (200 OK)

```json
{
  "status": true,
  "message": "Cash Flow paid status updated successfully",
  "data": {
    "id": 15,
    "code": "CF-20261211-001",
    "is_paid": true,
    "is_posted": false,
    "is_valid": false
  }
}
```

---

## 4. Next.js TypeScript Helper

```ts
export async function updateLiabilityPaidStatus(
  token: string,
  cashFlowId: number,
  isPaid: boolean
) {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/wapi/report/liability-report/${cashFlowId}/paid-status`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ is_paid: isPaid }),
    }
  );

  if (!res.ok) {
    throw new Error(`Failed to update liability paid status: ${res.status}`);
  }

  return res.json();
}
```
