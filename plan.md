# BIBI Cars — Active development plan

> **Strategy anchor (2026-05-31):** Wave 19 — Customer Portal — is implemented **inside the existing admin shell**, NOT as a separate customer-facing surface.
>
> The architecture has **one admin with three cabinets — manager / team_lead / admin**. Every new feature must live inside that admin shell and use its design system (light theme, BIBI sidebar, Tailwind cards, Phosphor icons). The Customer Portal is a cross-cutting **read-only view of what is happening with a customer's order**, available to all three roles via `/admin/customer-portal`.

---

## ✅ Wave 18 — Communication & Notification Center + 18.1 SLA Escalation Engine (DELIVERED)

**Status:** Complete · first delivery channel layer · **79/79 backend tests pass** (Wave 18 incl. Wave 17 regression) · UI: 4 tabs (Inbox / Preferences / Analytics / SLA Engine) at `/admin/notifications-center`.

### Why Wave 18 — закриваємо петлю
До Wave 17 архітектура мала чотири шари: Observe → Analyze → Forecast → Control. Wave 17 додав п'ятий — Execute. Але без власного каналу доставки кожна нова action губилася: менеджер не дізнавався, що його призначено owner-ом, team_lead не бачив escalation, admin не отримував попередження про 7-денне зависання.

Wave 18 робить **Action → людина** маршрутизацію автоматичною. Тепер цикл повний:

```
  Risk → Action → Notification → Escalation → Resolution → Analytics
                       ↑              ↑
                    Wave 18       Wave 18.1
```

### Scope shipped — 4 таби рівно як у kickoff

1. **Inbox** — caller's notifications, paged, з фільтром "Show only unread", mark-read / dismiss / "Open action" deep-link. KPIs: total / unread / critical / overdue.
2. **Preferences** — toggle каналів (In-App завжди on, Email Phase 1, Telegram/Slack Phase 2, SMS Phase 3), digest mode (realtime / daily / weekly), mute notifications на 1h/4h/1d.
3. **Analytics** — KPIs sent / delivered / read / failed + delivery_rate + read_rate + by_channel chart + by_event top-10.
4. **SLA Engine** — три-tier threshold cards (24h / 72h / 168h), dispatch-rule catalogue (11 events × 14 rules), on-demand "Run SLA Scan" + delivery health.

### Backend (`app/wave18/`) — 6 файлів, **10 endpoints**, mounted under `/api/notifications`

* `models.py` — 11 events (`action_created` … `action_critical_overdue`), 5 channels (in_app/email/telegram/slack/sms), DISPATCH_RULES table, SLA_THRESHOLDS (24h/72h/168h), `NotificationPreferences` Pydantic.
* `dispatcher.py` — recipient resolution (`owner` / `previous_owner` / `creator` / `team_lead` / `admin`), preferences-aware channel filter, `dispatch_event(db, event, action, user, meta)` writes one row per (recipient × channel) with dedup. **Auto-registers as Wave 17 lifecycle handler** on import.
* `escalation.py` — **Wave 18.1** idempotent scanner:
  - `> 24h` → `action_overdue` notification (owner)
  - `> 72h` → re-assign to `team_lead`, bump priority to `high`, fire `action_escalated`
  - `> 7d` (168h) → re-assign to `admin`, priority becomes `critical`, fire `action_critical_overdue`
  - Dedup via embedded `escalation_log` markers on the action — two scans in a row produce zero duplicates (verified by test).
* `queries.py` — `inbox / unread_count / mark_read / mark_all_read / dismiss / analytics`. Inbox shape: items + total + unread + by_event + by_priority.
* `router.py` — 10 endpoints (see below). Uses `security.require_user` dependency.
* `__init__.py` — calls `dispatcher.register()` on import → wires Wave 17 → Wave 18 chain.

### Wave 17 hook
`app/wave17/service.py` already exposes `register_event_handler(fn)` and emits 9 lifecycle events from every mutation (`create / patch / assign / start / resolve / snooze / escalate / reopen / comment`). Wave 18's dispatcher subscribes once at startup; nothing in Wave 17 needs to change.

