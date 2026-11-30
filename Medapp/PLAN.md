# FamilyHealth — Build Plan

Remote health monitoring for families. Caregivers (admins) track meds, labs, and vaccinations for members (elderly parents, kids). India-first.

## Decisions (locked)

| Area | Choice | Why |
|---|---|---|
| Mobile | **Expo (React Native), TypeScript** | One codebase → iOS + Android, OTA updates, expo-notifications for med reminders |
| Backend | **Node.js + Express, TypeScript** | User choice. REST API, JWT auth |
| Database | **PostgreSQL + Prisma** | Relational fits family/member/med/lab data; Prisma gives types shared with the app |
| File storage | **S3-compatible bucket** (AWS S3 or Cloudflare R2) | Lab report PDFs/photos; presigned URLs, never public |
| AI | **Dev: Gemini 2.5 Flash (free tier, AI Studio). Prod: cheapest capable paid model (paid Gemini Flash or Claude Haiku 4.5) — decide at launch** | Both handle PDF/image input + JSON schema output; free tier trains on inputs, so it's dev/testing with sample reports ONLY — never real user data (DPDP). ~₹1–3 per report on paid tiers |
| Push | **Expo Push Notifications** | Free, works both platforms, no FCM/APNs plumbing |
| Market | India | IAP/NIS vaccination schedule; DPDP Act compliance posture |

## Non-negotiable safety rules

