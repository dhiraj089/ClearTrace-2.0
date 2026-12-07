# ClearTrace 2.0 — Feature Reference

This document lists all verified, implemented features in ClearTrace 2.0 across its animated launch introduction and six core workspaces. Planned enhancements that are not yet implemented are explicitly excluded from this list and documented in the README roadmap.

---

## 0. Animated Launch Introduction (`ClearTraceIntro`)

- **15-Second Storyboarded Sequence (`src/components/intro/ClearTraceIntro.jsx`):**
  - Streams sample UPI transactions while animating KPI counters and a miniature Transaction Network preview.
  - Highlights a synthetic anomalous transfer (`Simran Malhotra`, `CUST021`, `₹4,85,000.00`), runs a rule-screening sweep, reveals triggered anomaly chips (`High Amount`, `Exceeds Balance`, `Device Mismatch`, `Location Mismatch`), previews the Customer Investigation card (`96 / 100` heuristic score), stamps the transfer `BLOCKED`, and resolves to the ClearTrace shield and brand lockup (**Detect. Analyze. Investigate. Protect.**).
- **Skip & Transition Controls:**
  - Persistent **Skip Intro →** button in the top-right corner and `Escape` keyboard shortcut immediately dismiss the overlay.
  - Automatically fades out at `15.0s` into the main Dashboard (`/`) and records `cleartrace_intro_seen = "true"` in `window.sessionStorage` so subsequent route navigations in the same session do not replay the intro.
- **Developer Portfolio Link:**
  - Final lockup includes a clickable attribution link (`Created by Dhiraj Jadhav`) opening `https://dhirajjadhavportfolio.vercel.app/` in a new tab (`rel="noopener noreferrer"`). Hovering or focusing the link pauses auto-dismissal so visitors can click without interruption.
- **Responsive Design:** Adapts cleanly across desktop/laptop and mobile viewports using fluid typography, safe-area insets, and responsive grid breakpoints.

---

## 1. Dashboard (`/`)

- **Executive KPI Summary Cards:**
  - Flagged Transactions count (`11` across `8` of `36` active customers)
  - Critical Risk Accounts count (`4` critical-risk customer accounts)
  - Total Transactions count (`80`, with total volume `₹16,36,519`)
  - Total Amount at Risk (`₹5,79,853` across Critical & High risk cases)
- **Analytics Visualizations (Chart.js / `react-chartjs-2`):**
  - **Anomaly Type Distribution** (Bar chart showing triggered counts across the deterministic fraud rules)
  - **Risk Severity Distribution** (Doughnut chart grouping customer accounts into Critical, High, Medium, and Low)
  - **Daily Transaction Trend** (Line chart on the mobile dashboard view displaying daily total vs. flagged transaction counts)
- **Recent Transactions Panel:**
  - Inline search by transaction ID, customer name, customer ID, UPI ID, merchant, or location
  - Risk filter dropdown (`All`, `Flagged Only`, `Critical Only`, `High Only`, `Normal Only`)
  - Click any row or card to open the **Transaction Details Drawer** (right drawer on desktop, bottom sheet on mobile) with full telemetry and triggered rules
  - Direct navigation to **Customer Investigation** and **Transaction Network**
- **Top Risk Accounts Panel:**
  - Lists the highest-risk synthetic customer accounts ranked by heuristic risk score with one-click navigation to their investigation workspace
- **Mobile Suspicious Activity Feed:**
  - Surfaces the highest-severity flagged transactions immediately below KPIs on mobile viewports (`< 768px`)

---

## 2. Transaction History (`/history`)

- **Three Dedicated Views (Tabs):**
  1. **Transactions Ledger:** Full searchable, filterable, sortable, and paginated (`10` items/page) table of all 80 transactions with risk badges and transaction detail drawer inspection.
  2. **Customer Records:** Searchable, risk-filterable directory of analyzed customer profiles with direct simulated card block, account freeze, and investigation navigation controls.
  3. **Investigation Activity Logs:** Chronological log of all local simulated actions (card blocks, account freezes, review status updates, investigation notes) persisted in browser `localStorage`.
