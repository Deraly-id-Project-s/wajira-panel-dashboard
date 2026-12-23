# Cash Flow API Documentation (Flexible Multi-Currency `cash_position`)

## Overview
`CashFlow` (`index` & `show`) now returns a **currency-agnostic, extensible `cash_position` object** built by `BuildsCashPositionTrait`, supporting all current and future currencies (`idr`, `usd`, `sar`, `gbp`, `vnd`, `cny`, `inr`, etc.) without hardcoded `credit_idr_total` / `debet_usd_total` keys.

---

## Endpoints

- `GET /wapi/finance/cash-flow` (`DailyCashFlowController@index`)
- `GET /wapi/finance/cash-flow/{id}` (`DailyCashFlowController@show`)

---

## `cash_position` Structure

```json
{
  "by_currency": {
    "idr": {
      "currency_type": "idr",
      "currency_symbol": "Rp",
      "debet_total": 0,
      "credit_total": 10000000,
      "debet_original_total": 0,
      "credit_original_total": 10000000,
      "net_total": -10000000
    },
    "sar": {
      "currency_type": "sar",
      "currency_symbol": "﷼",
      "debet_total": 1500,
      "credit_total": 0,
      "debet_original_total": 6000000,
      "credit_original_total": 0,
      "net_total": 1500
    }
  },
  "currencies": [
    {
      "currency_type": "idr",
      "currency_symbol": "Rp",
      "debet_total": 0,
      "credit_total": 10000000,
      "debet_original_total": 0,
      "credit_original_total": 10000000,
      "net_total": -10000000
    },
    {
      "currency_type": "sar",
      "currency_symbol": "﷼",
      "debet_total": 1500,
      "credit_total": 0,
      "debet_original_total": 6000000,
      "credit_original_total": 0,
      "net_total": 1500
    }
  ],
  "totals": {
    "debet_idr_equivalent": 6000000,
    "credit_idr_equivalent": 10000000,
    "net_idr_equivalent": -4000000
  }
}
```

### Field Reference
- **`by_currency`**: Map keyed by every `CurrencyTypeEnum` case (`idr`, `usd`, `sar`, `gbp`, `vnd`, `cny`, `inr`, plus any future currency) for safe O(1) lookup (`cash_position.by_currency.sar.debet_total` is always defined).
  - `currency_type`: Currency code from `CurrencyTypeEnum`
  - `currency_symbol`: Currency symbol (`Rp`, `$`, `﷼`, `£`, `₫`, `¥`, `₹`, etc.)
  - `currency_label`: Human-readable label from `CurrencyTypeEnum::label()`
  - `debet_total` / `credit_total`: Sum of `cash_flow_cashes.amount` in the cash's native currency
  - `debet_original_total` / `credit_original_total`: Sum of `amount_original` (IDR equivalent; falls back to `amount` if `amount_original <= 0`)
  - `net_total`: `debet_total - credit_total`
- **`currencies`**: Array containing only the currencies with active mutations (`debet_total > 0 || credit_total > 0`) on that `CashFlow` for clean `.map()` rendering in Next.js/React.
- **`totals`**: Combined IDR-equivalent totals (`debet_idr_equivalent`, `credit_idr_equivalent`, `net_idr_equivalent`).

### `cash_flow_cashes.cash` Fields
Each eager-loaded `cash` object includes `id`, `uuid`, `company_id`, `code`, `cash_name`, `currency_type`, `currency_symbol`, and `type`.

---

## Removed Fields (`remaining_payment`)
The following fields have been **removed** from `CashFlow` (`index` and `show`) API responses:
- `remaining_payment`
- `remaining_payment_idr`
- `remaining_payment_usd`
- `dual_remaining_payment`
- `dual_remaining_payment_usd`
