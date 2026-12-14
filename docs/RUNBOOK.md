# Runbook — Test Execution Commands

**Framework:** MentalHappy – Playwright Enterprise Automation
**Last Updated:** June 2026

---

## Which Command Do I Need?

| Scenario | Command |
|---------|---------|
| First time — generate session files | `npx playwright test --project=setup-auth` |
| Quick sanity check (critical path only) | `npx playwright test --grep @smoke` |
| Full regression suite | `npx playwright test --grep @regression` |
| Leader persona tests only | `npx playwright test --grep @leader` |
| Member persona tests only | `npx playwright test --grep @member` |
| Group lifecycle tests (serial) | `npx playwright test --project=group-lifecycle` |
| Full E2E journey flows | `npx playwright test --project=e2e-flows` |
| Session E2E flow (multi-user) | `npx playwright test --project=session` |
| One failing test by title | `npx playwright test --grep "TC-10"` |
| Complete suite in dependency order | See [Full Suite Run](#full-suite-run) below |

---

## Run by Tag

Tags are the most reliable way to target a meaningful slice of tests. They work across all projects.

| Command | What runs |
|---------|----------|
| `npx playwright test --grep @smoke` | Critical path — login, registration, group join, E2E flows, Stripe, app load |
| `npx playwright test --grep @regression` | Everything — full coverage across all active specs |
| `npx playwright test --grep @leader` | All tests that exercise the Leader persona |
| `npx playwright test --grep @member` | All tests that exercise the Member persona |
| `npx playwright test --grep @payment` | Stripe and payment-related tests only |
| `npx playwright test --grep "@smoke and @leader"` | Smoke tests scoped to Leader persona only |

---

## Run by Project

Each project declares its own dependencies in `playwright.config.ts`. Running a project individually will also trigger its required dependencies automatically.

| Project | Runs | Requires | Mode |
|---------|------|---------|------|
| `setup-auth` | Stable session files (`leader.json`, `member.json`, hosting plan files) | Nothing | Serial |
| `setup-leader-functional` | `leader_functional.json` — fresh leader, no groups, for MGT tests | `setup-auth` | Serial |
| `setup-leader-lifecycle` | `leader_lifecycle.json` — fresh leader, for group-lifecycle tests | `setup-auth` | Serial |
| `setup-leader-active-plan-transition` | `leader_active_plan_transition.json` — fresh leader + Active Plan paid, for plan transition tests | `setup-auth` | Serial |
| `setup-leader-active-group-transition` | `leader_active_group_transition.json` — fresh leader + Active Plan paid + 1 group, for group-transition tests | `setup-auth` | Serial |
| `default` | All atomic parallel specs (auth, navigation, my-groups, payment, core) | `setup-auth` + `setup-leader-functional` | Parallel |
| `group-lifecycle` | Group creation wizard + session tests (serial) | `setup-leader-lifecycle` | Serial |
| `plan-transition` | Downgrade → Re-activate → Upgrade plan flow (serial, 3 tests) | `setup-leader-active-plan-transition` | Serial |
| `group-transition` | Group-level Subscription Options 3-dot menu — Downgrade → Reactivate → Cancel & Delete (serial, 3 tests) | `setup-leader-active-group-transition` | Serial |
| `chat` | Chat multi-user tests | `setup-member-subscribed` | Parallel |
| `e2e-flows` | Full E2E journey flows for both personas | `setup-auth` | 2 workers |
| `session` | Multi-user session E2E — leader creates session, member joins and registers | `setup-auth` | Serial |

```bash
npx playwright test --project=setup-auth
npx playwright test --project=setup-leader-functional
npx playwright test --project=setup-leader-lifecycle
npx playwright test --project=setup-leader-active-plan-transition
npx playwright test --project=setup-leader-active-group-transition
npx playwright test --project=default
npx playwright test --project=group-lifecycle
npx playwright test --project=plan-transition
npx playwright test --project=group-transition
npx playwright test --project=e2e-flows
npx playwright test --project=session
```

---

## Run a Single Spec

```bash
# Auth
npx playwright test specs/features/auth/login.spec.ts --project=default
npx playwright test specs/features/auth/registration.spec.ts --project=default
npx playwright test specs/features/auth/logout.spec.ts --project=default
npx playwright test specs/features/auth/forgot-password.spec.ts --project=default

# Group
npx playwright test specs/features/group/group-join-flow.spec.ts --project=default
npx playwright test specs/features/group/group-lifecycle.spec.ts --project=group-lifecycle
npx playwright test specs/features/group/group-plan-limits.spec.ts --project=default

# E2E Flows
npx playwright test specs/features/flows/leader-active-group-flow.spec.ts --project=e2e-flows
npx playwright test specs/features/flows/leader-free-flow.spec.ts --project=e2e-flows
npx playwright test specs/features/flows/leader-multi-group-flow.spec.ts --project=e2e-flows
npx playwright test specs/features/flows/member-journey.spec.ts --project=e2e-flows

# Session
npx playwright test specs/features/session/join-session-flow.spec.ts --project=session

# Payment
npx playwright test specs/features/payment/stripe-payment-validation.spec.ts --project=default

# Hosting
npx playwright test specs/features/hosting/hosting-plan.spec.ts --project=default
npx playwright test specs/features/transitions/active-plan-transition.spec.ts --project=plan-transition

# Group Transition (3-dot Subscription Options menu — Downgrade · Reactivate · Cancel & Delete)
npx playwright test specs/features/transitions/active-group-transition.spec.ts --project=group-transition

# Core
npx playwright test specs/features/core/app-load.spec.ts --project=default
npx playwright test specs/features/core/navigation-integrity.spec.ts --project=default
npx playwright test specs/features/core/security-audit.spec.ts --project=default
```

---

## Full Suite Run

Playwright resolves all project dependencies automatically. A single command runs everything in the correct order:

```bash
npx playwright test
```

If you need to run projects individually in strict dependency order:

**Bash (Mac / Linux / GitHub Actions):**
```bash
npx playwright test --project=setup-auth && \
npx playwright test --project=setup-leader-functional && \
npx playwright test --project=setup-leader-lifecycle && \
npx playwright test --project=setup-leader-active-plan-transition && \
npx playwright test --project=setup-leader-active-group-transition && \
npx playwright test --project=default && \
npx playwright test --project=group-lifecycle && \
npx playwright test --project=plan-transition && \
npx playwright test --project=group-transition && \
npx playwright test --project=e2e-flows && \
npx playwright test --project=session
```

**Windows PowerShell:**
```powershell
npx playwright test --project=setup-auth
if ($?) { npx playwright test --project=setup-leader-functional }
if ($?) { npx playwright test --project=setup-leader-lifecycle }
if ($?) { npx playwright test --project=setup-leader-active-plan-transition }
if ($?) { npx playwright test --project=setup-leader-active-group-transition }
if ($?) { npx playwright test --project=default }
if ($?) { npx playwright test --project=group-lifecycle }
if ($?) { npx playwright test --project=plan-transition }
if ($?) { npx playwright test --project=group-transition }
if ($?) { npx playwright test --project=e2e-flows }
if ($?) { npx playwright test --project=session }
```

> PowerShell does not support `&&` chaining. Use `if ($?)` to run the next step only if the previous one succeeded.

---

## Debug Mode

```bash
# Visible browser — watch what happens in real time
npx playwright test specs/features/group/group-join-flow.spec.ts --project=default --headed

# Playwright Inspector — step through each action interactively
npx playwright test specs/features/auth/login.spec.ts --project=default --debug

# Run one test case by its exact title
npx playwright test --grep "TC-10" --project=default

# Open the trace from the last failed test run
npx playwright show-trace test-results/<folder>/trace.zip

# List all discovered tests without executing them
npx playwright test --list
```

---

## Reporting

```bash
# Open the last HTML report in the browser
npx playwright show-report

# Generate Allure report (requires Allure CLI and Java 8+)
npx allure-commandline generate --clean -o allure-report ./allure-results
npx allure-commandline open allure-report
```

> Allure requires Java 8 or later. If the command fails, verify Java is installed: `java -version`.

---

## CI/CD Workflows (GitHub Actions)

| Workflow | Trigger | Gate applies | What runs |
|----------|---------|-------------|----------|
| `playwright-ci-smoke.yml` | Push/PR to `main`, manual dispatch | Yes — push/PR only | `@smoke` across all projects |
| `playwright-ci-regression.yml` | Push/PR to `main`, manual dispatch | Yes — push/PR only | `@regression` full suite |
| `playwright-master-ci.yml` | Manual dispatch only | No | Full suite with Allure reporting |

**CI Gate:** For `playwright-ci-smoke.yml` and `playwright-ci-regression.yml`, push and PR triggers only execute when `config/ci-config.json` has `"enableAutoRun": true`. Manual dispatch (`workflow_dispatch`) always runs regardless of this flag. `playwright-master-ci.yml` is manual-only and has no gate.

**Manual trigger:** GitHub → Actions → Select workflow → Run workflow → Choose environment (`staging` or `live`).

---

## Switching Environments

```bash
# Run against staging (default when ENVIRONMENT=staging in .env)
npx playwright test --grep @smoke

# Override environment for a single run
ENVIRONMENT=live npx playwright test --grep @smoke
```

To make live the persistent target, update `ENVIRONMENT=live` in `.env`.

---

## Flag Reference

| Flag | What it does | When to use |
|------|-------------|------------|
| `--headed` | Run with a visible browser | Debugging, visual inspection |
| `--debug` | Open Playwright Inspector for step-through | Investigating a specific failure |
| `--workers=1` | Force all tests to run one at a time | Isolating race conditions |
| `--retries=1` | Retry each failed test once before reporting | Flakiness investigation |
| `--timeout=120000` | Override the global test timeout in milliseconds | Slow network or staging conditions |
| `--list` | Print all discovered tests without running | Verifying test discovery |
| `--grep <pattern>` | Filter tests by name, tag, or regex | Targeting a specific area |
| `--project=<name>` | Run only the specified Playwright project | Targeting a specific execution mode |