- **Search, Filtering & Sorting:**
  - Full-text search across transaction ID, customer, UPI ID, merchant, city, and mode
  - Filters for transaction status (`ALL`, `SUCCESS`, `FAILED`, `DECLINED`), risk severity (`ALL`, `FLAGGED`, `CRITICAL`, `HIGH`, `MEDIUM`, `CLEAN`), and date range (`dateFrom` – `dateTo`)
  - Column sorting by timestamp, amount, or risk score (ascending/descending)
  - Dedicated `MobileFilterSheet` bottom drawer on mobile devices and `MobileTransactionCard` / `MobileCustomerCard` layouts

---

## 3. Customer Investigation (`/customer_summary`, `/investigate`)

- **Customer Directory Mode (when no `cust_id` is selected):**
  - Searchable, filterable customer directory displaying risk badges, heuristic scores, flagged transaction counts, suspicious volume, and local simulated status pills.
- **Individual Customer Investigation Workspace (`?cust_id=CUSTxxx`):**
  - **Customer Profile & Baseline Telemetry:** Full name, UPI ID, bank, account number, IFSC, account balance, KYC status, bank risk tier, registered device ID/model, registered IP address, and home branch.
  - **KPI & Heuristic Risk Score Strip:** Total transactions, flagged transactions, total volume, suspicious amount, risk level badge, and transparent 0–100 heuristic score with expandable formula breakdown.
  - **Risk Evidence Breakdown (`RiskEvidencePanel`):** Categorizes every triggered rule across the six deterministic checks, showing **Expected vs. Observed** attribute comparisons, severity badges, and clickable links to the underlying transaction drawer.
  - **Customer Transactions Table (`CustomerTransactionsTable`):** Filterable customer-specific transaction ledger with row inspection drawer (`TransactionDetailsDrawer`).
  - **Chronological Investigation Timeline (`InvestigationTimeline`):** Unified timeline combining customer transactions and local officer actions/notes.
  - **Customer Analytics (`CustomerAnalytics`):** Merchant concentration, payment mode breakdown, and suspicious vs. normal volume charts.
  - **Deterministic Investigation Summary & Officer Notes (`InvestigationSummaryCard`):** Rule-based structured summary (explicitly non-AI) that updates live as controls or notes change, plus persistent officer note creation and deletion.
  - **Simulated Banking Controls (`ActionConfirmModal`):**
    - Block / Unblock Credit Card (Simulated)
    - Block / Unblock Debit Card (Simulated)
    - Freeze / Unfreeze Account (Simulated)
    - Mark as Reviewed / Reopen Review
    - Every action requires confirmation with a preset or custom reason and persists in `localStorage`.
  - **Transaction Network Integration:** One-click button to inspect the customer's ego-network in `/upi-graph?focus=<UPI>`.

---

## 4. Transaction Network Intelligence (`/upi-graph`, `/transaction-network`)

Built with **ReactFlow v11**, custom nodes (`CustomerNode`, `MerchantNode`), and custom directed edges (`TransactionEdge`):

- **Three Exploration Modes:**
  1. **Customer Network:** Radial ego-network centered on a selected customer with progressive 2-hop outer-arc node expansion (`+` / `-` button on nodes).
  2. **Suspicious Network:** Connected-component cluster view isolating flagged transactions and connected entities.
  3. **Full Network:** Complete dataset graph with component clustering, force-directed collision-free layout, and optional `Top Risk Focus` / `Show All` cluster toggle.
- **Directed Financial Flows:**
  - `DEBIT` flows render `Customer → Merchant`; `CREDIT` flows render `Merchant → Customer`.
  - Multiple transactions along the same directed pair are aggregated cleanly with exact total value and transaction count labels (`₹... · N txns`), preventing edge clutter and double-counting.
  - Edge stroke width scales logarithmically with transaction value (`1.8px` – `5.0px`); suspicious flows highlight in Fraud Red (`#B42318`).
