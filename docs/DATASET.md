# ClearTrace 2.0 — Synthetic Dataset Documentation

All data bundled with ClearTrace 2.0 is **100% synthetic demonstration data** stored as static JSON files and generated PNG cheque images in `public/`. No real banking records, real customer PII, or live financial accounts are included.

---

## 1. Verified Dataset Summary

Computed directly by running `src/services/fraudDetection.js` (`analyzeAllCustomers`) against `public/data/*.json`:

| Metric | Verified Value |
| :--- | :--- |
| Total Synthetic Customer Records (`customers.json`) | **40** |
| Active Customers with Transactions (analyzed on Dashboard) | **36** |
| Customers with 0 Transactions | **4** |
| Total Synthetic Merchants (`merchants.json`) | **20** |
| Total Synthetic Transactions (`transactions.json`) | **80** |
| Transaction Date Range | **2025-01-02** to **2026-02-08** |
| Total Transaction Volume | **₹16,36,519.33** |
| Flagged Transactions (≥ 1 rule triggered) | **11** (across **8** customers) |
| Critical-Risk Customer Accounts | **4** (`CUST004`, `CUST021`, `CUST001`, `CUST008`) |
| Risk Severity Distribution (36 active customers) | **4** Critical · **0** High · **4** Medium · **28** Low |
| Total Amount at Risk (Critical & High risk cases) | **₹5,79,853.49** |
| Synthetic Sample Cheques (`cheques.json` + PNGs) | **15** (`CHQ000001` – `CHQ000015`) |

### Verified Rule Trigger Counts

| Rule Code | Triggered Count (in 80 txns) |
| :--- | :---: |
| `LOCATION_MISMATCH` | **6** |
| `HIGH_AMOUNT` (> ₹50,000) | **4** |
| `IP_MISMATCH` | **4** |
| `DEVICE_MISMATCH` | **3** |
| `EXCEEDS_BALANCE` | **2** |
| `RAPID_TRANSACTION` (< 300s apart) | **0** *(rule active; 0 pairs < 5 min in seed dataset)* |

---

## 2. File Inventory & Schemas

### `public/data/customers.json` (40 records)

Represents synthetic Indian retail banking customers and their registered baseline telemetry used by the fraud detection engine.

| Field | Type | Description |
| :--- | :--- | :--- |
| `customer_uuid` | string | Unique customer ID (`CUST001` – `CUST040`) |
| `full_name` | string | Synthetic customer name |
| `gender`, `age`, `occupation` | string/number | Synthetic demographic attributes |
| `email`, `registered_phone_number` | string | Synthetic contact details |
| `kyc_status` | string | `COMPLETE`, `PENDING`, or `FAILED` |
| `risk_tier` | string | Baseline bank risk tier (`LOW`, `MEDIUM`, `HIGH`) |
| `upi_id` | string | Synthetic UPI handle (e.g., `simran53@okicici`) |
| `bank_name`, `account_number`, `account_type`, `ifsc_code` | string | Synthetic bank account identifiers |
| `home_branch`, `city`, `state` | string | Registered branch and city (first token of `home_branch` used for location mismatch rule) |
| `registered_device_id`, `registered_device_model` | string | Baseline registered device (`DEVxxxxx`) |
| `registered_ip_address` | string | Baseline registered private IPv4 address |
| `account_balance`, `daily_transaction_limit` | number | Available balance and daily limit in INR |
| `account_open_date`, `last_login_timestamp` | string | Account metadata timestamps |
| `is_account_blocked` | boolean | Initial synthetic dataset blocked flag |

### `public/data/merchants.json` (20 records)

Represents synthetic UPI merchants receiving or refunding transactions.

