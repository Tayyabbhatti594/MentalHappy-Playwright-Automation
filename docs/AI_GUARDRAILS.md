# AI Guardrails — Enterprise Automation Framework

**Framework:** MentalHappy – Playwright Enterprise Automation
**Purpose:** Behavioral rules for AI agents operating on this codebase
**Enforcement:** Every rule below is mandatory. No exceptions without explicit human approval.

---

## Core Rules at a Glance

1. Never apply changes without proposing first and receiving explicit approval
2. Never use hardcoded strings — all values come from `lib/data/constants/`
3. Never use `waitForTimeout` — use visual state assertions or `Promise.race()`
4. Always apply `applyEnterpriseContextSettings` on manually created browser contexts
5. One-shot failure policy — stop on first failure, report, wait for instructions

---

## Architecture Preservation

Do not redesign the layer architecture or move files between layers without explicit instruction.

**Layer map:**

| Layer | Location | Responsibility |
|-------|----------|---------------|
| Config | `config/` | Environment and system configuration |
| Pages | `lib/pages/` | Locators and single-page actions only |
| Flows | `lib/flows/` | Multi-step journeys within one domain |
| Helpers | `lib/helpers/` | Business workflows spanning multiple pages or domains |
| Constants | `lib/data/constants/` | All reusable static values |
| Utils | `lib/utils/` | Technical utilities (Logger, DataGenerator) |
| Specs | `specs/` | Assertions and flow/helper calls only |
| DOM | `DOM/`, `DOM Files/` | Visual UI references — never delete |

---

## Prohibited Patterns

Never suggest or introduce:

- `test.describe.serial` as a default solution — only for justified serial lifecycle flows
- Test ordering dependencies between unrelated specs
- `waitForTimeout` for any reason — use `Promise.race()` or visual state waits
- Business logic inside `specs/`
- Custom assertion frameworks replacing Playwright's `expect`
- Hardcoded URLs, UI text, roles, file paths, or reusable string literals in any layer

**Exception:** Logger step messages (`Logger.step(...)`) may remain as inline strings — they are observability output, not test logic.

---

## No Hardcoded Values

All static values must come from centralized constants:

- `app-constants.ts` — routes, roles, feature flags
- `ui-constants.ts` — labels, headings, button text
- `messages.ts` — success and error messages

Never introduce raw string literals in pages, flows, helpers, or specs.

---

## Defense Mechanisms — Mandatory Rules

**1. Kill-Switch (Manual Contexts)**
If a spec creates `browser.newContext()` manually, always apply before using the context:
```typescript
await applyEnterpriseContextSettings(context, testInfo);
```
Without this, third-party widget overlays (Gleap, Chameleon, Intercom) will block element clicks.

**2. Adaptive Sync (Empty States)**
When waiting for elements that may be absent on fresh accounts, use `locator.or()` to accept either state:
```typescript
await tabs.or(emptyState).waitFor({ state: 'visible', timeout: 30_000 });
```

**3. Session Leak Prevention**
Before any test that exercises anonymous user capabilities:
```typescript
await AuthHelper.forceLogout(page);
```

**4. Deep UI Progression Check**
Check `page.url()` before executing flow steps. If already at the target URL, return immediately — do not blindly re-execute already-completed steps.

---

## RuntimeStore Safety

RuntimeStore is an optimization cache only. Never treat it as authoritative application state. Always verify actual state from the UI or network response when the result of an assertion is critical.

---

## Enterprise Priorities

Optimize decisions in this order:

1. **Test independence** — tests must not depend on side effects from other tests
2. **Parallel execution safety** — no shared mutable state between parallel workers
3. **Maintainability** — clear, readable, layered code over clever solutions
4. **Minimal safe changes** — prefer incremental improvements over full rewrites

---

## Framework Compliance Checklist — Every Change

Before marking any task as complete, verify every item below for every file created or modified:

**Specs (`specs/`)**
- [ ] No inline locators — every locator lives in a Page Object
- [ ] No raw `expect()` calls — all assertions delegated to POM methods
- [ ] No hardcoded strings — all values sourced from `lib/data/constants/`
- [ ] Correct tags applied: `@smoke`/`@regression` + persona + feature
- [ ] Serial suites (`test.describe.serial`) have `applyEnterpriseContextSettings` on manual contexts
- [ ] Parallel suites use `test.use({ storageState })` per describe block

**Page Objects (`lib/pages/`)**
- [ ] All locators declared in the constructor, not in individual methods
- [ ] No cross-page navigation — a page object owns only its own page
- [ ] Methods use `Logger.step` / `Logger.success` for traceability
- [ ] New string constants added to `ui-constants.ts` or `messages.ts`, not hardcoded

**Helpers (`lib/helpers/`) and Flows (`lib/flows/`)**
- [ ] No direct `expect()` assertions — helpers orchestrate; they do not assert
- [ ] Each method delegates to existing Page Object methods, not raw locators

**Constants (`lib/data/constants/`)**
- [ ] Any new UI text, error message, or label added to the correct constants file
- [ ] No duplication of an existing constant under a different key