- **Interactive Controls & Inspection:**
  - Live KPI strip (Connected Entities, Total Transactions, Total Value, Flagged Transactions)
  - Search dropdown across customers, merchants, UPI IDs, and transaction IDs
  - Filters for suspicious-only toggle, risk severity, flow direction (`DEBIT`/`CREDIT`), min/max amount, and date range
  - Canvas toolbar: Zoom In, Zoom Out, Fit View, Reset Layout, MiniMap toggle, Fullscreen toggle
  - Contextual **Investigation Panel** (right panel on desktop, `BottomSheet` on mobile) inspecting selected nodes or edges, plus **Transaction Detail Modal** and direct local actions (Flag for Review, Freeze Account, Open Customer Investigation)

---

## 5. Cheque Intelligence (`/cheques`)

- **Browser-Side OCR (`tesseract.js`):**
  - Extracts text entirely client-side in the browser using the English (`eng`) trained model with live progress indicator and OCR confidence percentage.
- **Image Input Options:**
  - Drag-and-drop or file picker upload (`PNG`, `JPG`, `WEBP`, up to `10 MB`)
  - Mobile camera capture (`capture="environment"`) on mobile viewports
  - Gallery of **15 bundled synthetic sample cheques** (`CHQ000001` – `CHQ000015`)
- **Preview & Review Workspace:**
  - High-clarity image preview with fullscreen zoom modal
  - 8 editable extracted fields: Account Holder / Payee Name, Cheque Number, Cheque Date, Amount (INR), Issuing Bank Name, Account Number, IFSC Code, and MICR Line
  - Strict integrity: unrecognized fields remain blank rather than fabricated; raw OCR output is inspectable
- **Local Synthetic Dataset Cross-Checks:**
  - Automatically re-runs whenever fields are edited: Account Number Lookup, IFSC Code Match, Balance Sufficiency (Demo), and Cheque Date presence
  - Produces a summary status (`MATCHED`, `REVIEW_NEEDED`, or `MISMATCH`) with one-click navigation to the matched synthetic customer's investigation page
  - Explicit disclaimer noting that local OCR and dataset checks **do not verify physical cheque authenticity, detect forgery, or confirm real banking fraud**

---

## 6. Investigation Assistant (`/chatbot`)

- **Local Rule-Based Query Engine (`chatbotService.js`):**
  - Operates 100% locally against the synthetic dataset and browser `localStorage` state — **does not use a live Generative AI API or LLM**.
  - Includes an extensibility hook (`registerAssistantProvider`) for future server-proxied AI integration.
- **Supported Query Intents:**
  - Specific transaction explanation by ID (e.g., `Explain TXN063`)
  - Customer lookup by customer ID (`CUSTxxx`), UPI ID (`rahul49@oksbi`), or full/partial name (`Simran Malhotra`)
  - Suspicious / flagged transactions listing
  - Critical anomalies listing
  - High-value transactions (`> ₹50,000`)
  - Blocked cards and frozen accounts (combining `localStorage` actions and dataset flags)
  - Dataset overview and top-risk customer summary
- **UX Features:**
  - Quick-prompt suggestion chips
  - Structured formatted responses with inline code badges and direct navigation links to Customer Investigation, History, Dashboard, and Transaction Network
  - Persistent chat history saved in `localStorage` (up to 60 messages) with one-click Clear Chat

---

## 7. Global Navigation & Search

- **Desktop & Laptop:** Collapsible left sidebar (`248px` expanded / `68px` collapsed, persisted in `localStorage`) with live alert count badges (`11` flagged transactions, `4` critical customers), plus top header with breadcrumb trail and `Ctrl + K` global search across customers, transactions, UPI IDs, and merchants.
- **Mobile (`< 768px`):** Compact top header with Search and More triggers, 5-item bottom navigation bar (`Home`, `History`, `Investigate`, `Network`, `More`), `MobileMoreMenu` bottom sheet for Cheque Intelligence & Investigation Assistant, and `MobileSearchSheet`.