| Field | Type | Description |
| :--- | :--- | :--- |
| `merchant_uuid` | string | Unique merchant ID (`MER001` – `MER020`) |
| `merchant_name` | string | Merchant display name (e.g., `Reliance Digital`, `Flipkart Internet`) |
| `merchant_category` | string | Category (`E-Commerce`, `Food & Dining`, `Travel`, `Electronics`, etc.) |
| `merchant_rating` | number | Synthetic rating (1.0 – 5.0) |
| `is_verified` | boolean | Merchant verification flag |
| `merchant_upi_id` | string | Merchant VPA (e.g., `flipkart@oksbi`) |
| `merchant_bank_name`, `merchant_city`, `merchant_state` | string | Merchant settlement bank and location |

### `public/data/transactions.json` (80 records)

Represents synthetic UPI transactions linking customers (`customer_uuid`) and merchants (`merchant_uuid`).

| Field | Type | Description |
| :--- | :--- | :--- |
| `transaction_uuid` | string | Unique transaction ID (`TXN001` – `TXN080`) |
| `customer_uuid`, `merchant_uuid` | string | Foreign keys linking to `customers.json` and `merchants.json` |
| `upi_reference_id` | string | Synthetic UPI reference number |
| `transaction_type` | string | `DEBIT` (customer → merchant) or `CREDIT` (merchant → customer) |
| `transaction_mode`, `customer_upi_app` | string | Payment channel (`UPI`) and app (`PhonePe`, `GPay`, `Paytm`, `BHIM`) |
| `transaction_amount`, `currency` | number/string | Amount in `INR` |
| `transaction_timestamp` | string | Format `YYYY-MM-DD HH:MM:SS` |
| `transaction_location` | string | Observed city for the transaction |
| `transaction_status`, `failure_reason` | string | `SUCCESS`, `FAILED`, or `DECLINED` |
| `response_latency_ms` | number | Synthetic processing latency |
| `customer_device_id`, `customer_device_model`, `customer_ip_address` | string | Observed device and IP telemetry compared against customer baseline |
| `anomaly_flag`, `is_international`, `merchant_vpa` | string/bool | Auxiliary transaction attributes |

### `public/data/cheques.json` (15 records) & `public/assets/cheques/cheque_001.png` – `cheque_015.png`

Represents synthetic cheque metadata and corresponding rendered PNG cheque images used to test browser-side Tesseract.js OCR and local account/IFSC/balance cross-checks.

| Field | Type | Description |
| :--- | :--- | :--- |
| `filename` | string | Image filename (`cheque_001.png` – `cheque_015.png`) |
| `cheque_number` | string | Synthetic cheque number (`CHQ000001` – `CHQ000015`) |
| `issuer_name`, `beneficiary_name` | string | Synthetic issuer and payee names |
| `account_number`, `ifsc_code`, `bank_name` | string | Issuer account metadata linked to `customers.json` |
| `amount`, `date` | number/string | Cheque value (INR) and issue date (`YYYY-MM-DD`) |
| `customer_uuid` | string | Linked synthetic customer ID |
| `image_url` | string | Static path `/assets/cheques/cheque_XXX.png` |

---

## 3. Data Provenance, Loading & State Storage

- **Provenance:** The synthetic records were originally generated for the Dataweb Hackathon 2026 ClearTrace prototype and exported into clean static JSON files during the ClearTrace 2.0 frontend modernization.
- **Loading & Validation:** `src/services/dataService.js` fetches all four JSON files once via `Promise.all`, validates HTTP response status, constructs `Map` lookup indexes (`customerMap`, `customerByUpi`, `merchantMap`, `merchantByUpi`, `txnsByCustomer`, `transactionMap`), and caches the promise in memory.
- **Investigation State Persistence:** Officer actions (card blocks, account freezes, review toggles, notes, action logs, and chat messages) are stored solely in browser `window.localStorage` (`src/services/storageService.js`). Clearing browser site data resets local investigation actions while preserving the read-only synthetic dataset.
- **Privacy & Scope:** None of the bundled names, phone numbers, email addresses, account numbers, IFSC codes, IP addresses, or UPI handles correspond to real individuals or live financial accounts.
