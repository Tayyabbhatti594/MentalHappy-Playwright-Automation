# Test Coverage Map

**Framework:** MentalHappy – Playwright Enterprise Automation
**Last Updated:** June 2026
**Active Spec Files:** 27 feature spec files (all active — no permanently skipped files)
**Step-Level Test Cases:** 218 across 11 modules / 113 scenarios (each `test.step` = one client-reported test case — see `docs/MentalHappy_Automation_Test_Report.xlsx`)

---

## Coverage Matrix

| Spec File | What It Covers | Personas | Tags | Project | Status |
|-----------|---------------|----------|------|---------|--------|
| `auth/login.spec.ts` | Valid login for both personas, invalid credentials, session persistence across navigation | Leader, Member | `@smoke` `@regression` `@auth` | default | Active |
| `auth/registration.spec.ts` | New account registration form, OTP bypass flow, duplicate email handling | Member | `@smoke` `@regression` `@auth` | default | Active |
| `auth/logout.spec.ts` | Session termination, redirect to login, session cleared after logout | Leader, Member | `@regression` `@auth` | default | Active |
| `auth/forgot-password.spec.ts` | Password reset email trigger (via `mh_forgotpass@mailinator.com`), reset form validation, invalid email handling | Member | `@smoke` `@member` `@auth` | default | Active |
| `onboarding/role-onboarding-matrix.spec.ts` | Onboarding flow for both Leader and Member roles — Welcome page role selection, onboarding slides (Skip and Continue paths) | Leader, Member | `@smoke` `@leader` `@member` `@auth` `@onboarding` | default | Active |
| `group/group-join-flow.spec.ts` | Group discovery → join intent → Stripe payment → member group access (TC-01 to TC-11, 11 serial steps) | Member | `@smoke` `@member` `@group` | setup-member-subscribed | Active |
| `group/group-lifecycle.spec.ts` | Group creation 4-tab wizard (Info, Schedule, Pricing, Preview) → session creation and verification — 9 serial steps | Leader | `@smoke` `@leader` `@group` `@session` | group-lifecycle | Active |
| `group/group-plan-limits.spec.ts` | Plan enforcement — group limit hit, upgrade prompt displayed, multi-group plan behavior | Leader | `@regression` `@leader` `@group` | default | Active (conditional skip if plan credentials absent) |
| `group/my-groups-tabs.spec.ts` | My Groups page — all four filter tabs (All Groups, My Groups, Joined, Following) with empty state and populated card variants — MGT-01 to MGT-13, 13 steps | Leader | `@smoke` `@leader` `@mygroups` | default | Active |
| `transitions/active-group-transition.spec.ts` | **Active plan** group-level 3-dot menu — Downgrade (Active → Listing), Reactivate (Listing → Active via Stripe), Cancel & Delete (Active → fully deleted) — 3 serial tests, ~19 steps | Leader | `@regression` `@leader` `@group` `@payment` | group-transition | Active |
| `transitions/multi-group-transition.spec.ts` | **Multi-Group ($49)** per-group lifecycle — Downgrade one group → Listing, Reactivate (My Groups → Upgrade to Active, in-place/free), Cancel & Delete one group, and plan-level Cancel Subscription (all groups → Listing) — 4 serial tests, ~16 steps | Leader | `@regression` `@leader` `@group` | group-transition | Active |
| `flows/leader-active-group-flow.spec.ts` | Full leader journey with an active paid group — from onboarding through group management | Leader | `@smoke` `@leader` `@group` `@payment` | e2e-flows | Active |
| `flows/leader-free-flow.spec.ts` | Full leader journey with a free group — creation, configuration, and member management | Leader | `@smoke` `@leader` `@group` | e2e-flows | Active |
| `flows/leader-multi-group-flow.spec.ts` | Leader managing multiple groups simultaneously — navigation, switching, and state consistency | Leader | `@regression` `@leader` `@group` | e2e-flows | Active |
| `flows/member-journey.spec.ts` | Complete member journey — discovery, joining, payment, session access, and group interaction | Member | `@smoke` `@member` `@group` `@payment` | e2e-flows | Active |
| `flows/leader-complete-lifecycle-flow.spec.ts` | Full leader journey end-to-end — Registration → OTP → Onboarding → Payment → Group Creation | Leader | `@smoke` `@leader` `@group` `@payment` | e2e-flows | Active |
| `payment/stripe-payment-validation.spec.ts` | Stripe test card gateway, payment iframe loading, form field validation, success and failure states | Leader, Member | `@smoke` `@regression` `@payment` | default | Active |
| `hosting/hosting-plan.spec.ts` | Hosting plan selection page loads, all 3 plan cards visible, Free CTA clickable, Free group popup appears — 6 serial steps | Leader | `@smoke` `@leader` `@payment` | default | Active |
| `transitions/active-plan-transition.spec.ts` | **Active plan ($19)** lifecycle via Change Plan — Downgrade ($19 → Listing), Re-activate (Listing → $19), Upgrade ($19 → $49 Multi-Group) — 3 serial tests, each with Stripe payment | Leader | `@regression` `@leader` `@payment` | plan-transition | Active |
| `transitions/multi-group-plan-downgrade.spec.ts` | **Multi-Group ($49) → Active ($19)** plan downgrade with group-selection — disabled/enabled gating, select-to-delete, confirmation modal, plan + group removal, cancel-path — 1 serial test, ~14 steps | Leader | `@regression` `@leader` `@payment` | plan-transition | Active |
| `hosting/free-group-popup.spec.ts` | Free group confirmation popup — trigger (selectFreePlan called in test 1, not beforeAll), container visibility, CTA navigation — 3 serial steps | Leader | `@smoke` `@leader` `@group` | default | Active |
| `chat/chat-send-message.spec.ts` | Multi-user chat — Member sends message, Leader receives and replies, real-time delivery verified | Leader, Member | `@smoke` `@leader` `@member` `@chat-widget` | chat | Active |
| `general/third-party-chat-widget.spec.ts` | Gleap/chat widget visibility on key pages, widget interaction, dismiss behavior | Leader, Member | `@regression` `@leader` `@member` `@chat-widget` | default | Active |
| `general/widget-kill-switch.spec.ts` | Verify chat widget does not appear during regular test runs (kill-switch active) | — | `@regression` `@core` | default | Active |
| `core/app-load.spec.ts` | Application loads without errors, baseline health check on core routes | — | `@smoke` `@core` | default | Active |
| `core/navigation-integrity.spec.ts` | All primary routes resolve correctly — no 404 or 500 errors on valid navigation | — | `@regression` `@core` | default | Active |
| `core/security-audit.spec.ts` | SEC-01 to SEC-03 — login redirect enforced, auth token not in URL, dashboard link integrity scan | — | `@smoke` `@regression` `@core` | default | Active |
| **`session/join-session-flow.spec.ts`** | **Full multi-user session E2E — Leader registers, pays, creates group + session; Member logs in, pays to join group, registers for session and confirms disabled Register button — 2 major steps, 300s budget** | **Leader, Member** | **`@smoke` `@regression` `@leader` `@member` `@session`** | **session** | **Active** |