### API endpoints (10 total — `/api/notifications/*`)
| Method | Endpoint                                | Purpose                                                              |
|--------|------------------------------------------|----------------------------------------------------------------------|
| GET    | `/notifications/rules`                   | DISPATCH_RULES catalogue + SLA thresholds (static)                   |
| GET    | `/notifications/inbox`                   | Caller's notifications (paged, `only_unread`, `include_dismissed`)   |
| GET    | `/notifications/unread-count`            | Cheap badge counter                                                  |
| POST   | `/notifications/{id}/read`               | Mark single as read                                                  |
| POST   | `/notifications/read-all`                | Mark every unread as read                                            |
| POST   | `/notifications/{id}/dismiss`            | Hide from inbox                                                      |
| GET    | `/notifications/preferences`             | Caller channel + digest prefs                                        |
| PATCH  | `/notifications/preferences`             | Update prefs (channels merge, digest, mute_until)                    |
| GET    | `/notifications/analytics`               | Per-channel / per-event volume (last N days)                         |
| POST   | `/notifications/escalation/scan`         | **Wave 18.1** — idempotent SLA scan                                  |

### Frontend
* `pages/NotificationCenter.js` (~700 LoC) — 4 таби (Inbox / Preferences / Analytics / SLA Engine) з KPI tiles, table rows, channel badges, threshold cards, dispatch-rule grid. Token via `localStorage('token')` mirrors Auth provider.
* Route `/admin/notifications-center` (App.js).
* Layout sidebar — new nav entry "Notification Center" з іконкою Bell (між Action Center і CRM).
* `components/NotificationBell.jsx` — extended with secondary `wave18Unread` count polled every 30s from `/api/notifications/unread-count`. Badge sums legacy + Wave 18. Dropdown shows an "N action notifications · Open Notification Center →" callout when Wave 18 has items. "View all" button now routes to `/admin/notifications-center`.

### Tests
* `backend/backend_test_wave18.py` — **79 assertions, 100% PASS**, covering:
  1. Auth gate — 7 endpoints reject unauthenticated calls (401/403)
  2. Rules catalogue — 11 events, 14 rules, SLA thresholds (24/72/168), `action_critical_overdue` has 3 recipients
  3. Preferences GET defaults + PATCH (digest, channels merge not replace, mute_until round-trip)
  4. Inbox empty-state shape + unread-count endpoint
  5. **Wave 17 → Wave 18 chain** — creating an Action assigned to caller produces an `action_created` in_app notification within 400ms; row has title/body/href envelope
  6. Mark single read sets `read_at`; read-all zeros the unread count
  7. Dismiss removes from default inbox, visible with `include_dismissed=true`
  8. **Wave 18.1 SLA scan** — 10d-overdue action triggers `reminded` + `escalated_to_admin` on 1st scan, **0/0/0 on 2nd scan (idempotent)**; both `action_overdue` and `action_critical_overdue` notifications dispatched; action.priority promoted to `critical`; `escalation_log` markers set
  9. Analytics shape — total/delivered/failed/read + by_channel/by_event/by_status; delivery_rate ∈ [0,100]
 10. Regression — Wave 17 `/actions/sources` (21 rules) + `/actions/inbox` + legacy `/notifications/customer/unread-count` all still 200.

### Verification (browser smoke)
* `/admin/notifications-center` — all 4 tabs render with live data
* Inbox tab — shows 4 notifications after SLA scan: Critical overdue / Action escalated / Action overdue / Action created, each with priority + channel + age + "Open action" deep-link
* Preferences tab — channel toggles work (Email enabled, Telegram off), digest pill selector, mute "Muted until …" status
* Analytics tab — Total sent 5 · Delivered 4 · Read 1 · Failed 0 · Read rate 20% / 80% delivery, by_channel and by_event bars
* SLA Engine tab — three threshold cards (24h/72h/168h) + 11 dispatch-rule cards with channel badges
* Header bell — Wave 18 callout banner appears when there are action notifications

