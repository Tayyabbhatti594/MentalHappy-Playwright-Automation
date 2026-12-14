# Setup Guide

**Framework:** MentalHappy – Playwright Enterprise Automation
**Last Updated:** June 2026

This guide covers everything needed to get the framework running on a new machine. Follow the steps in order — each step depends on the previous one.

---

## Prerequisites

| Tool | Minimum Version | Check |
|------|----------------|-------|
| Node.js | 22+ | `node -v` |
| npm | 10+ | `npm -v` |
| Git | Any | `git --version` |

---

## Step 1 — Clone and Install

```bash
git clone https://github.com/mental-happy/test-automation.git
cd playwright-enterprise-framework-main
npm install
npx playwright install --with-deps
```

**Verify:** Run `npx playwright test --list` — it should print a list of test names without any `MODULE_NOT_FOUND` errors.

---

## Step 2 — Configure the Environment (.env)

Create a `.env` file at the project root. The framework performs a hard check for `ENVIRONMENT` at startup and refuses to run if it is missing or invalid. This is intentional — it prevents silent misconfiguration.

```env
# ─────────────────────────────────────────────
# REQUIRED
# ─────────────────────────────────────────────
ENVIRONMENT=staging              # Target environment: staging | live

# ─────────────────────────────────────────────
# STAGING CREDENTIALS
# ─────────────────────────────────────────────
STAGING_BASE_URL=https://staging.mentalhappy.com

STAGING_LEADER_USERNAME=your_leader@email.com    # Account that creates and manages groups
STAGING_LEADER_PASSWORD=yourpassword

STAGING_MEMBER_USERNAME=your_member@email.com    # Account that joins and participates in groups
STAGING_MEMBER_PASSWORD=yourpassword

# Required only for group-plan-limits.spec.ts — accounts with pre-seeded hosting plans
STAGING_LEADER_ACTIVE_HOSTING_PLAN_USERNAME=     # Account on $19 plan, 1 group active (at limit)
STAGING_LEADER_ACTIVE_HOSTING_PLAN_PASSWORD=

STAGING_LEADER_MULTI_GROUP_HOSTING_PLAN_USERNAME= # Account on $49 plan, 3 groups active (at limit)
STAGING_LEADER_MULTI_GROUP_HOSTING_PLAN_PASSWORD=

# Required only for forgot-password.spec.ts
# IMPORTANT: Must NOT use pw_auto_mh_ prefix — backend suppresses emails for that prefix.
# Use mh_ prefix so the real reset email is delivered to Mailinator.
# Pre-registered account: mh_forgotpass@mailinator.com / Am123456 (registered 2026-06-03)
STAGING_FORGOT_PASSWORD_USERNAME=mh_forgotpass@mailinator.com

# ─────────────────────────────────────────────
# LIVE CREDENTIALS (only needed when ENVIRONMENT=live)
# ─────────────────────────────────────────────
LIVE_BASE_URL=https://community.mentalhappy.com/
LIVE_LEADER_USERNAME=
LIVE_LEADER_PASSWORD=
LIVE_MEMBER_USERNAME=
LIVE_MEMBER_PASSWORD=

LIVE_FORGOT_PASSWORD_USERNAME=
LIVE_FORGOT_PASSWORD_PASSWORD=

LIVE_LEADER_ACTIVE_HOSTING_PLAN_USERNAME=
LIVE_LEADER_ACTIVE_HOSTING_PLAN_PASSWORD=

LIVE_LEADER_MULTI_GROUP_HOSTING_PLAN_USERNAME=
LIVE_LEADER_MULTI_GROUP_HOSTING_PLAN_PASSWORD=

# ─────────────────────────────────────────────
# RUNTIME FLAGS
# ─────────────────────────────────────────────
USE_OTP_BYPASS=true     # Staging only — skips real email OTP, uses fixed code 456321
CI=true                 # Forces CI-style local execution (headless, session always regenerated)
ALLOW_CHAT=false        # Set to true to include chat widget tests
```

**How environment switching works:** All credentials are prefixed with the target environment (`STAGING_` or `LIVE_`). The framework reads the correct set based on the `ENVIRONMENT` value. To switch from staging to live, you only change the `ENVIRONMENT` key — not the individual credential lines.

---

## Step 3 — Generate Session State

The framework uses pre-authenticated browser sessions stored in `storage/auth/` to avoid repeating login flows before every test. These files are not included in the repository — you generate them locally by running the setup projects.

