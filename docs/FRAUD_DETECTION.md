# ClearTrace 2.0 — Fraud Detection Engine

ClearTrace 2.0 uses a **deterministic, rule-based heuristic engine** implemented in `src/services/fraudDetection.js`. It does **not** run a trained machine learning model, deep neural network, or probabilistic classifier.

> **Important Distinction:** Flagged transactions are **suspicious indicators** requiring human investigator review. They do **not** constitute confirmed fraud, and heuristic scores are **not** statistical probabilities.

---

## 1. The Six Deterministic Anomaly Rules

Every customer transaction is evaluated against six explicit rules defined in `FRAUD_RULES_CATALOG`:

| # | Rule Code | Condition | Severity | Heuristic Weight |
| :-: | :--- | :--- | :---: | :---: |
| 1 | `DEVICE_MISMATCH` | `txn.customer_device_id !== customer.registered_device_id` | `HIGH` | `3` |
| 2 | `IP_MISMATCH` | `txn.customer_ip_address !== customer.registered_ip_address` | `MEDIUM` | `2` |
| 3 | `HIGH_AMOUNT` | `Number(txn.transaction_amount) > 50000` (`HIGH_AMOUNT_THRESHOLD = 50000`) | `HIGH` | `3` |
| 4 | `EXCEEDS_BALANCE` | `Number(txn.transaction_amount) > Number(customer.account_balance)` | `CRITICAL` | `4` |
| 5 | `LOCATION_MISMATCH` | Case-insensitive `txn.transaction_location !== firstWord(customer.home_branch)` | `MEDIUM` | `2` |
| 6 | `RAPID_TRANSACTION` | Consecutive sorted customer transactions with `0 < diffSeconds < 300` (`RAPID_TXN_WINDOW_SECONDS = 300`) | `HIGH` | `3` |

### Severity Weight Table (`SEVERITY_WEIGHTS`)

- `CRITICAL`: `4`
- `HIGH`: `3`
- `MEDIUM`: `2`
- `LOW`: `1`

---

## 2. Transaction-Level Scoring & Severity

For each transaction that triggers at least one rule:

1. **Transaction Risk Score (`risk_score`):** Sum of the severity weights of all rules triggered on that transaction.
2. **Transaction Highest Severity (`severity`):**
   - `CRITICAL` if any triggered rule has `CRITICAL` severity **or** `risk_score >= 6`
   - `HIGH` if any triggered rule has `HIGH` severity **or** `risk_score >= 4`
   - `MEDIUM` if any triggered rule has `MEDIUM` severity **or** `risk_score >= 2`
   - `LOW` otherwise

Each triggered rule produces a structured evidence object containing `type`, `label`, `severity`, `weight`, `expected_value`, `observed_value`, `explanation`, and `detail` for display in the Customer Investigation workspace and Transaction Details Drawer.

---

## 3. Customer-Level Risk Classification

### Overall Risk Level (`getRiskLevel`)

Based on the maximum single-transaction `risk_score` across a customer's flagged transactions:

| Max Transaction `risk_score` | Customer Risk Level |
| :---: | :---: |
| `>= 6` | **CRITICAL** |
| `>= 4` | **HIGH** |
| `>= 2` | **MEDIUM** |
| `< 2` (or 0 flagged txns) | **LOW** |

### Transparent Heuristic Risk Score (`0–100`) (`computeCustomerHeuristicScore`)

Displayed on the Customer Investigation page with an expandable formula explanation:

$$\text{Score} = \min\Big(100,\; \text{Severity}_{[0..60]} + \text{Frequency}_{[0..25]} + \text{Breadth}_{[0..15]}\Big)$$

Where:
- **Peak Severity Component (`0–60`):** `min(60, round(maxTxnScore * 7.5))`
- **Flagged Frequency Component (`0–25`):** `min(25, round((flaggedCount / totalTxns) * 40))`
- **Rule Breadth Component (`0–15`):** `min(15, uniqueRuleTypesTriggered * 3)`
- Returns `0` when `flaggedCount === 0` or `totalTxns === 0`.

---

## 4. How Engine Outputs Power the Platform

| Surface | Engine Output Consumed |
| :--- | :--- |
| **Dashboard KPIs** | `flagged_transactions_count` (`11`), `critical_count` (`4`), `total_transactions` (`80`), `total_at_risk_amount` (`₹5,79,853.49` across Critical & High risk accounts) |
| **Dashboard Charts** | `anomaly_type_distribution` (bar chart) and `risk_distribution` (doughnut chart) |
| **Transaction History** | `all_enriched_transactions` with `is_flagged`, `risk_score`, `severity`, and `triggered_rules` |
| **Customer Investigation** | `evidence_items`, `rule_counts`, `heuristic_score_breakdown`, and live `buildCustomerInvestigationSummary()` |
| **Transaction Network** | Highlights suspicious flows in Fraud Red (`#B42318`), marks flagged customer/merchant nodes, and powers Suspicious Network mode |
| **Investigation Assistant** | Answers transaction explanation, critical anomaly, high-value, and customer profile queries directly from engine outputs |

---

## 5. Representative Synthetic Examples

Verified directly against the bundled synthetic dataset:

| Customer | Risk Level | Peak Txn Score | Heuristic Score | Flagged / Total Txns | Suspicious Volume |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Simran Malhotra** (`CUST004`) | `CRITICAL` | `10` | `88 / 100` | `2 / 5` | `₹95,176.60` |
| **Nikhil Bose** (`CUST021`) | `CRITICAL` | `10` | `85 / 100` | `1 / 3` | `₹1,12,302.71` |
| **Rahul Tripathi** (`CUST001`) | `CRITICAL` | `7` | `87 / 100` | `2 / 3` | `₹1,21,554.41` |
| **Kamlesh Gupta** (`CUST008`) | `CRITICAL` | `7` | `82 / 100` | `2 / 4` | `₹2,50,819.77` |
| **Rakesh Mehta** (`CUST022`) | `MEDIUM` | `3` | `46 / 100` | `1 / 2` | `₹1,196.28` |