> **No permanently skipped specs.** All 25 spec files are active. `group-plan-limits.spec.ts` applies a conditional `test.skip()` at runtime only when the required hosting-plan credentials are absent from `.env` — this is a credential guard, not a disabled test.

---

## Test Case Step Count — Individual Coverage Items

Each test step below counts as a discrete coverage item. Steps are the smallest independently verifiable assertion unit.

| Spec | Steps / Test Cases | Key Step IDs |
|------|--------------------|--------------|
| `auth/login.spec.ts` | ~6 | Valid login leader, valid login member, invalid credentials, session persistence |
| `auth/registration.spec.ts` | ~5 | Form submit, OTP verify, duplicate email, field validation, success redirect |
| `auth/logout.spec.ts` | ~3 | Leader logout, member logout, session cleared |
| `auth/forgot-password.spec.ts` | 4 | Phase 1 (form submit), Phase 2 (malformed token security), FORGOT-03 (email + reset link), FORGOT-04 (password update) |
| `onboarding/role-onboarding-matrix.spec.ts` | ~8 | L-WLC-01/02/03/04, L-LOB-01/02/03, M-WLC-01, M-LOB-01/02 |
| `group/group-join-flow.spec.ts` | **11** | TC-01 to TC-11 (dashboard, search, card, side panel, join CTA, redirect, checkout, Stripe iframe, payment, access verify) |
| `group/group-lifecycle.spec.ts` | **9** | Group wizard 4 tabs + Preview + session create + session verify (serial) |
| `group/group-plan-limits.spec.ts` | 2 | Active plan limit, multi-group plan limit |
| `group/my-groups-tabs.spec.ts` | **13** | MGT-01 to MGT-13 (filter tabs, empty states, group cards, following actions) |
| `transitions/active-group-transition.spec.ts` | 3 tests / ~19 steps | Downgrade (DL-01 to DL-07), Reactivate (RA-01 to RA-05), Cancel & Delete (CD-01 to CD-07) |
| `transitions/multi-group-transition.spec.ts` | 4 tests / ~16 steps | Downgrade (DL-01 to DL-06), Reactivate (RA-01 to RA-03), Cancel & Delete (CD-01 to CD-06), Cancel Subscription (PC-01 to PC-04) |
| `flows/leader-active-group-flow.spec.ts` | 1 E2E | Full active-group leader journey |
| `flows/leader-free-flow.spec.ts` | 1 E2E | Full free-group leader journey |
| `flows/leader-multi-group-flow.spec.ts` | 1 E2E | Multi-group leadership flow |
| `flows/member-journey.spec.ts` | 1 E2E | Full member lifecycle |
| `flows/leader-complete-lifecycle-flow.spec.ts` | 1 E2E | Full registration-to-group journey |
| `payment/stripe-payment-validation.spec.ts` | ~6 | Stripe form loads, iframe visible, card fields, success, declined, expired |
| `hosting/hosting-plan.spec.ts` | **6** | Page load, Free card, Active card, Multi-Group card, Free CTA enabled, popup appears |
| `transitions/active-plan-transition.spec.ts` | 3 tests / ~30 steps | Downgrade (D-01 to D-10), Re-activate (R-01 to R-10), Upgrade (U-01 to U-10) — each with Stripe |
| `transitions/multi-group-plan-downgrade.spec.ts` | 1 test / ~14 steps | MGD-01 to MGD-12 ($49→$19 with group-selection, disabled/enabled gating, confirm modal, plan + group removal) |
| `hosting/free-group-popup.spec.ts` | **3** | Popup appears, container+CTA visible, CTA navigates |
| `chat/chat-send-message.spec.ts` | ~4 | Member sends, leader receives, leader replies, delivery confirmed |
| `general/third-party-chat-widget.spec.ts` | 3 | Visible before login, visible after login, panel opens |
| `general/widget-kill-switch.spec.ts` | 1 | Widget hidden during test runs |
| `core/app-load.spec.ts` | ~2 | App loads, no console errors |
| `core/navigation-integrity.spec.ts` | ~5 | Key routes resolve, no broken links |
| `core/security-audit.spec.ts` | 3 | SEC-01 login redirect, SEC-02 token not in URL, SEC-03 link integrity |
| **`session/join-session-flow.spec.ts`** | **1 test / 2 major steps** | Step 1: Leader creates group + session; Step 2: Member joins group → pays → registers for session → verifies disabled Register button |
| **TOTAL** | **~132 test cases** | Across 25 spec files + setup provisioning |

