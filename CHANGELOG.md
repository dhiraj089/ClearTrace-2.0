# Changelog

All notable changes to ClearTrace are documented in this file.

## [2.0.0] — 2026-12-07

### Architectural Modernization

- **Standalone React + Vite Architecture:** Consolidated ClearTrace into a single frontend-only React 18 + Vite 5 SPA with React Router v7 and code-split lazy routes.
- **Legacy Backend Removal:** Removed the legacy Flask server (`app.py`), Python runtime dependencies (`requirements.txt`, `venv`), SQLite databases (`cleartrace.db`), standalone HTML pages, PDF report generation (`fpdf2`), voice synthesis (`gTTS`), Gmail SMTP alerting, and Gemini API SDK integration.
- **Client-Side Fraud Detection Engine:** Migrated all six deterministic fraud detection rules (`DEVICE_MISMATCH`, `IP_MISMATCH`, `HIGH_AMOUNT`, `EXCEEDS_BALANCE`, `LOCATION_MISMATCH`, `RAPID_TRANSACTION`) to `src/services/fraudDetection.js`, adding transparent 0–100 heuristic risk scoring and fixing legacy critical-anomaly filtering bugs.
- **Centralized Synthetic Datasets:** Exported curated synthetic datasets (`customers.json`, `merchants.json`, `transactions.json`, `cheques.json`) and 15 synthetic cheque PNGs into `public/`, loaded via a cached singleton `dataService.js`.
- **Browser Storage Persistence:** Replaced SQLite action tables with `window.localStorage` persistence (`storageService.js`) for simulated card blocks, account freezes, review flags, officer notes, chronological action logs, and chat history.

### UI, Analytics & Feature Redesign

- **Modern Enterprise Banking UI:** Established a centralized token design system (`src/styles/tokens.css`) built around primary navy (`#142B45`), crisp white cards, Inter + JetBrains Mono typography, and semantic risk indicators.
- **Adaptive Desktop & Mobile Experience:** Implemented a shared codebase with `useViewport()` supporting a collapsible desktop sidebar + `Ctrl+K` global header search and a dedicated mobile layout with bottom navigation, `MobileMoreMenu`, `MobileSearchSheet`, `BottomSheet`, and `MobileFilterSheet`.
- **Transaction Network Intelligence Redesign:** Rebuilt the UPI graph explorer with ReactFlow v11, custom `CustomerNode`/`MerchantNode` components, directed aggregated `TransactionEdge` flows, Customer / Suspicious / Full network modes, radial ego-network and clustered force-relaxed layouts, filters, MiniMap, and contextual Investigation Panel.
- **Customer Investigation Workspace:** Added a full customer directory and individual investigation workspace with expected-vs-observed anomaly evidence, heuristic score breakdown, chronological timeline, customer analytics, confirmation modals for simulated actions, and live rule-based summaries.
- **Browser-Side Cheque Intelligence:** Replaced server-side OCR with client-side `tesseract.js` extraction, live progress and confidence reporting, 15 synthetic cheque samples, editable fields, and real-time local synthetic dataset cross-checks.
- **Local Investigation Assistant:** Built a deterministic, dataset-backed local query assistant (`chatbotService.js`) with persistent chat history and direct investigation deep-links (requiring no external AI API).
- **15-Second Animated Introduction:** Added a responsive, session-gated launch overlay (`src/components/intro/ClearTraceIntro.jsx`, `ClearTraceIntro.css`) depicting the Detect → Analyze → Investigate → Protect workflow, with a **Skip Intro →** button (`Escape` shortcut), automatic transition to the Dashboard, `sessionStorage` replay control (`cleartrace_intro_seen`), and a clickable developer portfolio link (`https://dhirajjadhavportfolio.vercel.app/`).

### Security & Deployment Readiness

- **Credential Remediation:** Eliminated all hardcoded API keys and SMTP credentials from the active repository and established a clean Git history with hardened `.gitignore`.
- **Deployment Configuration:** Added `vercel.json` with SPA fallback rewrites for static hosting readiness.

---

## [1.0.0] — 2026-02 (Original Hackathon Prototype)

- Initial banking fraud investigation prototype built for **Dataweb Hackathon 2026 — Generative AI Track** using Flask, SQLite, standalone HTML templates, and external API integrations.
