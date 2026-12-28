# DO Invoice Update (`DOInvoiceController`)

## Summary of Changes

1. **Strict UUID Parameter Resolution**
   - `DOInvoiceController` now uses `App\Traits\ResolvesByUuidTrait` (`findByUuidOrFail`) across all single-resource endpoints.
   - Numeric `id` lookups are disabled; passing a numeric `id` or invalid UUID returns `404` (`ModelNotFoundException`).
   - Updated methods:
     - `show(string $uuid)`
     - `update(Request $request, string $uuid)`
     - `destroy(string $uuid)`
     - `getOrderListInformation(string $uuid)`
     - `processInvoice(Request $request, ?string $uuid = null)` (fallback changed from `$request->id` to `$request->uuid`)
     - `processExpedition(Request $request, ?string $uuid = null)` (fallback changed from `$request->id` to `$request->uuid`)

2. **Full Cargo / Load Item Details in `show()`**
   - `DOInvoiceController::show(string $uuid)` now eager-loads complete transported item details from `DOOrderListTarif -> DOOrderListTarifItems`:
     - `orderLists.doOrderListTarifs.tarif.routes:id,name,address`
     - `orderLists.doOrderListTarifs.tarifPriceVersion`
     - `orderLists.doOrderListTarifs.vehicle:id,uuid,registration_number,type`
     - `orderLists.doOrderListTarifs.driver:id,uuid,name`
     - `orderLists.doOrderListTarifs.doOrderListTarifItems:id,uuid,do_order_list_tarif_id,load_content,qty`
     - `orderLists.expeditions.orderListTarif.doOrderListTarifItems:id,uuid,do_order_list_tarif_id,load_content,qty`

---

## Endpoint Reference

- `GET /wapi/transaction/do-invoice/{uuid}` — Retrieve DO Invoice detail with customer, order lists, tarifs, vehicles, drivers, `do_order_list_tarif_items`, expeditions, and billing histories.
- `PUT /wapi/transaction/do-invoice/{uuid}` — Update DO Invoice by `uuid`.
- `DELETE /wapi/transaction/do-invoice/{uuid}` — Delete DO Invoice by `uuid`.
- `GET /wapi/transaction/do-invoice/{uuid}/order-list-information` — Retrieve structured print/summary information by `uuid`.
- `POST|PUT` `processInvoice` / `processExpedition` — Accepts `{uuid}` route parameter or `uuid` in request body.