**This step is mandatory.** Without these files, all specs in the `default` and `e2e-flows` projects will fail immediately with a "storage state file not found" error.

### Basic auth setup (required before all tests)

```bash
npx playwright test --project=setup-auth
```

Creates these files in `storage/auth/`:
- `leader.json`
- `member.json`
- `leader_active_hosting_plan.json`
- `leader_multi_group_hosting_plan.json`

### Leader functional setup (required before running My Groups empty-state tests)

```bash
npx playwright test --project=setup-leader-functional
```

Creates:
- `storage/auth/leader_functional.json`

This account is used exclusively by the MGT empty-state tests (`MGT-02`, `MGT-03`, `MGT-04`, `MGT-07`) in the `default` project. It is never consumed — tests only read from it.

### Leader lifecycle setup (required before group lifecycle tests)

```bash
npx playwright test --project=setup-leader-lifecycle
```

Creates:
- `storage/auth/leader_lifecycle.json`

This account is used exclusively by the `group-lifecycle` project. Tests create real groups and sessions on this account (consuming it). Run this only if you plan to run the `group-lifecycle` project.

### Leader plan transition setup (required before plan transition tests)

```bash
npx playwright test --project=setup-leader-active-plan-transition
```

Creates:
- `storage/auth/leader_active_plan_transition.json`

This account is used exclusively by the `plan-transition` project. It is provisioned with an Active Plan ($19) and one active group — the starting state required by the downgrade → re-activate → upgrade test flow. Each test mutates the plan state, consuming the account. Run this only if you plan to run the `plan-transition` project.

### Leader group transition setup (required before group transition tests)

```bash
npx playwright test --project=setup-leader-active-group-transition
```

Creates:
- `storage/auth/leader_active_group_transition.json`

This account is used exclusively by the `group-transition` project. It is provisioned with an Active Plan ($19) and one active group — the starting state required by the group-level Subscription Options 3-dot menu flow (Downgrade group → Reactivate → Cancel & Delete). Each test mutates the account, consuming it. Run this only if you plan to run the `group-transition` project.

> **Why separate setup projects for each consumed state?** `group-lifecycle` creates groups, `plan-transition` changes billing plans, `group-transition` toggles per-group subscription state — all three permanently mutate their account. Sharing a file between them (or with the MGT tests) would cause one project's side effects to break the other's starting conditions. Each consumed state gets its own isolated file and setup project.

---

## Step 4 — Verify the Full Setup

Run a quick smoke test to confirm the environment, credentials, and session state are all working:

```bash
npx playwright test specs/features/core/app-load.spec.ts --project=default --headed
```

**Expected result:** A browser window opens, the application loads, and the test passes. If you see no module errors, no missing storage state errors, and no environment variable errors — your setup is complete.

---

## Step 5 — IDE Setup (Recommended)

Install the **Playwright Test for VS Code** extension (`ms-playwright.playwright`).

This gives you:
- Run or debug individual tests directly from the editor
- Inline test result indicators
- Quick access to Playwright Inspector without a terminal command

Recommended `settings.json` additions:
```json
{
  "playwright.reuseBrowser": false,
  "playwright.showTrace": true
}
```

---

## Setup Checklist

Before running the full suite, confirm all six of these:

- [ ] `node -v` returns 22 or higher
- [ ] `npm install` completed without errors
- [ ] `.env` exists at the project root with `ENVIRONMENT=staging` set
- [ ] `npx playwright test --project=setup-auth` passed and created files in `storage/auth/`
- [ ] `npx playwright test --project=setup-leader-functional` passed (creates `leader_functional.json`)
- [ ] `npx playwright test --project=setup-leader-lifecycle` passed (creates `leader_lifecycle.json`)
- [ ] `npx playwright test --project=setup-leader-active-plan-transition` passed (creates `leader_active_plan_transition.json`)
- [ ] `npx playwright test --project=setup-leader-active-group-transition` passed (creates `leader_active_group_transition.json`)
- [ ] `npx playwright test specs/features/core/app-load.spec.ts --project=default --headed` passed

Or skip individual steps and run the full suite — Playwright resolves all dependencies automatically:
```bash
npx playwright test
```

If all checks pass, move to the [Runbook](RUNBOOK.md) to run your first full suite.

---

## If Something Goes Wrong

See [TROUBLESHOOTING.md](TROUBLESHOOTING.md) for solutions to the most common setup failures.
