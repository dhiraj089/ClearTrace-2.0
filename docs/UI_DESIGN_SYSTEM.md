# ClearTrace 2.0 — UI Design System

ClearTrace 2.0 follows a **Modern Enterprise Banking** visual language designed for high-density financial data clarity, rapid anomaly triage, and consistent ergonomics across desktop, laptop, tablet, and mobile viewports.

All design tokens are centralized in `src/styles/tokens.css`.

---

## 1. Color Palette

### Brand & Surfaces

| Token | Hex | Usage |
| :--- | :---: | :--- |
| `--color-navy-primary` | `#142B45` | Primary brand navy, headings, primary action buttons, chart primary bars |
| `--color-navy-secondary` | `#294661` | Secondary navy accents, subheadings, secondary icons |
| `--color-btn-primary-hover` | `#203E5C` | Primary button hover state |
| `--color-bg-app` | `#F1F5F9` | Application canvas background |
| `--color-bg-card` / `--color-bg-sidebar` | `#FFFFFF` | Card, table, modal, drawer, and sidebar surfaces |
| `--color-bg-header` / `--color-bg-subtle` | `#F8FAFC` | Header bar, table headers, subtle inner containers |
| `--color-bg-selected` | `#DCE8F5` | Active navigation item and selected row background |
| `--color-border` | `#D9E2EC` | Structural borders for cards, inputs, and panels |
| `--color-divider` | `#E2E8F0` | Subtle row dividers and chart gridlines |

### Typography Colors

| Token | Hex | Usage |
| :--- | :---: | :--- |
| `--color-text-primary` | `#0F172A` | Primary headings, financial figures, table values |
| `--color-text-secondary` | `#64748B` | Subtitles, metadata labels, chart axis ticks, normal network edges |
| `--color-text-muted` | `#94A3B8` | Placeholder text, tertiary hints, footer icons |

### Semantic Risk & Status Palette

| Severity / State | Text / Stroke | Background | Border |
| :--- | :---: | :---: | :---: |
| **Critical / Fraud Red** | `#B42318` | `#FDE8E7` | `#F5C2BF` |
| **High Risk** | `#C2410C` | `#FFF0E5` | `#FBD3B6` |
| **Medium Risk / Warning** | `#B7791F` | `#FFF5D6` | `#F5DF98` |
| **Low Risk / Success** | `#15803D` | `#E8F5EC` | `#BBE2C6` |
| **Info / Analytical** | `#2563A6` | `#E6EFFA` | `#BFD6F2` |

---

## 2. Typography

- **Primary UI Font (`--font-sans`):** `Inter` (loaded via Google Fonts, weights 400–700, with system sans-serif fallback)
- **Monospace Telemetry Font (`--font-mono`):** `JetBrains Mono` (used for transaction IDs `TXNxxx`, customer IDs `CUSTxxx`, UPI handles, IP addresses, device IDs, account numbers, IFSC codes, and tabular financial figures)
- **Tabular Numerals (`.ct-tabular`):** Enforces aligned monetary columns (`₹`) across tables and KPI cards.

---

## 3. Layout Tokens & Elevation

| Property | Value |
| :--- | :--- |
| Sidebar Width (Expanded / Collapsed) | `248px` / `68px` |
| Desktop Header Height | `60px` |
| Mobile Header Height | `56px` |
| Mobile Bottom Nav Height | `64px` (plus `env(safe-area-inset-bottom)`) |
| Page Padding (Desktop) | `24px` |
| Minimum Touch Target (Mobile) | `44px` |
| Border Radii | `4px` (sm), `6px` (md), `8px` (lg), `10px` (xl) |
| Elevation | Subtle enterprise shadows (`--shadow-xs` through `--shadow-modal`) |

---

## 4. Reusable Component System

Shared primitives live in `src/components/ui/` and `src/components/layout/`:

- **Layout Shells:** `AppLayout`, `Sidebar`, `Header`, `MobileHeader`, `MobileBottomNav`, `MobileMoreMenu`, `MobileSearchSheet`
- **Data Display:** `PageHeader`, `StatCard`, `SectionCard`, `RiskBadge`, `TxnStatusBadge`, `StatusBadge`, `EmptyState`, `LoadingState`
- **Adaptive Overlays:** `DetailsDrawer` (right-side drawer on desktop, swipe-friendly bottom sheet on mobile), `BottomSheet`, `MobileFilterSheet`, `Toast`
- **Mobile Cards:** `MobileTransactionCard`, `MobileCustomerCard`
- **Workspace-Specific Modules:**
  - `src/components/investigate/`: `CustomerDirectory`, `RiskEvidencePanel`, `CustomerTransactionsTable`, `TransactionDetailsDrawer`, `InvestigationTimeline`, `CustomerAnalytics`, `ActionConfirmModal`, `InvestigationSummaryCard`
  - `src/components/network/`: `NetworkNodes` (`CustomerNode`, `MerchantNode`), `TransactionEdge`, `InvestigationPanel`, `TransactionDetailModal`

---

## 5. Desktop vs. Mobile Responsive Behavior

- **Desktop & Laptop (`>= 1024px`):** Collapsible left sidebar with 4 logical groups (`MONITOR`, `INVESTIGATE`, `ANALYZE`, `ASSIST`), sticky top header with `Ctrl + K` global search, multi-column KPI grids, full financial tables, side-by-side analytics charts, and persistent right-hand inspection drawers.
- **Tablet (`768px – 1023px`):** Slide-over sidebar drawer triggered from the header while retaining desktop table and panel ergonomics.
- **Mobile (`< 768px`):** Compact top header, 5-tab fixed bottom navigation bar (`Home`, `History`, `Investigate`, `Network`, `More`), vertically stacked cards and charts, touch-friendly ReactFlow canvas with bottom-sheet node/edge inspector, mobile camera upload in Cheque Intelligence, and a native-feeling conversation view for the Investigation Assistant.
