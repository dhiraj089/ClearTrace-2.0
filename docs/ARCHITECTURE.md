# ClearTrace 2.0 — System Architecture

ClearTrace 2.0 is a standalone client-side React 18 + Vite 5 web application for financial fraud investigation and transaction intelligence. All data loading, deterministic anomaly evaluation, interactive graph layout, cheque OCR, and investigation state persistence execute locally in the browser with no backend server, external database, or live cloud AI API.

---

## 1. Overall Application Architecture

```mermaid
flowchart TB
  subgraph Browser["Browser Runtime (Standalone React 18 + Vite 5 SPA)"]
    Router["React Router v7 (BrowserRouter)"]
    Layout["Adaptive AppLayout\n(useViewport: Desktop Sidebar + Header / Mobile BottomNav + Sheets)"]

    subgraph Pages["Application Pages"]
      Dash["Dashboard (/)"]
      Hist["Transaction History (/history)"]
      Inv["Customer Investigation\n(/customer_summary, /investigate)"]
      Net["Transaction Network\n(/upi-graph, /transaction-network)"]
      Chq["Cheque Intelligence (/cheques)"]
      Bot["Investigation Assistant (/chatbot)"]
    end

    subgraph Services["Client-Side Services"]
      DataSvc["dataService.js\n(Cached JSON Fetch + Index Maps)"]
      FraudSvc["fraudDetection.js\n(6 Deterministic Rules + Heuristic Scoring)"]
      InvSvc["investigationService.js\n(Dashboard, Customer & Graph Aggregation)"]
      StoreSvc["storageService.js\n(localStorage Persistence)"]
      OcrSvc["chequeOcrService.js\n(Tesseract.js OCR + Regex Parser + Cross-Check)"]
      BotSvc["chatbotService.js\n(Local Rule-Based Query Engine)"]
    end

    subgraph GraphUtils["Graph Engine"]
      GraphBuild["networkGraphBuilder.js\n(Directed Flow Aggregation & Filtering)"]
      GraphLayout["networkLayout.js\n(Radial Ego, Cluster Packing, Collision & Edge Routing)"]
    end

    subgraph LocalData["Static Assets & Browser Storage"]
      JSON["/public/data/*.json\n(customers, merchants, transactions, cheques)"]
      Imgs["/public/assets/cheques/*.png\n(15 Synthetic Cheque Samples)"]
      LS[("window.localStorage\n(Cards, Freezes, Notes, Audit Log, Chat)")]
    end
  end

  Router --> Layout --> Pages
  Dash & Hist & Inv & Net --> InvSvc
  InvSvc --> DataSvc & FraudSvc & StoreSvc
  Net --> GraphBuild --> GraphLayout
  Chq --> OcrSvc --> DataSvc
  Chq --> Imgs
  Bot --> BotSvc --> DataSvc & FraudSvc & StoreSvc
  Bot --> StoreSvc
  DataSvc --> JSON
  StoreSvc --> LS
```

---

## 2. Routing, Intro Overlay & Code Splitting

Routing is configured in `src/App.jsx` using `react-router-dom` (`BrowserRouter`). On a fresh browser session (`window.sessionStorage.getItem('cleartrace_intro_seen') !== 'true'`), `App.jsx` mounts the full-viewport `ClearTraceIntro` overlay (`src/components/intro/ClearTraceIntro.jsx`) above the router; upon completing its 15-second sequence or clicking **Skip Intro →** (`Escape`), it persists the session flag and transitions seamlessly into the underlying Dashboard without modifying any workspace routes.

The primary Dashboard loads eagerly, while secondary and heavy workspaces (`History`, `Investigate`, `Chatbot`, `Cheques`, `UpiGraph`) are code-split via `React.lazy()` and `Suspense` for fast initial load on desktop and mobile.