### Out of scope (deferred to later waves)
* **Email outbox actual SMTP/SendGrid bridge** — Wave 18 writes rows with `status="queued"` for non_in_app channels; bridge can be plugged in without changing the dispatch layer.
* **Telegram / Slack / WhatsApp / SMS implementations** — abstraction is in place (Phase 2 / Phase 3 markers in UI); each is a single dispatcher append.
* **Customer Portal 2.0** — moved to Wave 19 with Hybrid strategy (see below).

---

## ✅ Wave 17 — Action Center (DELIVERED)

**Status:** Complete · execution layer · 122/122 backend tests pass · full regression: W12C 122 + W15 129 + W16 139 + W17 122 = **512/512 PASS**.

(… unchanged …)

---

## ✅ Wave 16 — Executive Center (DELIVERED)

(… unchanged …)

---

## ✅ Wave 15 — Contract Lifecycle Management / Contract360 (DELIVERED)

(… unchanged …)

---

## ✅ Wave 12C — Forecasting 360 (DELIVERED)

(… unchanged …)

---

## ✅ Wave 19 — Customer Portal View (inside admin shell, cross-cutting) — **DELIVERED & FROZEN** 🧊

**Status:** Complete · 2026-05-31 · `/api/customer-portal/*` BFF (12 endpoints) + `/admin/customer-portal` admin page · **65/65 backend assertions PASS** · all 5 blocks rendered inside the admin shell (visually verified).

### Course correction (2026-05-31)
A first attempt built Wave 19 as a separate `/portal/*` surface with its own dark theme and a customer-side login. That was rejected by the product owner — **the architecture has ONE admin with three cabinets (manager / team_lead / admin)** and every new feature must live inside that admin shell, using the existing design system. The portal was rebuilt accordingly:

| Removed | Replaced by |
|---|---|
| `/portal/login`, `/portal` routes (dark theme, standalone) | `/admin/customer-portal`, `/admin/customer-portal/:customerId` (admin sidebar entry, light theme) |
| Customer-side `/api/portal/*` with `require_customer` (token-derived customer) | Staff-side `/api/customer-portal/*` with `require_user` (manager / team_lead / admin) — `customer_id` ALWAYS in the path |
| `pages/portal/PortalLayout / PortalLogin / PortalHome / portal.css / api.js` (custom dark UI) | `pages/CustomerPortalView.js` (mirrors `ExecutiveCenter.js` / `NotificationCenter.js` tokens — `bg-[#FAFAFA]`, `border-[#E4E4E7]`, Phosphor icons, `KpiTile` cards) |

### What shipped

**Backend (`backend/app/wave19/`, 4 files, 12 endpoints mounted at `/api/customer-portal/*`):**
| Method | Endpoint | Purpose |
|---|---|---|
| GET  | `/customer-portal/customers` | picker — search customers by name / email / phone, with `dealsCount` |
| GET  | `/customer-portal/{cid}` | customer summary (trimmed, no password) |
| GET  | `/customer-portal/{cid}/deals` | list of customer's deals (trimmed) |
| GET  | `/customer-portal/{cid}/deals/{deal_id}` | single deal detail |
| GET  | `/customer-portal/{cid}/deals/{deal_id}/delivery` | Wave 13 timeline (9 milestones) |
| GET  | `/customer-portal/{cid}/deals/{deal_id}/documents` | files list (no raw object-storage keys leaked) |
| GET  | `/customer-portal/{cid}/documents/{doc_id}/download` | staff-side download proxy, tenant-checked |
| GET  | `/customer-portal/{cid}/deals/{deal_id}/payments` | Finance360 trimmed (paid/outstanding/next due/history) |
| GET  | `/customer-portal/{cid}/notifications` | Wave 18 inbox for customer |
| GET  | `/customer-portal/{cid}/notifications/unread-count` | badge counter |
| POST | `/customer-portal/{cid}/notifications/{id}/read` | mark customer's notification as read (only mutation) |
| GET  | `/customer-portal/{cid}/home` | one-shot aggregator returning all 5 blocks |

