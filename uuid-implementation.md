# UUID Parameter Implementation (Unit Transaction & DO Controllers)

## Overview

All route/method resource parameters (`{uuid}`) on Unit Transaction and DO Transaction controllers have been migrated from numeric `id` (or `id|uuid` fallback) to **strict UUID resolution**.

- **Model layer untouched**: Models continue using `id` as primary key and foreign keys (`*_id`).
- **Numeric ID lookup disabled**: Passing a numeric `id` or non-UUID string to these controller endpoints now immediately throws `ModelNotFoundException` and returns a `404` JSON response.
- **Reusable trait**: All 17 controllers share `App\Traits\ResolvesByUuidTrait::findByUuidOrFail()`.

---

## Reusable Helper

**File:** `app/Traits/ResolvesByUuidTrait.php`

```php
protected function findByUuidOrFail(string|Builder $modelOrQuery, string $uuid, array $columns = ['*']): Model
```

1. Validates `$uuid` with `Str::isUuid($uuid)`. If invalid (including numeric IDs), throws `ModelNotFoundException` with the target model class set.
2. Executes `$query->where('uuid', $uuid)->firstOrFail($columns)`.
3. Accepts either a model class string (`DOInvoice::class`) or an eager-loaded query builder (`DOInvoice::with([...])`).
4. For `update()` validation rules using `unique:table,column,{id}`, the model is resolved via `findByUuidOrFail()` first so `$model->id` is passed to the `unique` exclusion rule.

---

## Updated Controllers

### 1. Unit Transaction Controllers

| Controller | Updated Methods (Strict `uuid` Param) |
|---|---|
| `UnitTransactionController` | `show`, `getRefundNominal`, `getRefundData`, `getUnitTransactinItemDetailsData`, `update`, `destroy`, `updateState`, `updateDocumentArchive`, `getUnitTypeDetails`, `exportUnitTypeDetails`, `refund`, `return`, `storeTransactionAdjustment`, `assignFewerStockUnitTransactionItem` |
| `UnitTransactionBillingController` | `show`, `update`, `updateLockStatus`, `destroy` |
| `UnitTransactionBillingHistoryController` | `show`, `update`, `destroy` |
| `UnitTransactionItemController` | `show`, `update`, `destroy`, `bulkDelete` |
| `UnitTransactionItemDetailController` | `show`, `update`, `destroy` |
| `UnitTransactionItemSalesController` | `show`, `update`, `destroy` |
| `UnitTransactionRefundController` | `show`, `update`, `destroy`, `updatePaidStatus` |
| `UnitTransactionRefundPaymentController` | `show`, `update`, `destroy` |

### 2. DO (Delivery Order) Controllers

| Controller | Updated Methods (Strict `uuid` Param) |
|---|---|
| `DOExpeditionClaimController` | `show`, `update`, `destroy` |
| `DOExpeditionController` | `show`, `update`, `updateStatus`, `destroy`, `assignExpeditionClaim`, `assignCashAdvanceClaim`, `getExpeditionClaimed`, `getCashAdvanceClaimed`, `approveRejectExpedition`, `assignClaimData`, `getClaimedData`, `assignCashAdvanceClaimData` |
| `DOExpeditionRejectController` | `show` |
| `DOInvoiceBillingController` | `show`, `update` |
| `DOInvoiceBillingHistoryController` | `show`, `update`, `destroy` |
| `DOInvoiceController` | `show`, `update`, `destroy`, `getOrderListInformation`, `processInvoice`, `processExpedition` |
| `DOOrderListController` | `show`, `update`, `destroy` |
| `DOOrderListTarifController` | `show`, `update`, `destroy` |
| `DOOrderListTarifItemController` | `show`, `update`, `destroy` |

> Note: `DOInvoiceController::processInvoice` and `DOInvoiceController::processExpedition` also switched their optional request fallback from `$request->id` to `$request->uuid`.

---

## `DOInvoiceController::show` Enhancement

`DOInvoiceController::show(string $uuid)` now eager-loads full transported cargo/load item details from `DOOrderListTarif -> DOOrderListTarifItems`:

- `orderLists.doOrderListTarifs.tarif.routes:id,name,address`
- `orderLists.doOrderListTarifs.tarifPriceVersion`
- `orderLists.doOrderListTarifs.vehicle:id,uuid,registration_number,type`
- `orderLists.doOrderListTarifs.driver:id,uuid,name`
- `orderLists.doOrderListTarifs.doOrderListTarifItems:id,uuid,do_order_list_tarif_id,load_content,qty`
- `orderLists.expeditions.orderListTarif.doOrderListTarifItems:id,uuid,do_order_list_tarif_id,load_content,qty`