| Route | Component | Purpose |
| :--- | :--- | :--- |
| `/` | `Dashboard` | KPI summary, anomaly & risk charts, recent transactions, top-risk accounts |
| `/history` | `History` | Tabbed transaction ledger, customer directory, and investigation action logs |
| `/customer_summary` | `Investigate` | Customer directory and individual customer investigation workspace (`?cust_id=`) |
| `/investigate` | `Investigate` | Alias for Customer Investigation |
| `/upi-graph` | `UpiGraph` | ReactFlow Transaction Network Intelligence (`?focus=`) |
| `/transaction-network` | `UpiGraph` | Alias for Transaction Network Intelligence |
| `/cheques` | `Cheques` | Browser-side Tesseract.js cheque OCR and synthetic dataset cross-checks |
| `/chatbot` | `Chatbot` | Local dataset-backed rule-based investigation assistant |
| `*` | `NotFoundPage` | 404 fallback page with link back to Dashboard |

---

## 3. Data Processing & Fraud Detection Workflow

```mermaid
flowchart LR
  A["Static JSON Files\n(/public/data/*.json)"] --> B["dataService.loadDataset()\nSingleton Promise Cache"]
  B --> C["In-Memory Index Maps\ncustomerMap, customerByUpi,\nmerchantMap, txnsByCustomer"]
  C --> D["fraudDetection.analyzeAllCustomers()"]
  D --> E["6 Deterministic Rules\nDevice, IP, Amount > ₹50k,\nExceeds Balance, Location, Rapid (<5m)"]
  E --> F["Per-Transaction Risk Score\n& Highest Severity"]
  F --> G["Customer Heuristic Score (0–100)\n& Risk Level (CRITICAL/HIGH/MEDIUM/LOW)"]
  G --> H["Enriched Transactions, KPIs,\nDistributions & Customer Profiles"]
```

- **Caching:** `dataService.js` fetches `customers.json`, `merchants.json`, `transactions.json`, and `cheques.json` once via `Promise.all` and caches the resolved dataset object with pre-built `Map` indexes so every page computes consistent metrics.
- **Deterministic Evaluation:** `fraudDetection.js` evaluates all six rules identically across Dashboard, History, Customer Investigation, Transaction Network, and Investigation Assistant.

---

## 4. Customer Investigation Workflow

```mermaid
flowchart TD
  Start["Select Customer\n(Directory, Search, Dashboard, or Network)"] --> Load["getCustomerInvestigation(custId)"]
  Load --> Profile["Render Customer Profile,\nAccount Baseline & KPI Strip"]
  Profile --> Tabs["Inspect Tabs:\nRisk Evidence • Transactions • Timeline • Analytics • Summary & Notes"]
  Tabs --> Evidence["Review Expected vs. Observed\nRule Evidence & Transaction Drawer"]
  Tabs --> Action{"Simulated Action?\n(Card Block / Freeze / Review)"}
  Action -- Yes --> Modal["ActionConfirmModal\n(Select Preset or Custom Reason)"]
  Modal --> Persist["storageService.js\nSave to localStorage + Append Action Log"]
  Persist --> Refresh["Live Recompute Summary &\nUpdate Investigation Timeline"]
  Tabs --> Graph["Jump to Transaction Network\n(/upi-graph?focus=UPI)"]
```

---

## 5. Transaction Network Workflow

```mermaid
flowchart LR
  Base["getTransactionNetworkBaseData()\nDataset + Fraud Analysis + Controls"] --> Filter["Apply View Mode & Filters\n(Customer / Suspicious / Full,\nSearch, Risk, Direction, Amount, Date)"]
  Filter --> Agg["Aggregate Directed Flows\n(DEBIT: Customer→Merchant,\nCREDIT: Merchant→Customer)"]
  Agg --> Layout{"Layout Strategy\n(networkLayout.js)"}
  Layout -- Customer Mode --> Radial["Radial Ego-Network\n+ 2-Hop Outer Arc Expansion"]
  Layout -- Suspicious / Full --> Cluster["Connected-Component Clustering\n+ Force Relaxation + Collision Resolution"]
  Radial & Cluster --> Route["attachEdgeRouting()\nOptimal Handles + Bidirectional Curve Offsets"]
  Route --> RF["ReactFlow Canvas\nCustom CustomerNode, MerchantNode,\nTransactionEdge + InvestigationPanel"]
```

