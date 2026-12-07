# ClearTrace — Frontend Architecture

## Overview

ClearTrace is a single-page application (SPA) built with **React 18**, **Vite 5**, and **React Router DOM v7**. All analytics, deterministic fraud detection, graph construction, rule-based chat queries, cheque OCR, and demonstration state persistence run entirely client-side in the browser.

## Directory Structure

```text
CLEAR-TRACE-main/
├── docs/
│   ├── FRONTEND_ARCHITECTURE.md
│   └── MIGRATION_REPORT.md
├── public/
│   ├── assets/
│   │   └── cheques/          # 15 synthetic cheque PNGs
│   ├── data/
│   │   ├── cheques.json      # Synthetic cheque metadata
│   │   ├── customers.json    # 40 synthetic customer profiles
│   │   ├── merchants.json    # 20 synthetic merchants
│   │   └── transactions.json # 80 synthetic transactions
│   └── vite.svg
├── src/
│   ├── components/
│   │   ├── layout/           # AppLayout, collapsible Sidebar, Header with Ctrl+K global search
│   │   ├── ui/               # Reusable PageHeader, StatCard, SectionCard, RiskBadge, DetailsDrawer, Toast
│   │   ├── investigate/      # CustomerDirectory, RiskEvidencePanel, Analytics, Timeline, Drawer, Modal
│   │   └── network/          # NetworkNodes, TransactionEdge, InvestigationPanel, TransactionDetailModal
│   ├── pages/
│   │   ├── Chatbot.jsx       # Investigation Assistant (local rule-based query workspace)
│   │   ├── Cheques.jsx       # Cheque Intelligence (browser-side Tesseract.js OCR & manual review)
│   │   ├── Dashboard.jsx     # KPIs, charts, recent transactions, top-risk list & details drawer
│   │   ├── History.jsx       # Filterable/sortable transactions, customers, action log & drawer
│   │   ├── Investigate.jsx   # Customer directory, profile, risk evidence, timeline, analytics & controls
│   │   └── UpiGraph.jsx      # ReactFlow Transaction Network Intelligence
│   ├── styles/
│   │   ├── tokens.css                # Centralized enterprise banking CSS custom properties
│   │   ├── customerInvestigation.css # Customer Investigation workspace styles
│   │   └── transactionNetwork.css    # Transaction Network Intelligence styles
│   ├── services/
│   │   ├── chatbotService.js       # Dataset-backed rule-based query engine + future AI hook
│   │   ├── chequeOcrService.js     # Tesseract.js OCR runner, parser & local cross-check
│   │   ├── dataService.js          # Cached static JSON loader & lookup maps
│   │   ├── fraudDetection.js       # 6 deterministic anomaly rules & heuristic scoring
│   │   ├── investigationService.js # Aggregated analytics, customer case & UPI graph builder
│   │   └── storageService.js       # localStorage persistence for demo actions, notes & chat
│   ├── App.jsx               # AppLayout wrapper, Routes & 404 fallback
│   ├── index.css             # Global enterprise layout shell & shared UI component styles
│   └── main.jsx              # React entry point
├── eslint.config.js
├── index.html
├── package.json
└── vite.config.js
```

## Data Flow

```mermaid
flowchart LR
    JSON["public/data/*.json"] --> DS["dataService.js (cached)"]
    DS --> FD["fraudDetection.js (6 deterministic rules)"]
    LS["Browser localStorage"] --> SS["storageService.js"]
    FD --> IS["investigationService.js"]
    SS --> IS
    IS --> Pages["Dashboard / History / Investigate / UpiGraph"]
    FD --> CS["chatbotService.js"]
    SS --> CS
    CS --> Chat["Chatbot.jsx"]
    Img["Uploaded / Sample PNG"] --> OCR["chequeOcrService.js (Tesseract.js)"]
    DS --> OCR
    OCR --> Cheques["Cheques.jsx"]
```

## Shared Services

1. **`dataService.js`**: Fetches `/data/*.json` once and caches the resolved Promise, building `Map` indexes (`customerMap`, `customerByUpi`, `merchantMap`, `txnsByCustomer`, `transactionMap`) so every page reads identical data.
2. **`fraudDetection.js`**: Implements the 6 deterministic rules (`DEVICE_MISMATCH`, `IP_MISMATCH`, `HIGH_AMOUNT`, `EXCEEDS_BALANCE`, `LOCATION_MISMATCH`, `RAPID_TRANSACTION`), heuristic risk scoring, `getCriticalAnomalies()`, and `buildRuleBasedAssessment()`.
3. **`storageService.js`**: Namespaced `localStorage` keys (`cleartrace_v1_*`) store simulated credit/debit card blocks, account freezes, manual review flags, case statuses, officer notes, action history, and chat history.
4. **`investigationService.js`**: Composes `dataService`, `fraudDetection`, and `storageService` to produce Dashboard analytics, Customer Investigation payloads, and ReactFlow graph nodes/edges with real outgoing/incoming totals.
5. **`chatbotService.js`**: Parses natural-language investigation queries against the live local dataset and `storageService`. Includes `registerAssistantProvider()` for future secure server-proxied Generative AI integration.
6. **`chequeOcrService.js`**: Runs Tesseract.js locally in the browser, extracts structured cheque fields conservatively (never fabricating missing fields), and cross-checks officer-edited values against `customers.json`.
