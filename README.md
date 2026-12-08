<p align="center">
  <img src="public/branding/cleartrace-logo.png" alt="ClearTrace Official Logo" width="320" />
</p>

# ClearTrace 2.0

**Banking Fraud Investigation & Transaction Intelligence Platform**

Developed by [Dhiraj Jadhav](https://dhirajjadhavportfolio.vercel.app/)

- **Live Demo:** [https://clear-trace-2-0.vercel.app/](https://clear-trace-2-0.vercel.app/)
- **Portfolio:** [https://dhirajjadhavportfolio.vercel.app/](https://dhirajjadhavportfolio.vercel.app/)

A responsive banking fraud investigation platform featuring rule-based anomaly detection, interactive transaction networks, customer risk analysis, browser-side cheque OCR, and a local investigation assistant.

## Live Demo

Experience ClearTrace 2.0 directly in your browser.

[![Live Demo](https://img.shields.io/badge/Live_Demo-ClearTrace_2.0-142B45?style=for-the-badge&logo=vercel&logoColor=white)](https://clear-trace-2-0.vercel.app/)

**Website:** https://clear-trace-2-0.vercel.app/

The application supports both desktop and mobile devices, with a responsive interface and a 15-second animated introduction.

## Project Overview

Financial fraud investigators need fast visibility into anomalous transactions, entity-to-merchant money flows, customer baseline telemetry, and document cross-checks without navigating fragmented tools.

**ClearTrace 2.0** is a standalone financial technology and cybersecurity demonstration application built with React 18 and Vite 5. It models an enterprise banking fraud investigation workspace using curated synthetic datasets, six deterministic anomaly detection rules, ReactFlow transaction network analysis, client-side Tesseract.js cheque OCR, and persistent browser-based investigation state.

> **Demonstration Scope:** ClearTrace 2.0 is a standalone demonstration platform powered exclusively by local synthetic data. It is **not** production banking software, does **not** connect to live bank accounts or payment rails, and does **not** run trained machine learning models or live Generative AI APIs.

---

## Project Evolution

ClearTrace originated as a hackathon prototype built for **Dataweb Hackathon 2026 — Generative AI Track** using a Flask backend, SQLite databases, standalone HTML pages, Python dependencies, PDF/TTS generation, SMTP alerts, and external AI calls.

**ClearTrace 2.0** modernizes the project into a self-contained, zero-backend React + Vite application:

- Removed Flask, Python runtime dependencies, SQLite databases, legacy HTML pages, PDF/voice generation, SMTP integration, and external AI API calls.
- Migrated all six deterministic fraud detection rules to JavaScript (`src/services/fraudDetection.js`) with transparent 0–100 heuristic scoring.
- Consolidated curated synthetic banking datasets (`customers.json`, `merchants.json`, `transactions.json`, `cheques.json`) and 15 cheque sample images in `public/`.
- Replaced database persistence with structured `window.localStorage` state (`src/services/storageService.js`).
- Redesigned the UI into a Modern Enterprise Banking design system supporting both desktop/laptop and mobile viewports from a single codebase.
- Rebuilt Transaction Network Intelligence using ReactFlow v11 with custom nodes, directed flow aggregation, and automatic layouts.
- Implemented browser-side Cheque OCR (`tesseract.js`) and a local dataset-backed Investigation Assistant.

---

## Key Features

- **15-Second Animated Introduction (`ClearTraceIntro`)**: Session-gated launch experience illustrating live UPI screening through a four-stage narrative (**Detect → Analyze → Investigate → Protect**), complete with animated KPI counters, rule-trigger highlights, a miniature network cut animation, a protective shield transition into the official circular ClearTrace brand mark, a persistent **Skip Intro →** button (`Escape` key supported), automatic fade transition into the Dashboard, and clickable developer attribution (**Developed by [Dhiraj Jadhav](https://dhirajjadhavportfolio.vercel.app/)**).
- **Official Brand Identity & Mobile Web App Icons**: Unified ClearTrace horizontal logo and circular symbol across desktop/collapsed sidebar, headers, loading states, browser favicons, `manifest.webmanifest` (`standalone` display mode), and a 180 × 180 opaque-white `apple-touch-icon.png` for iPhone Home Screen installation via Safari.
- **Dashboard & Investigation Insights (`/`)**: Executive KPI cards (Flagged Transactions, Critical Risk Accounts, Total Transactions, Total Amount at Risk), Anomaly Type Distribution bar chart, Risk Severity Distribution doughnut chart, mobile Transaction Activity Trend filled line/area chart, searchable/filterable Recent Transactions table with inspection drawer, and Top Risk Accounts list.
- **Transaction History (`/history`)**: Tabbed ledger covering Transactions (search, status/risk/date filters, column sorting, pagination, detail drawer), Customer Records (with direct simulated card/account actions), and chronological Investigation Activity Logs.
- **Customer Investigation (`/customer_summary`, `/investigate`)**: Searchable customer directory and individual investigation workspace featuring baseline account telemetry, expected-vs-observed rule evidence, 0–100 heuristic score with formula breakdown, chronological timeline, customer analytics, live rule-based summaries, officer notes, and confirmation-gated simulated card blocks, account freezes, and review toggles.
- **Transaction Network Intelligence (`/upi-graph`, `/transaction-network`)**: Interactive ReactFlow graph with Customer Network (radial ego-network + 2-hop expansion), Suspicious Network, and Full Network (clustered force-relaxed) modes, directed flow aggregation, logarithmic stroke scaling, search and multi-attribute filters, MiniMap, fullscreen mode, and contextual Investigation Panel.
- **Cheque Intelligence (`/cheques`)**: Browser-side Tesseract.js OCR with live progress and confidence score, drag-and-drop / mobile camera upload, 15 synthetic sample cheques, zoomable image preview, 8 editable fields, and automatic local Account/IFSC/Balance cross-checks.
- **Investigation Assistant (`/chatbot`)**: Local rule-based query engine (no external AI API) answering questions about suspicious transactions, critical anomalies, high-value transactions, specific `TXNxxx` explanations, customer profiles, and local blocked/frozen states with persistent chat history and deep-links.

---

## Application Screenshots

### Desktop & Laptop Experience (`1440 × 900`)

| Dashboard | Transaction History |
| :---: | :---: |
| ![Dashboard Desktop](docs/screenshots/dashboard-desktop.png) | ![Transaction History Desktop](docs/screenshots/history-desktop.png) |

| Customer Investigation | Transaction Network Intelligence |
| :---: | :---: |
| ![Customer Investigation Desktop](docs/screenshots/investigation-desktop.png) | ![Transaction Network Desktop](docs/screenshots/transaction-network-desktop.png) |

| Cheque Intelligence | Investigation Assistant |
| :---: | :---: |
| ![Cheque Intelligence Desktop](docs/screenshots/cheque-intelligence-desktop.png) | ![Investigation Assistant Desktop](docs/screenshots/assistant-desktop.png) |

---

### Mobile Experience

Both desktop and mobile interfaces share the same React codebase, local data services, fraud detection engine, and browser storage, adapting automatically via `useViewport()` (`< 768px` mobile breakpoint).

| Dashboard | Transaction History | Customer Investigation |
| :---: | :---: | :---: |
| ![Dashboard Mobile](docs/screenshots/dashboard-mobile.png) | ![History Mobile](docs/screenshots/history-mobile.png) | ![Investigation Mobile](docs/screenshots/investigation-mobile.png) |

| Transaction Network | Cheque Intelligence | Investigation Assistant |
| :---: | :---: | :---: |
| ![Network Mobile](docs/screenshots/transaction-network-mobile.png) | ![Cheques Mobile](docs/screenshots/cheque-intelligence-mobile.png) | ![Assistant Mobile](docs/screenshots/assistant-mobile.png) |

**Adaptive Highlights:**
- **Desktop & Laptop (`>= 1024px`):** Collapsible sidebar (`248px` / `68px`), enterprise header with `Ctrl + K` global search, multi-column KPI grids, financial tables, side-by-side charts, and right-side inspection drawers.
- **Mobile (`< 768px`):** Compact header, 5-tab fixed bottom navigation (`Home`, `History`, `Investigate`, `Network`, `More`), `MobileMoreMenu` and `MobileSearchSheet` drawers, stacked KPI/chart cards, `MobileTransactionCard`, `MobileFilterSheet`, touch-friendly graph canvas with `BottomSheet` inspection, and mobile camera capture for cheques.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **UI Framework** | React `18.3.1` |
| **Build Tool & Dev Server** | Vite `5.4.21` (`@vitejs/plugin-react`) |
| **Routing** | React Router DOM `7.13.1` (`BrowserRouter`, lazy-loaded routes) |
| **Charts & Analytics** | Chart.js `4.5.1` + `react-chartjs-2` `5.3.1` |
| **Graph Visualization** | ReactFlow `11.11.4` |
| **Browser-Side OCR** | Tesseract.js `5.1.1` |
| **Icons** | Lucide React `0.575.0` |
| **Styling** | Custom CSS Design Tokens (`src/styles/tokens.css`), Tailwind CSS `4.2.2`, Inter & JetBrains Mono |
| **Linting** | ESLint `9.39.3` (`eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`) |
| **Persistence** | Browser `window.localStorage` + static JSON datasets |

---

## System Architecture

```mermaid
flowchart TB
  subgraph Browser["Browser Runtime (React 18 + Vite 5 SPA)"]
    Router["React Router v7"]
    Layout["Adaptive AppLayout\n(Desktop Sidebar + Header / Mobile BottomNav + Sheets)"]
    Pages["6 Workspaces:\nDashboard • History • Investigate • Network • Cheques • Assistant"]

    subgraph Services["Client-Side Services"]
      DataSvc["dataService.js\n(Cached JSON + Index Maps)"]
      FraudSvc["fraudDetection.js\n(6 Deterministic Rules + Heuristic Score)"]
      InvSvc["investigationService.js"]
      StoreSvc["storageService.js\n(localStorage)"]
      OcrSvc["chequeOcrService.js\n(Tesseract.js)"]
      BotSvc["chatbotService.js\n(Local Rules)"]
    end

    Graph["networkGraphBuilder.js + networkLayout.js\n(ReactFlow Graph & Layout Engine)"]
    Assets["/public/data/*.json + /public/assets/cheques/*.png"]
    LS[("window.localStorage")]
  end

  Router --> Layout --> Pages
  Pages --> InvSvc & OcrSvc & BotSvc & Graph
  InvSvc --> DataSvc & FraudSvc & StoreSvc
  OcrSvc --> DataSvc
  BotSvc --> DataSvc & FraudSvc & StoreSvc
  DataSvc --> Assets
  StoreSvc --> LS
```

For detailed component hierarchies and additional diagrams, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Application Workflow

```mermaid
flowchart LR
  Load["Load Synthetic JSON\n(dataService.js)"] --> Rules["Evaluate 6 Rules\n(fraudDetection.js)"]
  Rules --> Triage["Dashboard & History\nTriage Flagged Activity"]
  Triage --> Inv["Customer Investigation\nReview Expected vs. Observed"]
  Triage --> Net["Transaction Network\nInspect Directed Money Flows"]
  Inv --> Action["Simulate Card Block / Freeze /\nAdd Notes (localStorage)"]
  Action --> Audit["Update Timeline &\nInvestigation Activity Logs"]
```

---

## Fraud Detection Rules

ClearTrace 2.0 evaluates every transaction with six deterministic rules in `src/services/fraudDetection.js`:

| # | Rule Code | Condition | Severity | Weight |
| :-: | :--- | :--- | :---: | :---: |
| 1 | `DEVICE_MISMATCH` | Transaction device ID differs from customer registered device ID | `HIGH` | `3` |
| 2 | `IP_MISMATCH` | Transaction IP address differs from customer registered IP address | `MEDIUM` | `2` |
| 3 | `HIGH_AMOUNT` | Transaction amount strictly exceeds `₹50,000` | `HIGH` | `3` |
| 4 | `EXCEEDS_BALANCE` | Transaction amount exceeds customer available account balance | `CRITICAL` | `4` |
| 5 | `LOCATION_MISMATCH` | Transaction city differs from customer home branch city | `MEDIUM` | `2` |
| 6 | `RAPID_TRANSACTION` | Consecutive customer transactions occur `> 0s` and `< 300s` (5 minutes) apart | `HIGH` | `3` |

- **Customer Risk Levels:** Determined by peak single-transaction score (`>= 6` Critical, `>= 4` High, `>= 2` Medium, `< 2` Low).
- **Heuristic Score (`0–100`):** Combines Peak Severity (`0–60`), Flagged Frequency (`0–25`), and Rule Breadth (`0–15`). This is a transparent deterministic heuristic, **not** a machine learning probability.
- **Suspicious vs. Confirmed Fraud:** Flagged transactions represent suspicious indicators for analyst review, not confirmed fraud.

See [docs/FRAUD_DETECTION.md](docs/FRAUD_DETECTION.md) for full formulas and synthetic examples.

---

## Transaction Network

The Transaction Network Intelligence workspace (`/upi-graph`) renders customer-merchant payment relationships with ReactFlow:

- **View Modes:** Customer Network (radial ego-network with 2-hop outer-arc expansion), Suspicious Network (flagged clusters), and Full Network (component clustering + force-directed collision-free layout).
- **Directed Aggregation:** `DEBIT` flows (`Customer → Merchant`) and `CREDIT` flows (`Merchant → Customer`) are aggregated per directed pair with exact totals and transaction counts, eliminating double-counting.
- **Risk Highlighting:** Suspicious flows highlight in Fraud Red (`#B42318`); edge width scales logarithmically with transaction amount.
- **Investigation Panel:** Selecting any node or edge opens entity/flow metrics, connected transaction breakdowns, a detailed transaction modal, and one-click links to Customer Investigation.

---

## Cheque Intelligence

The Cheque Intelligence workspace (`/cheques`) runs optical character recognition directly in the browser via `tesseract.js` (`eng` trained model):

- Supports `PNG`, `JPG`, and `WEBP` uploads (up to 10 MB), mobile camera capture, and 15 bundled synthetic sample cheques.
- Displays live OCR progress, confidence percentage, zoomable image preview, raw OCR text, and 8 editable extracted fields. Unrecognized fields remain blank rather than fabricated.
- Automatically cross-checks Account Number, IFSC Code, Balance Sufficiency, and Cheque Date against `public/data/customers.json`.
- **Important Limitation:** Browser-side OCR and local synthetic dataset checks **do not verify physical cheque authenticity, detect signature/document forgery, or confirm real banking fraud**.

---

## Investigation Assistant

The Investigation Assistant (`/chatbot`) is a **local deterministic rule-based assistant** (`src/services/chatbotService.js`) backed directly by the synthetic dataset and browser `localStorage` state. It does **not** call Gemini, OpenAI, or any live Generative AI API.

Supported queries include suspicious transaction listings, critical anomalies, high-value transactions (`> ₹50,000`), specific transaction explanations (e.g. `Explain TXN063`), customer lookups by ID/UPI/name, blocked card & frozen account checks, and dataset summaries, with persisted local chat history.

---

## Dataset

All bundled data in `public/data/` is **100% synthetic demonstration data** verified directly against the fraud engine:

- **40** synthetic customer records (**36** active customers with transactions; 4 with 0 transactions)
- **20** synthetic merchants
- **80** synthetic UPI transactions (`2025-01-02` to `2026-02-08`, total volume `₹16,36,519.33`)
- **11** flagged transactions across **8** customers (`LOCATION_MISMATCH`: 6, `HIGH_AMOUNT`: 4, `IP_MISMATCH`: 4, `DEVICE_MISMATCH`: 3, `EXCEEDS_BALANCE`: 2, `RAPID_TRANSACTION`: 0 in seed data)
- **4** critical-risk customer accounts (`₹5,79,853.49` total amount at risk)
- **15** synthetic sample cheques (`public/data/cheques.json` + `public/assets/cheques/cheque_001.png`–`cheque_015.png`)

See [docs/DATASET.md](docs/DATASET.md) for complete field schemas.

---

## Project Structure

```text
ClearTrace-2.0/
├── docs/
│   ├── screenshots/                # Desktop (1440x900) & mobile screenshots
│   ├── ARCHITECTURE.md             # System architecture & Mermaid diagrams
│   ├── DATASET.md                  # Synthetic dataset schema & verified counts
│   ├── FEATURES.md                 # Verified feature reference
│   ├── FRAUD_DETECTION.md          # Deterministic rules & heuristic scoring
│   ├── FRONTEND_ARCHITECTURE.md    # Frontend consolidation notes
│   ├── MIGRATION_REPORT.md         # Prototype-to-2.0 migration report
│   ├── TESTING.md                  # Verification & testing summary
│   └── UI_DESIGN_SYSTEM.md         # Enterprise banking tokens & components
├── public/
│   ├── assets/cheques/             # 15 synthetic cheque PNG samples
│   └── data/                       # customers, merchants, transactions, cheques JSON
├── src/
│   ├── components/
│   │   ├── intro/                  # 15-second animated launch intro overlay
│   │   ├── investigate/            # Customer investigation modules
│   │   ├── layout/                 # Desktop & mobile adaptive navigation shells
│   │   ├── network/                # ReactFlow custom nodes, edges & panels
│   │   └── ui/                     # Shared enterprise UI primitives & sheets
│   ├── hooks/
│   │   └── useViewport.js          # Responsive viewport breakpoint hook
│   ├── pages/
│   │   ├── Chatbot.jsx             # Local Investigation Assistant
│   │   ├── Cheques.jsx             # Browser-side Cheque OCR workspace
│   │   ├── Dashboard.jsx           # Executive investigation overview
│   │   ├── History.jsx             # Transactions, Customers & Action Logs
│   │   ├── Investigate.jsx         # Customer Directory & Investigation
│   │   └── UpiGraph.jsx            # Transaction Network Intelligence
│   ├── services/
│   │   ├── chatbotService.js       # Local rule-based query processor
│   │   ├── chequeOcrService.js     # Tesseract.js OCR & cross-checks
│   │   ├── dataService.js          # Cached static JSON loader
│   │   ├── fraudDetection.js       # 6 deterministic rules & heuristic scoring
│   │   ├── investigationService.js # Cross-workspace aggregation service
│   │   └── storageService.js       # localStorage persistence layer
│   ├── styles/                     # Design tokens, mobile, network & investigation CSS
│   ├── utils/                      # Graph builder & deterministic layout engines
│   ├── App.jsx                     # Router & lazy route boundaries
│   ├── index.css                   # Base styles & component classes
│   └── main.jsx                    # Application entry point
├── .gitignore
├── CHANGELOG.md
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
├── README.md
├── vercel.json                     # SPA fallback rewrite config for static hosting
└── vite.config.js
```

---

## Installation

### Prerequisites

- **Node.js** `>= 18.x` (verified on `v24.15.0`)
- **npm** `>= 9.x` (verified on `11.12.1`)

### Setup

```bash
git clone https://github.com/dhiraj089/ClearTrace-2.0.git
cd ClearTrace-2.0
npm ci
```

---

## Running Locally

Start the Vite development server:

```bash
npm run dev
```

Open the local URL displayed by Vite (typically `http://localhost:5173`).

---

## Production Build

Verify linting, build the optimized production bundle, and preview locally:

```bash
npm run lint
npm run build
npm run preview
```

---

## Mobile Testing

To test the responsive mobile layout on a physical smartphone over a **trusted local Wi-Fi network**:

```bash
npm run dev -- --host 0.0.0.0
```

1. Ensure both your computer and smartphone are connected to the same trusted local Wi-Fi network.
2. Open the **Network** URL displayed in the Vite terminal output (e.g., `http://<local-ip>:5173`) on your phone's browser.
3. **Security Note:** Do not expose this unauthenticated demonstration server to public or untrusted networks.

---

## Security and Privacy

- **Synthetic Data Only:** All customer profiles, UPI handles, account numbers, merchants, transactions, and cheque images are synthetic demonstration records.
- **No Secrets or External APIs:** Zero API keys, SMTP passwords, or backend credentials are required or stored in this repository.
- **Local Simulations Only:** Card blocking, account freezing, review flags, and officer notes update browser `localStorage` only and have no effect on real banking systems.

---

## Current Limitations

- **No Live Banking Integration:** Operates exclusively on static local synthetic JSON files.
- **No Real Account Blocking or Freezing:** All card and account controls are local browser simulations.
- **No Production Authentication:** Displays a static demonstration officer identity with no login or RBAC.
- **No Machine Learning Inference:** Uses six deterministic rules and a transparent heuristic formula rather than a trained ML/DL model.
- **No Live Generative AI:** The Investigation Assistant is a local rule-based query engine.
- **OCR Limitations:** Client-side Tesseract.js accuracy depends on image clarity and cannot validate physical cheque security features or signatures.
- **Browser-Storage Limitations:** Investigation state persists per browser/device via `localStorage` and clears if site data is reset.
- **Synthetic-Data Limitations:** Seed dataset contains 80 transactions (with 0 rapid-fire `< 5 min` pairs in the default seed, though the rule is active).

---

## Future Enhancements (Planned)

- **Fraud Alerts Center** — Dedicated alert triage queue with SLA tracking and escalation workflows.
- **Case Management** — Multi-analyst case assignment, evidence bundling, and audit exports.
- **Secure Backend & Database Integration** — Authenticated API services with relational/graph database persistence.
- **Authentication & Role-Based Access Control (RBAC)** — Analyst, supervisor, and auditor permissions.
- **Machine Learning & Explainable AI** — Supervised/unsupervised anomaly scoring paired with SHAP/feature attributions.
- **Secure Server-Proxied Generative AI** — Optional LLM investigation copilot connected via `registerAssistantProvider()`.
- **Advanced Graph Analytics** — Multi-hop ring detection, PageRank/centrality scoring, and temporal flow playback.

---

## Author

**Dhiraj Jadhav**  
Portfolio: [https://dhirajjadhavportfolio.vercel.app/](https://dhirajjadhavportfolio.vercel.app/)  
GitHub: [https://github.com/dhiraj089](https://github.com/dhiraj089)

---

## Acknowledgements

ClearTrace was originally conceived and prototyped for **Dataweb Hackathon 2026 — Generative AI Track**, and subsequently redesigned into ClearTrace 2.0 as a standalone responsive React + Vite fraud investigation platform.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