---

## Coverage by Feature Area

| Feature Area | Active Specs | Personas Covered | Key Coverage |
|-------------|-------------|-----------------|-------------|
| Authentication | 4 | Leader, Member | Login, registration, logout, password reset |
| Onboarding | 1 | Leader, Member | Both role paths (Skip + Continue) |
| Group Management | 4 | Leader, Member | Join flow, lifecycle, plan limits, filter tabs |
| Group Transitions | 1 | Leader | 3-dot menu — downgrade/reactivate/cancel-delete |
| E2E Journeys | 5 | Leader, Member | Full lifecycle flows for both personas |
| Payment / Stripe | 3 | Leader, Member | Validation, plan transition, group join |
| Hosting Plans | 3 | Leader | Plan selection, transitions, free popup |
| **Session** | **1** | **Leader, Member** | **Multi-user: leader creates session, member registers** |
| Chat | 1 | Leader, Member | Real-time message delivery |
| General / Widgets | 2 | Leader, Member | Third-party widget visibility + kill-switch |
| Core / Platform | 3 | — | Security, navigation, app load |

---

## Coverage by Tag

| Tag | Purpose | Specs |
|-----|---------|-------|
| `@smoke` | Critical path — must pass before any deployment | login, registration, my-groups-tabs, role-onboarding-matrix, group-join-flow, group-lifecycle, **join-session-flow**, free-group-popup, hosting-plan, leader-active-group-flow, leader-free-flow, leader-complete-lifecycle-flow, member-journey, stripe-payment-validation, chat-send-message, app-load, security-audit |
| `@regression` | Full coverage — run for complete validation | logout, forgot-password, group-plan-limits, **join-session-flow**, hosting-plan, hosting-plan-transition, group-transition, leader-multi-group-flow, third-party-chat-widget, widget-kill-switch, navigation-integrity, security-audit |
| `@leader` | Leader persona | my-groups-tabs, role-onboarding-matrix, group-lifecycle, group-plan-limits, free-group-popup, hosting-plan, hosting-plan-transition, group-transition, all leader flows, **join-session-flow** |
| `@member` | Member persona | group-join-flow, member-journey, registration, role-onboarding-matrix, chat-send-message, forgot-password, **join-session-flow** |
| `@auth` | Login, registration, logout, forgot-password, onboarding tests | login, registration, logout, forgot-password, role-onboarding-matrix |
| `@payment` | Payment and Stripe tests | stripe-payment-validation, group-join-flow, hosting-plan-transition, group-transition, **join-session-flow** |
| `@group` | Group feature tests | group-join-flow, group-lifecycle, group-plan-limits, free-group-popup, group-transition |
| `@session` | Session management within groups | group-lifecycle, **join-session-flow** |
| `@mygroups` | My Groups page and filter tab tests | my-groups-tabs |
| `@onboarding` | Onboarding journey tests | role-onboarding-matrix |
| `@chat-widget` | In-app chat + widget tests | chat-send-message, third-party-chat-widget |
| `@core` | Security perimeter, navigation integrity, app-load | app-load, navigation-integrity, security-audit, widget-kill-switch |