**Frontend (`frontend/src/pages/CustomerPortalView.js`):**
* Lives inside the existing admin `<Route path="/admin">` block — uses the canonical `Layout` (sidebar + header).
* Sidebar entry "Customer Portal" added to the `crm` group in `Layout.js` (visible to manager / team_lead / admin).
* Two states:
  * **Picker** — grid of customer cards with avatar + name + email + dealsCount + phone, search field on top.
  * **Single customer view** — TE avatar bar + 5 blocks:
    1. **My Car** — vehicle photo + name + VIN + Lot + status badge + ETA + "Deal 360" deep-link.
    2. **Delivery Timeline** — 9-dot read-only Wave 13 timeline with state colours (done = emerald-500, current = indigo-500 with ring, upcoming = white), progress bar gradient.
    3. **Documents** — list with icon + label + kind + filename + Download button (links to `/api/customer-portal/{cid}/documents/{id}/download`).
    4. **Payments** — 3 KpiTiles (Paid green / Outstanding amber / Next due) + invoices table.
    5. **Notifications** — read/unread badges with "Mark read" inline action + "Open Center" deep-link.
  * Optional **Other orders** column when the customer has multiple deals (instant deal switcher).
  * Deep-links into other 360 surfaces — `Customer 360`, `Deal 360`, `Delivery 360`, `Finance 360`, `Notification Center`.

**Design tokens (matches the rest of the admin):**
* `bg-[#FAFAFA]` page background, `bg-white border border-[#E4E4E7]` cards, `rounded-2xl`, `text-[#18181B]` titles, `text-[#71717A]` hints.
* Heading icon block: `bg-gradient-to-br from-[#18181B] to-[#27272A]` with white Phosphor icon.
* Status badges via the same `SEV_TONE`-style palette as Executive Center.
* `framer-motion` enter animation, `sonner` toasts on error.

### Strategy invariants (frozen)
* **Cross-cutting** — manager, team_lead and admin all see the same view; role check via canonical `require_user` from `security.py`.
* **Read-only** — only mutation exposed is `POST /notifications/{id}/read`. All other mutation attempts return 4xx.
* **Tenant scoping in path** — `customer_id` always read from URL; service layer enforces that every deal / doc / invoice / notification belongs to it (cross-tenant access → 404, never 200).
* **No separate customer auth** — there is no customer-side login. The legacy `/api/customer-auth/*` cabinet endpoints are untouched (Wave 19 is a STAFF view of customer experience, not a customer login).
* **No raw storage keys leaked** — every document download URL is rewritten to the staff proxy.

### Backend test — `backend_test_wave19.py` (65/65 PASS)
1. Auth gate (5 endpoints reject missing token + bogus token)
2. Admin + manager login OK
3. Customer picker — admin and manager both 200; search by name finds Alice
4. Customer summary — trimmed (no password); 404 on non-existent customer
5. Deals scoped by customer_id in path — Alice sees her deal; Bob's deal accessed via Alice's path → 404
6. Delivery — 9 milestones, 4 done, currentMilestone = port_arrived; Bob's delivery under Alice's path → 404
7. Documents — 2 files, staff download URLs, no `_storage_collection` leak; cross-tenant download → 404
8. Payments — total 8500 / paid 5000 / outstanding 3500; Bob's invoice never in Alice's payments
9. Notifications — 3 visible / 3 unread; mark-read drops to 2; cross-tenant mark-read → 404
10. Home aggregator — all 5 blocks correct + manager can also call it
11. **No mutation surface** — POST/PUT/DELETE/PATCH on 6 endpoints all return 4xx

### Frontend smoke (Playwright, verified)
* Admin login via `/cabinet/login` (`admin@bibi.cars`)
* `/admin/customer-portal` — picker shows seeded `test_customer_001` (Test Customer) with 1 deal
* Click → `/admin/customer-portal/test_customer_001` → 5 blocks all visible:
  * **My Car** — 2021 BMW X5 photo, VIN `WBAJA9C50KBPORTAL`, Lot `LOT-W19-DEMO`, "IN TRANSIT" badge, ETA Jun 12 2026
  * **Delivery Timeline** — 9 dots, 5 green ✓, "6 In transit" highlighted indigo with ring, 56% progress bar
  * **Documents** — 3 files (Vehicle Sale Contract / Auction Invoice / Bill of Lading) with Download
  * **Payments** — Paid $7,700 / Outstanding $2,800 / Next due
  * **Notifications** — 2 unread (indigo border + "Mark read") + 1 read