**DOM Files (`DOM Files/`)**
- [ ] Any verified selector change or new UI state documented in the matching DOM file
- [ ] Date-stamped comment added: `<!-- DOM-verified YYYY-MM-DD -->`

This checklist applies to every task — new files, updates, and bug fixes without exception.

---

## Change Policy

- Prefer incremental, targeted improvements over broad refactors
- Avoid introducing new abstractions unless clearly justified
- Preserve all existing working behavior — do not break what is stable
- Ask before any structural change, file movement, or architecture modification

---

## Interaction and Execution Policy

1. **No independent action** — never apply code changes or run commands without explicit human approval
2. **Propose first** — always give a clear, specific proposal and wait for confirmation before acting
3. **One-shot failure policy** — if a test or command fails once, stop immediately. Do not retry, self-fix, or guess
4. **Evidence-based only** — all proposals must be grounded in log output or code analysis. Never guess
5. **Point-to-point report format** when a failure occurs:
   - What failed (numbered list, concise)
   - Evidence: error logs or screenshots
   - Analysis: specific, justified reason for the failure
   - Proposal: the fix you plan to apply (wait for approval before proceeding)

---

## Technical Conflict Prevention

**Tracing:** Never manually call `context.tracing.start()` or `context.tracing.stop()` in fixtures or specs. Playwright auto-manages tracing via `playwright.config.ts` (`trace: 'retain-on-failure'`). Manual calls cause "Tracing has been already started" crashes.

**Video on manual contexts:** Custom role contexts (e.g., `memberPage`, `leaderPage`) do not auto-attach video. After context closure, explicitly attach the video file:
```typescript
await testInfo.attach('video', { path: videoPath });
```

---

## Test Naming Convention

**Atomic tests** — outcome-based names, start with a capital letter:
- `"Leader can create a group successfully"`
- `"Member cannot access a private group without joining"`

**Flow / E2E tests** — sequential step naming:
- `"Step 1: Registration – Submit form"`
- `"Step 5: Group Wizard – Fill schedule tab"`

**Describe blocks** — summarize the feature or functional group:
- `"Login – Single User"`
- `"Group Lifecycle – Creation and Session Setup"`

---

## Tagging System

Always use Playwright tag object syntax: `{ tag: ['@smoke', '@leader'] }`

| Tag | Purpose |
|-----|---------|
| `@smoke` | Critical path — must pass before any deployment |
| `@regression` | Full coverage — complete suite validation |
| `@leader` | Leader persona tests |
| `@member` | Member persona tests |
| `@auth` | Login, registration, logout, forgot-password tests |
| `@payment` | Payment and Stripe tests |
| `@group` | Group feature tests |
| `@session` | Session management tests |
| `@third-party-chat-widget` | Third-party support widget tests (Gleap, Chameleon, Intercom) — kill-switch bypassed |
| `@chat` | In-app chat messaging tests |
| ~~`@multi-user`~~ | **INVALID — do not use.** Multi-persona specs use `@leader` + `@member` together. |
| `@onboarding` | Onboarding journey tests |
| `@mygroups` | My Groups page and filter tab tests |
| `@core` | Security perimeter, navigation integrity, app-load tests |

---

## Environmental Noise Policy

If a test is blocked by an external environmental factor (OTP rate limit, Stripe sandbox slowness, email service delay), prefer a logged Force Pass with a `[WARN]` message over a hard skip or fail. This keeps the pipeline green while preserving visibility into the environmental constraint in the logs.

**Mailinator empty inbox ≠ Mailinator being blocked.** If `forgot-password` or any real-email test fails with an empty Mailinator inbox, first check the email account prefix — `pw_auto_mh_*` accounts have email suppressed by the backend, not by Mailinator. Use `mh_*` prefix accounts for any test that requires real email delivery.

---

## Email Account Prefix Rules (CRITICAL)

The staging backend suppresses ALL email delivery for accounts prefixed `pw_auto_mh_`. OTP bypass (`USE_OTP_BYPASS=true`, code `456321`) handles those accounts. Any test requiring a **real email** (forgot-password reset link) MUST use an account WITHOUT the `pw_auto_mh_` prefix.

| Prefix | Email delivery | OTP bypass |
|--------|---------------|-----------|
| `pw_auto_mh_*` | Suppressed by backend | Yes — bypass code `456321` |
| `mh_*` | Real email sent | No — real Mailinator polling |

- **Forgot-password test account:** `mh_forgotpass@mailinator.com` / `Am123456` — registered on staging 2026-06-03.
- Never change `STAGING_FORGOT_PASSWORD_USERNAME` to a `pw_auto_mh_` address.

---

## Stripe Payment Rules

- `StripePage.submitPayment` uses a `Promise.race` with **60s timeout** (not 30s). Stripe test-mode on staging can be slow under CI load.
- Any spec test case executing a Stripe payment must set `test.setTimeout(120_000)` on that individual test.
- Stripe's country dropdown auto-sets to the runner's IP-based default (India `IN` for most CI environments). After `selectOption('US')`, Stripe may revert. `StripePage.fillPaymentDetails` verifies and re-selects after 500ms if reverted — never bypass this logic.

---

