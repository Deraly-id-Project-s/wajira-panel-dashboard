# Dokumentasi Implementasi Statistik Stok Unit Gudang (`getWarehouseUnitTransactionsStats`)

Dokumentasi ini menjelaskan endpoint statistik stok unit gudang (`getWarehouseUnitTransactionsStats`) pada `WarehouseController` beserta format responsnya untuk kebutuhan dashboard dan grafik (seperti *Doughnut Chart*).

---

## 1. Informasi Endpoint

- **Method**: `GET`
- **URL**: `/api/warehouse/warehouse-get-unit-transaction-item-details/{id}/stats`
  *(atau sesuai prefix grup `warehouse` pada `routes/api.php`)*
- **Middleware**: `auth:api`, `feature:unit-inventory,warehouse:read,warehouse:activity`
- **Path Parameter**:
  - `id` (required): ID Gudang (`Warehouse`).

### Query Parameters (Opsional — Identik dengan `getWarehouseUnitTransactionsDetails`)
Seluruh filter dari `getWarehouseUnitTransactionsDetails` didukung penuh:
- `in_stock`: `true` (default), `false`, atau `all`
- `is_sold_unit`: `true` / `false`
- `unit_transaction_id`: Filter ID transaksi unit
- `unit_transaction_item_id`: Filter ID item transaksi unit
- `warehouse_sub_block_id`: Filter sub-blok gudang
- `unit_type_brand_id` / `brand_id`: Filter ID merek (single ID, comma-separated, array, atau UUID)
- `specified`: `purchase_outstanding` atau `sales_outstanding`
- `status`: Filter status unit (`normal`, `minor_damage`, `major_damage`, `returned`, `refunded`, `lost`, `in_repair`)
- `stock_state`: Filter state stok (`draft`, `cancel`, `prepare`, `purchase_order`, `in_transit`, `receipt`)
- `color`, `machine_number`, `chassis_number`, `search`

---

## 2. Optimasi Query SQL

Method `getWarehouseUnitTransactionsStats` tidak melakukan *eager loading* relasi ataupun memuat seluruh model Eloquent ke memori PHP. Sebaliknya, method ini:
1. Menggunakan shared filter `applyWarehouseUnitTransactionsDetailsFilters()` agar bebas duplikasi kode (*zero boilerplate*).
2. Menjalankan query agregasi SQL langsung di database (`COUNT(*)`, `SUM(CASE WHEN ...)`, `GROUP BY`) sehingga sangat cepat dan hemat memori bahkan untuk ribuan data unit.

---

## 3. Contoh Response (200 OK)

```json
{
  "status": true,
  "message": "Warehouse unit transaction stats retrieved successfully",
  "data": {
    "warehouse": {
      "id": 1,
      "uuid": "c4f1d2e8-...",
      "name": "Gudang Pusat",
      "capacity": 500
    },
    "summary": {
      "total_units": 120,
      "total_available": 108,
      "total_forecast": 5,
      "total_sold": 35,
      "total_reserved": 7
    },
    "by_status": {
      "labels": ["normal", "minor_damage", "returned"],
      "series": [105, 10, 5],
      "items": [
        { "label": "normal", "total": 105, "percentage": 87.5 },
        { "label": "minor_damage", "total": 10, "percentage": 8.33 },
        { "label": "returned", "total": 5, "percentage": 4.17 }
      ]
    },
    "by_stock_state": {
      "labels": ["receipt", "in_transit", "prepare"],
      "series": [100, 12, 8],
      "items": [
        { "label": "receipt", "total": 100, "percentage": 83.33 },
        { "label": "in_transit", "total": 12, "percentage": 10 },
        { "label": "prepare", "total": 8, "percentage": 6.67 }
      ]
    },
    "by_color": {
      "labels": ["HITAM", "MERAH", "PUTIH"],
      "series": [60, 40, 20],
      "items": [
        { "label": "HITAM", "total": 60, "percentage": 50 },
        { "label": "MERAH", "total": 40, "percentage": 33.33 },
        { "label": "PUTIH", "total": 20, "percentage": 16.67 }
      ]
    },
    "by_supplier": [
      {
        "supplier_id": 12,
        "supplier_name": "PT Astra Honda Motor",
        "supplier_code": "SUP-001",
        "total_units": 85
      }
    ],
    "by_customer": [
      {
        "customer_id": 45,
        "customer_name": "Dealer Maju Jaya",
        "customer_code": "CUST-010",
        "total_units": 30
      }
    ]
  }
}
```

---

## 4. Panduan Integrasi Doughnut Chart (Frontend)

Struktur `by_status`, `by_stock_state`, dan `by_color` sudah menyediakan `labels` dan `series` secara langsung sehingga dapat langsung diteruskan ke library chart (seperti ApexCharts atau Chart.js):

```typescript
const chartOptions = {
  labels: stats.by_status.labels,
};
const chartSeries = stats.by_status.series;
```