1. **AI explains, never diagnoses.** Every AI summary carries a fixed disclaimer and "consult your doctor" framing. No treatment recommendations.
2. **No home-rolled drug-interaction engine.** v1 ships a *rule-based flag list* (AI cross-references lab values against the member's med list and flags "discuss with doctor" items — it does not assert interactions). A licensed database (e.g. RxNorm/openFDA or a commercial API) is a v2 decision.
3. Health data is sensitive personal data under DPDP: encrypt at rest, TLS everywhere, explicit consent screen at member creation, data export + delete account flows in v1.

---

## Data model

```
User        — id, phone/email, password_hash, name, role derived per-family
Family      — id, name, created_by
Membership  — user_id?, family_id, role (ADMIN | CAREGIVER | MEMBER), member_profile_id
MemberProfile — id, family_id, name, dob, sex, relation, is_managed (no login, e.g. infant/elder)
Medication  — id, member_id, name, strength, form, instructions, start/end, active
DoseSchedule— id, medication_id, time_of_day[], days_of_week, quantity
DoseLog     — id, schedule_id, due_at, taken_at?, status (TAKEN|MISSED|SKIPPED)
Refill      — id, medication_id, pills_remaining, refill_by_date
LabReport   — id, member_id, uploaded_by, file_key, file_type (pdf|image), status (UPLOADED|PROCESSING|READY|FAILED), report_date
LabResult   — id, report_id, test_name, value, unit, ref_low?, ref_high?, flag (NORMAL|HIGH|LOW|CRITICAL)
AiSummary   — id, report_id, summary_text, flags_json, model, created_at
Vaccination — id, member_id, vaccine_code, due_date, given_date?, status
VaccineSchedule (seed data) — code, name, due_age_weeks, country='IN'  ← IAP/NIS 2024 schedule
PushToken   — user_id, expo_token
```

Key relationships: a `User` can belong to many families; a `MemberProfile` may have no `User` at all (infant, elder without phone). All authorization checks resolve through `Membership.role` on the family.

## Roles & permissions

| Action | ADMIN | CAREGIVER | MEMBER |
|---|---|---|---|
| Add/remove members, invite | ✅ | ❌ | ❌ |
| Manage meds/labs for any member | ✅ | ✅ | own only |
| View dashboard (all members) | ✅ | ✅ | own only |
| Member Mode (simplified UI) | — | — | default |

---

## API surface (Express)

```
POST /auth/register  /auth/login  /auth/refresh
GET/POST /families            POST /families/:id/invite
GET/POST /families/:id/members
GET/POST /members/:id/medications      PATCH /medications/:id
POST /medications/:id/doses/:logId     (mark taken/skipped)
POST /members/:id/reports              (presigned upload → then POST /reports/:id/analyze)
GET  /reports/:id                      (results + AI summary)
GET  /members/:id/trends?test=HbA1c    (LabResult time series)
GET/POST /members/:id/vaccinations
POST /push/register
```

Auth: short-lived JWT + refresh token. Every member-scoped route middleware-checks `Membership`.

## Core logic flows

### 1. Lab report → AI analysis (the differentiator)

```
App: pick PDF/photo → GET presigned URL → PUT to S3 → POST /reports/:id/analyze
Server (async job):
  1. Fetch file from S3, base64 it
  2. Claude call #1 (extraction): document/image block + structured output
     → { report_date, results: [{test_name, value, unit, ref_low, ref_high}] }
  3. Compute flags server-side (value vs ref range) — deterministic, not AI
  4. Claude call #2 (summary): extracted results + member age/sex + active med list
     → plain-English summary, "worth discussing with doctor" list, NO diagnosis
  5. Save LabResult rows + AiSummary, set status READY, push notify caregiver
Trends: pure SQL over LabResult (test_name normalized during extraction).
```

Model specifics:
- Dev on **Gemini 2.5 Flash** (AI Studio free tier — no card needed): PDF/image as inline base64 parts, `responseSchema` for guaranteed-valid JSON extraction. Free tier trains on inputs → sample reports only, never real user data.
- Prod: swap to a paid model (paid Gemini Flash or Claude Haiku 4.5) before real users. Same pipeline shape either way — it's a two-function swap, no provider abstraction.
- Summary prompt is a frozen system prompt with the disclaimer baked in; member data goes in the user turn.
- Handle refusals/schema-mismatch/oversized files → status FAILED, show "couldn't read this report, try a clearer photo."

### 2. Medication reminders

```
DoseSchedule → nightly job materializes next 48h of DoseLog rows (due_at in member's TZ)
Cron (every 5 min): DoseLog due & unnotified → Expo push to member + linked caregivers
Missed: due_at + 60 min without taken_at → status MISSED → alert caregiver
Refills: pills_remaining decremented per TAKEN log; ≤ 5 days supply → refill push
```
Server-side cron, not local notifications — caregivers must see misses even when the member's phone is off. `node-cron` in-process for v1; move to a queue when scale demands.

### 3. Dashboard status (admin home)

Per member, computed on read (no stored "status" to drift):
- 🔴 missed dose today / CRITICAL lab flag / overdue vaccine > 30 days
- 🟡 refill due / new report awaiting review / vaccine due ≤ 14 days
- 🟢 otherwise

### 4. Vaccination tracker

Seed `VaccineSchedule` with IAP/NIS rows. On child member creation: generate `Vaccination` rows (dob + due_age_weeks). Timeline UI = given vs upcoming vs overdue. Push at due-14d and overdue.

### 5. Member Mode

Not a separate app — a UI mode (role MEMBER, or toggle for demos):
- Home = today only: next dose (big card, "Mark as taken" ≥ 64pt touch target), today's appointments
- Font scale 1.4×, high-contrast theme tokens, no nested navigation (single stack, 2 levels max)
- Labs shown as AI summary only ("Your sugar levels look stable") — no tables

---

## Design direction

Design read: **trust-first health app for two audiences** — caregivers scanning many members' status, and elderly members who need one glanceable screen. That means calm, low-variance, low-motion design; clarity beats cleverness everywhere. (Web "taste" rules applied where they transfer; layout/interaction patterns follow Apple HIG / Material since this is native mobile.)

**Palette — one accent, locked.**
- Base: cool neutrals (zinc scale). No pure black/white — off-black `#111318`, off-white `#FAFAF9`.
- Accent: one desaturated **deep teal** (`#0F766E` family) for actions and interactive elements. Used identically on every screen. No purple, no gradients, no glows.
- Status colors are *semantic only*, never decorative: red = missed/critical, amber = due/attention, green = on-track. A colored dot appears only when it carries real state (dashboard badges, dose status) — nowhere else.
- Dark mode from day one (tokens, not hardcoded colors); Member Mode adds a high-contrast token set (WCAG AAA for body text).

**Typography.**
- System fonts (SF Pro / Roboto) — deliberate, not lazy: they get OS Dynamic Type/font-scaling for free, which Member Mode depends on. One optional display face for headings if branding demands it later; no serifs.
- Numbers in health contexts (lab values, doses) use tabular figures so columns align.
- Member Mode: base font scale 1.4×, headings never more than 2 lines, max ~20 words per screen of instruction text.

**Shape & surface — one system.**
- One corner radius everywhere: 12px cards/inputs, pill only for primary action buttons. Never mixed per-screen.
- Cards only where elevation means something (a member on the dashboard, a report). Lists use hairline dividers or spacing, not card-in-card nesting.
- Shadows: single soft tinted shadow token, or none. No stacked elevations.

**Motion.** Minimal (intensity ~2–3): state transitions and feedback only — press feedback (scale 0.98), skeleton loaders shaped like final content, a single subtle check animation on "dose taken." Everything honors the OS reduce-motion setting. No perpetual/looping animation anywhere; this app is about calm.

**Interactive states are part of every component, not an afterthought:** loading (skeletons), empty ("No reports yet — upload the first one" with the action inline), error (inline under the field / retry card for AI failures), success. A screen isn't done with only its happy path.

**Anti-slop rules that carry over:** no em-dashes in UI copy; no fake-precise numbers in mockups; no decorative labels/eyebrows; no emoji in UI chrome; one icon family (Phosphor via `phosphor-react-native`, strokeWidth locked at 1.5); real content in every state, placeholder text never ships.

## App structure (Expo)

```
app/                        # expo-router
  (auth)/login, register
  (admin)/dashboard, member/[id]/(meds|labs|vaccines), settings
  (member)/today, my-health
src/
  api/          # typed client (hand-rolled fetch wrapper; types from shared package)
  components/   # StatusBadge, DoseCard, TrendChart (victory-native), UploadSheet
  stores/       # zustand: session, activeFamily
  theme/        # tokens incl. high-contrast + large-text variants
```

State: zustand + react-query (server cache). No Redux.

## Repo layout

```
medapp/
  apps/mobile/     # Expo
  apps/api/        # Express + Prisma
  packages/shared/ # zod schemas → API validation + app types (one source of truth)
```

---

## Build order

**Phase 1 — skeleton (foundation for everything)** ✅ done
Monorepo, Prisma schema, auth, families/members CRUD, role middleware, app shell with both UI modes, member onboarding + consent screen.

**Phase 2 — medications** ✅ done
Med/schedule CRUD, dose materialization job, mark-taken flow, Expo push pipeline, missed-dose caregiver alerts, refill countdown.

**Phase 3 — AI labs** ✅ done
Local-disk upload flow (S3 swap documented, see `apps/api/src/reports.ts`), Gemini extraction + summary calls, server-side flags, report screen, trends chart (victory-native on native, bar fallback on web), disclaimer baked into the AI prompt and shown on-screen.

**Phase 4 — vaccinations + polish** ✅ done
IAP/NIS schedule seed (`apps/api/prisma/seed.ts`), auto-generated timeline for members under 18, timeline UI with mark-given, vaccine due/overdue push reminders, data export + delete-account endpoints and settings screen, EAS build profiles scaffolded (`apps/mobile/eas.json`) — actual TestFlight/Play submission needs your own Apple/Google developer accounts, not run here.

Each phase ships usable. 3 and 4 are independent — parallelize if there are two of you.

## v1 explicitly excludes
Doctor/telehealth integration, licensed drug-interaction DB, wearables/vitals ingest, OCR fallback service (Claude vision is the OCR), multi-language UI (English first; Hindi in v2), offline-first sync.

## Open items
- ~~Auth method~~ → **decided: email/password** (with refresh tokens; password reset via email link)
- Hosting: deferred — single VPS vs managed (Render/Railway), either fine at v1 scale
- DPDP: confirm whether a Consent Manager registration is needed at your scale (likely not for v1)
- Prod AI model: pick paid Gemini Flash vs Claude Haiku 4.5 at launch (cost/quality check on real report samples)
