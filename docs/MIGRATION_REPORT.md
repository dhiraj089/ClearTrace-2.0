# ClearTrace — Phase 1 Migration Report

## 1. Summary

ClearTrace was migrated from a dual-implementation repository (legacy Flask + SQLite + standalone HTML pages in the root, plus a separate React + Vite frontend inside `frontend/`) into a **single standalone React + Vite frontend application** consolidated at the repository root.

All Flask routes, Python dependencies, SQLite databases, legacy HTML pages, PDF generation, voice synthesis, Gmail SMTP alerting, and hardcoded credentials were removed from the active application.

## 2. Backup & Credential Security

- **Local Backup:** Before removing legacy files, a sanitized copy was created outside the active application directory (`_cleartrace_legacy_backup/`, excluded via `.gitignore`).
- **Credential Exposure Identified:** Hardcoded credentials were found in legacy `app.py` (lines 21–22 for Gmail SMTP sender/app password, and line 51 for a Gemini API key). Actual values are **not** reproduced in this report and were redacted as `[REDACTED]` in the local backup.
- **Required Owner Action:** Because these credentials were stored in plaintext in `app.py`, the project owner **must revoke and rotate both the Gmail App Password and the Gemini API key immediately**. No secrets were migrated to React or `.env` files.

## 3. Permanently Removed Components

- **Flask Backend & Python Files:** `app.py`, `requirements.txt`, `test_api.py`, `run_app_5001.log`, `generate_data.py`, `Deep_Learning_Single_Layer_NN.ipynb`, `__pycache__/`.
  *(Note: `venv/` contained binaries locked by an external running `python.exe` process on the host; it is ignored in `.gitignore` and can be deleted once that host process is stopped.)*
- **Legacy Standalone HTML:** `dashboard.html`, `analytics.html`, `investigation.html`, `customer_summary.html`, `chatbot.html`.
- **SQLite Databases:** Root `cleartrace.db` and `frontend/cleartrace.db` (inspected read-only prior to removal; the single synthetic `CUST004` investigation record was migrated as a seed entry in `storageService.js`).
- **Removed Features:** PDF report generation (`fpdf2`, `generated_reports/`), voice synthesis/TTS (`gTTS`, `generated_voice/`), Gmail SMTP email alerts, Gemini API key modal and `google-generativeai` SDK, `axios` HTTP client, and Vite `/api` proxy to `localhost:5000`.

## 4. Migrated Functionality

- **Synthetic Datasets:** Exported 40 customers, 20 merchants, 80 transactions, and 15 cheque records + PNG images to `public/data/*.json` and `public/assets/cheques/*.png` (retaining only required fields).
- **6 Deterministic Fraud Detection Rules:** Migrated verbatim to `src/services/fraudDetection.js` with documented heuristic weights and risk level thresholds.
- **Persistent Demonstration State:** Migrated card blocks, account freezes, notes, case statuses, review flags, and chat history to `localStorage` via `src/services/storageService.js`.
- **Client-Side Cheque OCR:** Implemented real browser-side OCR using `tesseract.js` (`src/services/chequeOcrService.js`) with editable fields and local synthetic cross-checking.
- **Local Investigation Assistant:** Built `src/services/chatbotService.js` supporting dataset-backed queries without any backend or external API key.

## 5. Key Bugs Fixed During Migration

1. **`critical_anomalies` Never Rendered (`Investigate.jsx`):** Legacy `app.py` filtered `a.get("severity") == "CRITICAL"` on top-level anomaly objects that did not have a `severity` property. Fixed in `fraudDetection.js` (`getCriticalAnomalies`) and `Investigate.jsx`.
2. **Card Block Persistence Bug:** Legacy `app.py` stored `status = "ACTIVE"` on card blocks and returned that string, preventing blocked state from persisting. Fixed in `storageService.js` using explicit `BLOCKED` / `FROZEN` / `ACTIVE` states in `localStorage`.
3. **Hardcoded UPI Graph Panel Values (`UpiGraph.jsx`):** Replaced hardcoded `IndusInd Bank`, `₹1,50,000`, `₹45,000`, and mock `alert()` buttons with live dataset calculations and persistent React interactions. Also fixed the duplicate `marginLeft: '60px'` layout offset.
4. **Leftover Fashion Template Assets (`Chatbot.jsx`):** Removed the external Lookify fashion Unsplash background image and `PDF Report` chip.
5. **Undefined CSS Variables (`index.css`):** Added missing `--border`, `--text-pri`, `--text-sec`, `--red`, `--orange`, and `--green` tokens used across `Investigate.jsx`.