### Files added (final state)
```
backend/app/wave19/__init__.py
backend/app/wave19/models.py
backend/app/wave19/security.py        # require_user re-export + resolve_customer helper
backend/app/wave19/service.py         # projection builders (deals/delivery/docs/payments/notifications)
backend/app/wave19/router.py          # 12 endpoints under /api/customer-portal
backend/backend_test_wave19.py        # 65/65 PASS
backend/seed_wave19_demo.py           # demo data for test_customer_001
frontend/src/pages/CustomerPortalView.js   # admin-style page (light theme, matches ExecutiveCenter)
```

### Files touched (additive)
* `backend/server.py` — single `include_router(app.wave19.router)` block (mounts `/api/customer-portal/*`)
* `backend/.env` — added `JWT_SECRET` (was missing — staff `/api/auth/login` couldn't issue tokens otherwise)
* `frontend/src/App.js` — `CustomerPortalView` import + two routes inside `/admin` group (`customer-portal` and `customer-portal/:customerId`)
* `frontend/src/components/Layout.js` — sidebar entry "Customer Portal" in `crm` group (visible to manager / team_lead / admin), `Storefront` icon import added
* `memory/test_credentials.md` — seeded staff credentials documented

### 🧊 Freeze rule (enforced from 2026-05-31)
> **Wave 19 — Customer Portal View: DELIVERED & FROZEN.**
> Further customer-experience features (chat / tickets / customer self-service uploads / deal editing from customer side) must go to **Wave 19.1** or **Wave 20** with a new kickoff spec. The `/api/customer-portal/*` surface and its `require_user` + path-scoped tenant invariants are now contract — any breakage is a regression.

---


## Wave history (delivered)

| Wave  | Scope                                                         | Status |
|-------|---------------------------------------------------------------|--------|
| W2A   | Calls Foundation — Ringostat aggregation, recording proxy     | ✅     |
| W6    | Deal Workspace v1 (10-stage pipeline, deal_timeline, health)  | ✅     |
| W7    | Manual workload rebalancing — reassignment service            | ✅     |
| W8    | Lead Workspace + canonical 8-stage Kanban + filter rail       | ✅     |
| W9    | Lead360 (lead + health + tasks + calls + timeline + cars)     | ✅     |
| W10A  | Lead Intelligence — Priority Score (A/B/C/D, 0-100) + reasons | ✅     |
| W10A  | Lead Intelligence — Smart Filters (7 business presets)        | ✅     |
| W10B  | Operational Heatmap — green / yellow / orange / red accent    | ✅     |
| W10C  | Live Collaboration via WebSocket Live Board                   | ⏸ deferred (low ROI per product owner) |
| W10A.1 | Qualification floor: new+budget=0 capped at bucket C         | ✅ 2026-05-30 |
| W11.1 | Deal Operations Center — write-actions inside Deal360         | ✅ 2026-05-30 |
| W12A  | Finance360 — Overview / Transactions / Outstanding            | ✅ 2026-05-30 |
| W12B  | Financial Health · Revenue At Risk · Manager P&L · Collections| ✅ 2026-05-30 |
| W13   | Delivery360 — milestones · carrier center · ETA · documents   | ✅ 2026-05-30 |
| W14   | Operations360 — Bottleneck Engine · Team Perf · SLA · Risk    | ✅ 2026-05-30 |
| W15   | Contract360 — lifecycle/templates/approvals/versioning        | ✅ 2026-05-30 |
| W16   | Executive Center — governance lens                            | ✅ 2026-05-30 |
| W17   | Action Center — execution layer                               | ✅ 2026-05-30 |
| W18   | Notification Center + SLA Escalation Engine                   | ✅ 2026-05-30 |
| W19   | Customer Portal 2.0 (Hybrid) — `/api/portal/*` BFF + `/portal/*` UI | ✅ 2026-05-31 🧊 |

_Updated: 2026-05-31_