---

## 6. Browser-Side Cheque OCR Workflow

```mermaid
flowchart LR
  Input["Cheque Image\n(Upload PNG/JPG/WEBP ≤ 10MB,\nMobile Camera, or 15 Synthetic Samples)"] --> Preview["Image Preview\n(with Fullscreen Zoom)"]
  Preview --> Tess["Tesseract.js Worker\n(Browser-Side 'eng' OCR)"]
  Tess --> Parse["parseChequeText()\nRegex Extraction\n(Blank if Unrecognized)"]
  Parse --> Edit["Editable Form Fields\n(Officer Manual Correction)"]
  Edit --> Check["crossCheckChequeFields()\nCompare vs. customers.json:\nAccount, IFSC, Balance, Date"]
  Check --> Result["MATCHED / REVIEW_NEEDED / MISMATCH\n+ Link to Customer Investigation"]
```

---

## 7. Desktop and Mobile Adaptive Architecture

```mermaid
flowchart TB
  VP["useViewport() Hook\n(rAF-throttled resize + orientationchange)"] --> Check{"viewport.width < 768px?"}
  Check -- "No (Desktop / Laptop / Tablet)" --> Desktop["Desktop Shell"]
  Desktop --> Sidebar["Collapsible Sidebar (248px / 68px)\n4 Nav Groups + Live Badges"]
  Desktop --> Header["Enterprise Header (60px)\nBreadcrumb + Ctrl+K Global Search + Officer Profile"]
  Desktop --> DViews["Multi-Column KPI Grids, Tables,\nSide Panels & Right DetailsDrawer"]

  Check -- "Yes (Mobile < 768px)" --> Mobile["Mobile Shell"]
  Mobile --> MHeader["Compact MobileHeader (56px)\nBrand + Search Trigger + More Trigger"]
  Mobile --> MViews["Single-Column Cards, Stacked Charts,\nMobileTransactionCard, BottomSheet & MobileFilterSheet"]
  Mobile --> BNav["Fixed MobileBottomNav (64px)\nHome • History • Investigate • Network • More"]
```

- **Shared Codebase:** Both desktop and mobile experiences share the exact same React pages, `services/`, `utils/`, datasets, and `localStorage` state.
- **Breakpoints (`src/hooks/useViewport.js`):**
  - Small mobile: `< 480px`
  - Large mobile: `480px – 767px`
  - Tablet: `768px – 1023px` (uses slide-over sidebar drawer)
  - Laptop: `1024px – 1439px`
  - Desktop: `>= 1440px`

---

## 8. Browser Storage Schema (`storageService.js`)

All simulated investigation state is stored under `cleartrace_v1_*` keys in `window.localStorage` (plus `cleartrace_sidebar_collapsed` for sidebar preference):

| Storage Key | Purpose |
| :--- | :--- |
| `cleartrace_v1_card_actions` | Simulated Credit/Debit card `ACTIVE` / `BLOCKED` status, reason, timestamp |
| `cleartrace_v1_account_freezes` | Simulated account `ACTIVE` / `FROZEN` status, reason, timestamp |
| `cleartrace_v1_investigation_notes` | Per-customer officer investigation notes |
| `cleartrace_v1_case_status` | Per-customer case status (`OPEN`, `UNDER_REVIEW`, `RESOLVED`) |
| `cleartrace_v1_review_flags` | Manual review flag toggle per customer |
| `cleartrace_v1_review_state` | Customer reviewed boolean, reason, and timestamp |
| `cleartrace_v1_action_history` | Chronological audit log (capped at 200 entries; seeded with 1 synthetic `CUST004` log) |
| `cleartrace_v1_chat_history` | Persisted Investigation Assistant conversation (capped at 60 messages) |
| `cleartrace_v1_preferences` | General UI preferences |
| `cleartrace_v1_seeded` | First-load seed marker |