> **`@multi-user` is NOT a valid tag** — it was removed from `join-session-flow.spec.ts` on 2026-06-03. Multi-persona specs use `@leader` + `@member` together.

---

## Setup Dependencies

All projects declare dependencies in `playwright.config.ts`. Running `npx playwright test` resolves everything automatically.

```
setup-auth
    ├── setup-leader-functional
    │       └── default               (all atomic parallel specs — uses leader_functional.json for MGT tests)
    ├── setup-leader-lifecycle
    │       └── group-lifecycle        (group-lifecycle.spec.ts — 9 serial tests — uses leader_lifecycle.json)
    ├── setup-leader-active-plan-transition
    │       └── plan-transition        (active-plan-transition.spec.ts — 3 serial tests — uses leader_active_plan_transition.json)
    ├── setup-leader-active-group-transition
    │       └── group-transition       (active-group-transition.spec.ts — 3 serial tests — uses leader_active_group_transition.json)
    ├── setup-member-subscribed
    │       └── chat                   (chat multi-user tests — uses member_subscribed.json)
    ├── e2e-flows                      (all E2E journey flows — fresh user per file)
    └── session                        (join-session-flow.spec.ts — multi-user, uses member.json stable state)
```

**Key isolation rule:** Each consumed state file has exactly one setup project and one consuming test project. `leader_lifecycle.json`, `leader_active_plan_transition.json`, `leader_active_group_transition.json`, and `member_subscribed.json` are separate files for this reason — any of these tests mutate their account, and a shared file would cause race conditions.

**session project note:** `join-session-flow.spec.ts` creates a fresh leader every run (Bucket 2) and logs in with the stable `member.json`. It does NOT use `member_subscribed.json` — no `setup-member-subscribed` dependency needed.

**What happens if setup is skipped:** Playwright throws a "storage state file not found" error at project startup — no tests in that project will run. Running `npx playwright test` without flags handles all setup automatically.

---

## Forgot Password Account — Special Note

`forgot-password.spec.ts` uses `mh_forgotpass@mailinator.com` (NOT the `pw_auto_mh_` prefix). The staging backend suppresses all email delivery for `pw_auto_mh_` accounts — using that prefix means the password reset email is never sent to Mailinator. The `mh_` prefix ensures the backend delivers the real email. This account was registered on staging 2026-06-03 (password: `Am123456`).
