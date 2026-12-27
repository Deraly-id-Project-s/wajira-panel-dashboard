# DO Invoice — Multi DO Order List Pivot & Bulk CRUD API

Dokumentasi perubahan API `DOInvoice` untuk mendukung relasi many-to-many antara `DOInvoice` dan `DOOrderList` melalui tabel pivot `d_o_order_list_invoices` (`DOOrderListInvoice`), sehingga 1 invoice dapat menampung banyak `DOOrderList` (misal 2 atau lebih) dengan pengaturan `has_ppn` per order list.

---

## 1. Perubahan Skema & Model

- **`do_invoices` (`DOInvoice`)**:
  - Kolom `do_order_list_id` dihapus.
  - Relasi baru: `orderLists()` (`belongsToMany` `DOOrderList` via `d_o_order_list_invoices` dengan pivot `has_ppn`) dan `doOrderListInvoices()` (`hasMany` `DOOrderListInvoice`).
- **`d_o_order_list_invoices` (`DOOrderListInvoice`)**:
  - Kolom: `id`, `do_invoice_id` (FK → `do_invoices.id`), `do_orderlist_id` (FK → `do_order_lists.id`), `has_ppn` (`boolean`, default `false`), `timestamps`.
  - Unique constraint pada `['do_invoice_id', 'do_orderlist_id']`.
- **`do_order_lists` (`DOOrderList`)**:
  - `is_has_invoice` otomatis diset `true` saat `DOOrderList` ditambahkan ke `DOInvoice`, dan direset ke `false` jika dilepas pada `update()` atau saat `DOInvoice` dihapus (`destroy()`).
  - Validasi menolak `DOOrderList` yang sudah memiliki invoice lain (`is_has_invoice = true` atau sudah terdaftar di `d_o_order_list_invoices`).

---

## 2. Endpoint `DOInvoice` (`/api/do-invoice`)

### A. List Invoice — `GET /api/do-invoice`
- Filter yang didukung: `search` / `q`, `is_paid`, `is_already_print`, `customer_id`, `company_id`, `do_order_list_id`, `start_date`, `end_date`, `per_page`.
- Response menyertakan relasi `order_lists` (array `DOOrderList` + `pivot.has_ppn`), `do_order_list_invoices`, dan `do_invoice_billing`.

### B. Create Invoice (Bulk Order List) — `POST /api/do-invoice`
Mendukung 3 format input `DOOrderList`:

1. **Format Bulk dengan konfigurasi `has_ppn` per item (Direkomendasikan):**
```json
{
  "order_lists": [
    { "do_orderlist_id": 1, "has_ppn": true },
    { "do_orderlist_id": 2, "has_ppn": false }
  ],
  "date": "2026-12-27",
  "subject": "Invoice Pengiriman Desember",
  "letter_content": "<p>...</p>",
  "description": "Gabungan 2 DO Order List",
  "other_fee": 0,
  "additional_fee": 0
}
```

2. **Format Bulk array ID sederhana (`do_order_list_ids`):**
```json
{
  "do_order_list_ids": [1, 2],
  "has_ppn": true,
  "date": "2026-12-27",
  "subject": "Invoice Pengiriman"
}
```

3. **Format Single (Backward-Compatible):**
```json
{
  "do_order_list_id": 1,
  "has_ppn": true,
  "date": "2026-12-27"
}
```

### C. Detail Invoice — `GET /api/do-invoice/{id}`
- Mengembalikan detail invoice beserta `order_lists` (lengkap dengan `customer`, `tarifs`, dan `expeditions`), `do_order_list_invoices`, serta `do_invoice_billing`.

### D. Update Invoice — `PUT /api/do-invoice/{id}`
- Mendukung pembaruan field invoice sekaligus mengganti/menyesuaikan daftar `order_lists` / `do_order_list_ids` / `do_order_list_id`.
- `DOOrderList` yang dilepas dari invoice otomatis direset `is_has_invoice = false`; `DOOrderList` baru ditandai `is_has_invoice = true`.
- `DOInvoiceBilling.grand_total` otomatis dihitung ulang berdasarkan total `bill_invoice` + `ppn` (jika `pivot.has_ppn = true`) dari seluruh `order_lists` + `other_fee` + `additional_fee`.

### E. Delete Invoice — `DELETE /api/do-invoice/{id}`
- Menghapus invoice beserta pivot `d_o_order_list_invoices` dan mereset `is_has_invoice = false` pada semua `DOOrderList` terkait.

---

## 3. Endpoint Print Invoice — `GET /api/do-invoice/{id}/order-list-information`

**Controller:** `DOInvoiceController@getOrderListInformation`  
**Middleware:** `permission:transaction:list`  
**Parameter `{id}`:** Menerima `id` (integer) maupun `uuid` (string).

### Struktur Response (`data`)
- `invoice`: Informasi header invoice (`id`, `uuid`, `code`, `date`, `subject`, `letter_content`, `description`, `other_fee`, `additional_fee`, `is_paid`, `is_already_print`).
- `customer`: Informasi customer utama dari order list terkait (`id`, `uuid`, `company_id`, `code`, `name`, `type`, `address`, `phone`, `pic_name`).
- `order_lists`: Array seluruh `DOOrderList` pada invoice, masing-masing berisi:
  - Ringkasan order list (`id`, `uuid`, `code`, `status`, `has_ppn`, `bill_invoice`, `ppn_amount`, `total_amount`, `customer`).
  - `tarifs`: Array `do_order_list_tarifs` berisi `tarif` (beserta `routes`), `tarif_price_version`, `vehicle`, `driver`, `load_items` (muatan dari `do_order_list_tarif_load_items`), dan `expeditions` (data `do_expeditions` beserta `load_items`).
- `summary`:
  - `total_order_list_amount`: Total `bill_invoice` dari seluruh `order_lists`.
  - `other_fee`: Biaya lainnya pada invoice.
  - `additional_fee`: Biaya tambahan pada invoice.
  - `total_dpp_amount`: Total nominal DPP (`total_order_list_amount + other_fee + additional_fee`).
  - `ppn_rate`: `1.1` (persentase PPN 1.1%).
  - `total_ppn_amount`: Total nominal PPN 1.1% dari `order_lists` yang memiliki `has_ppn = true`.
  - `total_final_invoice_amount`: Total akhir invoice (`total_dpp_amount + total_ppn_amount`).
  - `paid_nominal`: Total yang sudah dibayar.
  - `remaining_payment`: Sisa tagihan invoice.
