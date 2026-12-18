# Community V2.3 design — Community vertical on the shared Group pillars

Date: 2026-12-18 · Branch: `business-v4-clean` · Status: approved for execution (Slice 1)

## Why
`momentra screens/group` documents a complete Group family: six verticals
(Trip, Wedding, Celebration, Team Offsite, Shared Living, Shared Purchase &
Goals/Pursuits) plus Community V2.3. Trip and Wedding are **complete** and are
the reference implementation. Community is the last major vertical: it reuses
the same three shared pillars instead of inventing a new system. This doc
fixes the Community-only delta so a builder can slice it without re-deriving
the shared architecture.

## The three shared pillars (proven by Trip/Wedding, do NOT rebuild)
1. **Roles & privileges — V8.9.** Four base roles (Owner/Moderator/Member/
   Viewer) + Guest participant type; five delegable duties (Treasurer,
   Event Host, Coordinator, Content Moderator, Membership Manager). Backend:
   `backend/api/src/modules/collaboration/group-roles.ts` (`GROUP_DUTIES`,
   `ROLE_ALIASES`, canonical role codes, viewer-create kinds). One role layer
   serves the whole Group family.
2. **Forms — Trip V3.9 bottom-sheet system.** The shared sheet shell, family
   tabs, amount card, category/subcategory chips, stacked people/date
   pickers, and invitation QR. Backend has no form code; forms live in the
   apps. Android: `Mobile apps/APK_NXT/app/src/main/java/com/example/momentra/
   ui/group/*` + `ui/designsystem/*`. iOS: `Mobile apps/Momentra_next/
   Momentra_next/Group/*`.
3. **Records — shared `collaboration.group_record` table (V135).** One table,
   per-vertical `kind` CHECK constraint. Backend writer:
   `backend/api/src/modules/collaboration/group-records.ts`
   (`GROUP_RECORD_KINDS`, `MONEY_KINDS = funds/fees/claims`).

## Community-only delta
What Community adds that Trip/Wedding did not cover:
- **8 setup templates** (Neighbourhood, Friends & social, Sports & fitness,
  Hobbies & interests, Learning, Volunteering, Clubs & associations, Custom)
  behind a 4-step setup (About → Features → People → Review).
- **Community record kinds** (already in `group_record` +
  `KINDS_BY_TYPE[COMMUNITY_COORDINATION]`): activities/occurrences,
  registrations/RSVP, attendance, polls, comments, issues, tasks,
  initiatives, committees, resources, reservations, shifts, funds, fees,
  claims, help, feedback, linkedMoments.
- **Ledger enforcement** (the real backend gap): contributions Pending→Posted,
  minor-unit split allocation (Equal/Exact/Percentage/Shares), claim
  reversal (reverse, never delete), available-fund / cash checks on outlays,
  fee dues vs. contributions, member statements. Money is **recorded, never
  transferred**.
- **Activity-linked money**: recurring series vs. occurrence; RSVP capacity
  + waitlist; attendance separate from registration; cancellation closes
  registrations; fee reversal is separate from cancellation.

## Slices
- **Slice 1 (this pass, one template end-to-end, pilot).** Community
  workspace + 4-step setup + Quick Add through the **existing generic
  create path**. Backend: confirm `COMMUNITY_COORDINATION` moment create +
  facets (pulse/life/memory/finance/actions) work; add migrations only if a
  column/kind is missing. Apps: make `COMMUNITY_COORDINATION` an explicit
  adapter branch (not the `default` fallthrough) and wire create →
  template pick → record entry. **Android leads; iOS mirrors** (Dec 16
  team learning). One pilot template (Neighbourhood) chosen for the walk.
- **Slice 2.** Money ledger: dedicated Fund/Fee/Claim/Contribution/Split
  sheets reusing the shared shell; backend ledger-enforcement commands +
  new migrations (V138+).
- **Slice 3.** Activities + registration/RSVP + attendance.
- **Slice 4.** Operations: polls, comments, issues/tasks, initiatives,
  committees, resources/reservations, volunteer slots.
- **Slice 5.** Release gates: full V8.9 role/duty enforcement, write
  idempotency, signed invites, concurrency tests.

## Constraints / non-goals
- No new visual system — Community reuses Trip's shared form shell.
- Backend-led, both apps in lockstep per slice; keep iOS/Android parity.
- Never apply V030 or V103 via the normal migrator; new migrations start at
  V138 and must be added to `frds/manifest/MIGRATION_ORDER.txt`.
- Do not edit generated OpenAPI/design output; change source + regenerate.
- Shared Purchase and Shared Goals stay separate verticals.
- Money is recorded, never transferred.

## Left to the builder
Slice 1 execution: locate and confirm the `COMMUNITY_COORDINATION` create
command + facet queries in the collaboration module, run the group test
subset on a **re-provisioned** disposable test DB (see Watch-out in the trail
learning l-5e1168ea), and make `COMMUNITY_COORDINATION` an explicit app
adapter branch with the Neighbourhood pilot.

## Acceptance (Slice 1)
- Backend: create a COMMUNITY_COORDINATION moment, pick the Neighbourhood
  template, add a generic record via the existing path, read it back through
  a Community facet. `npx tsc --noEmit` green; group test subset green on a
  clean test DB.
- Apps: `COMMUNITY_COORDINATION` no longer falls to `default`; setup →
  quick-add round-trips in Android first, then iOS mirrors.