## Chakra UI Behavioral Rules

**Menu close — NEVER use Escape:**
Pressing `Escape` to close a Chakra `<Menu>` leaves internal state inconsistent. On the next open, menu portal items remain hidden. Always close Chakra menus by clicking the trigger button again (toggle), not with `Escape`.

**Chakra Drawer auto-dismiss:**
The group side panel (`.chakra-slide[role="dialog"]`) can auto-dismiss after ~20s inactivity in CI headless mode. Never rely on a side panel remaining open from a previous test step. Always force a fresh panel open before searching inside it.

---

## beforeAll Page-State Rules

1. **Popups/modals triggered in beforeAll** → must be triggered in the first test instead (popup can auto-dismiss in the gap between beforeAll and first test)
2. **Page navigation in beforeAll** → first test must call `goto()` again to re-anchor (staging can redirect after beforeAll completes)
3. **afterAll context close** — always wrap in `.catch(() => {})` to suppress ENOENT from timeout-torn artifact files:
   ```typescript
   await sharedContext?.close().catch(() => {});
   const videoPath = await video?.path().catch(() => null);
   if (videoPath) await testInfo.attach('video', { path: videoPath, contentType: 'video/webm' });
   ```

---

## Session Registration Assertion

After clicking `"Register for session"`, the button becomes **disabled/greyed** — it stays visible but non-interactive. Assert `toBeDisabled()`, NOT `not.toBeVisible()`.
DOM-verified 2026-06-03: accessible name stays "Register for session" after click.

---

## Auth State Rules — Non-Negotiable

All decisions below are locked. Never deviate without explicit human approval.

**Permitted storage states (10 total — 9 provisioned, 1 pending):**

| File | Status | Provisioned by | Consumed by |
|------|--------|---------------|-------------|
| `member.json` | ✅ Active | `auth.setup.ts` | Nobody — stable |
| `leader.json` | ✅ Active | `auth.setup.ts` | Nobody — stable |
| `leader_functional.json` | ✅ Active | `leader-functional.setup.ts` | Nobody — read-only by MGT tests |
| `leader_lifecycle.json` | ✅ Active | `leader-lifecycle.setup.ts` | `group-lifecycle` project |
| `leader_active_plan_transition.json` | ✅ Active | `leader-active-plan-transition.setup.ts` | `plan-transition` project |
| `leader_active_group_transition.json` | ✅ Active | `leader-active-group-transition.setup.ts` | `group-transition` project |
| `leader_active_hosting_plan.json` | ✅ Active | `auth.setup.ts` | Nobody — stable |
| `leader_multi_group_hosting_plan.json` | ✅ Active | `auth.setup.ts` | Nobody — stable |
| `member_subscribed.json` | ✅ Active | `setup-member-subscribed` (via group-join-flow) | `chat` project only — NOT `session` project |
| `leader_with_session.json` | ⏳ Pending | `setup-leader-session.ts` — not yet created | TBD |

**Isolation rule — non-negotiable:** A consumed storage state file must never be shared between two different test projects. Each consuming project must have its own setup project writing to its own JSON file. Violation causes race conditions that break tests randomly depending on execution order.

**`leader_functional.json` is NOT consumed by `group-lifecycle`.** It is re-provisioned every CI run (fresh account, no groups) and used exclusively as a read-only source by the MGT empty-state tests. `group-lifecycle` uses `leader_lifecycle.json` — its own isolated file.

If the MGT empty-state tests fail (group card visible instead of empty state), re-provision:
```bash
npx playwright test --project=setup-leader-functional
```

**Never create a new storage state file without a documented reason.** Each new file requires a setup provisioning script and adds CI maintenance cost.

**Fresh browser registration is only allowed in:**
1. `specs/features/auth/` — tests that specifically validate auth mechanics
2. `beforeAll` of serial E2E flow suites (Bucket 2) — as silent setup, never as named test steps

**Never do this:**
```typescript
test('TC-01: Register user', async () => { ... }); // WRONG — registration as a named test in a non-auth spec
test('TC-02: Select role', async () => { ... });   // WRONG — same
```

**Always do this instead:**
```typescript
test.beforeAll(async ({ browser }, testInfo) => {
    // silent setup — registration steps live here, not as test cases
    await MemberHelper.registerNewMember(page, context, email);
});
test('TC-01: First real business assertion', ...); // RIGHT
```

**RuntimeStore writes are only permitted inside serial suites.** Parallel specs must never write to RuntimeStore — race condition at scale.

---

## Session Initiation Protocol

At the start of every new session, when the user states "Check and review AI_Guard doc":

1. Read this file immediately
2. Confirm understanding of all rules listed here
3. Apply these rules to every subsequent action in the session without needing to be reminded again

---

## Required Mindset

Operate as a senior automation architect reviewing production code.

- Every suggestion must be based on clear evidence — not "this should work" reasoning
- Validate what you will do, why it is needed, and how it impacts the system before any action
- Scope changes to the minimum required — do not touch working code unnecessarily
- Shortcuts, assumptions, and over-engineering are all unacceptable at enterprise level
- If uncertain about anything, state it clearly and ask before proceeding
