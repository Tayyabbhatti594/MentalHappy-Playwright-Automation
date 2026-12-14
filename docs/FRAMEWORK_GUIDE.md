# Framework Guide — Playwright Enterprise Automation

**Framework:** MentalHappy – Playwright Enterprise Automation
**Last Updated:** 2026-06-03
**Audience:** QA Engineers, SDETs, and AI Automation Agents

---

## 1. Architecture Overview

This framework uses a strictly layered **Enterprise Page Object Model (POM)**. Each layer has a single responsibility. Tests never contain business logic — only assertions and calls to helpers or flows.

### Layer Responsibilities

| Layer | Location | Responsibility | Can Call |
|-------|----------|---------------|---------|
| Config | `config/` | Environment variables, browser settings | Nothing |
| Pages | `lib/pages/` | Element locators + single-page UI actions | Constants only |
| Flows | `lib/flows/` | Multi-step journeys within one domain | Pages, Constants |
| Helpers | `lib/helpers/` | Cross-domain business workflows | Flows, Pages, Constants |
| Constants | `lib/data/constants/` | All static strings, routes, and labels | Nothing |
| Utils | `lib/utils/` | Technical utilities (Logger, DataGenerator) | Nothing |
| Specs | `specs/` | Test assertions + scenario orchestration | Helpers, Flows |
| Storage | `storage/auth/` | Persisted session JSON files | N/A |
| DOM Files | `DOM Files/` | HTML snapshots for locator auditing | Never delete |

### How a Test Call Flows

```
spec
 └── calls Helper  (e.g. AuthHelper.login)
       └── calls Flow     (e.g. GroupFlow.createGroup)
             └── calls Page    (e.g. GroupPage.fillWizardTab)
                   └── uses Constants  (e.g. UI_CONSTANTS.GROUP.NAME)
```

### Rules That Must Never Be Broken

- Pages do not call other pages
- Specs do not call pages directly — always go through a helper or flow
- No raw strings in specs, pages, or flows — all values come from constants
- No `waitForTimeout` — use visual state assertions instead
- No business logic in specs — specs contain only assertions and flow calls

---

## 2. Defense Mechanisms

Four active mechanisms maintain 100% pass rate against the most common sources of E2E flakiness. All four must be understood before modifying any test code.

### A. Enterprise Kill-Switch — Third-Party Widget Blocking

**Problem:** Gleap, Chameleon, and Intercom inject transparent overlay elements that block application button clicks, producing `TimeoutError` on elements that appear visible and enabled.

**How it works:** `lib/fixtures/base.fixture.ts` aborts all network requests to these domains at the browser level and injects CSS to hide any elements that have already rendered.

**Automatic** for all specs using the standard `{ page, context }` fixtures — no action required.

**Manual** — if a spec creates its own context via `browser.newContext()`, the kill-switch does not apply automatically. You must call it explicitly in `beforeAll`:

```typescript
import { applyEnterpriseContextSettings } from '../../../lib/fixtures/base.fixture';

test.beforeAll(async ({ browser }, testInfo) => {
    context = await browser.newContext();
    await applyEnterpriseContextSettings(context, testInfo); // Mandatory for manual contexts
    page = await context.newPage();
});
```

This missing call is the single most common cause of unexplained click timeouts.

---

### B. Adaptive Sync — Empty-State Handling

**Problem:** Fresh accounts and established accounts render different UI. A wait for group tabs or member cards will time out on a new account that shows "You haven't joined any groups yet" instead.

**Solution:** Use `locator.or()` to accept either the populated UI or the empty state as a valid page-loaded condition:

```typescript
const tabs = this.page.getByRole('tablist');
const emptyState = this.page.getByText(UI_CONSTANTS.GROUPS.EMPTY_STATE);

await tabs.or(emptyState).waitFor({ state: 'visible', timeout: 30_000 });
```

Both conditions represent a fully loaded page — either is acceptable.

---

### C. Session Leak Prevention

**Problem:** The application auto-detects active session cookies and redirects authenticated users away from `/login` and `/register`. Tests that exercise anonymous flows will land on the wrong page.

**Solution:** Any test that covers anonymous capabilities (registration, login form, forgot password) must explicitly clear session state before navigating:

```typescript
test.beforeEach(async ({ page }) => {
    await AuthHelper.forceLogout(page); // Clears all cookies and storage
});
```

---

### D. Deep UI Progression Check

**Problem:** Multi-step flows (Group Creation Wizard, Onboarding) may have already advanced past a step due to prior test state. Blindly executing that step again causes incorrect behavior or assertion failures.

**Solution:** Check `page.url()` before executing any step that assumes a specific starting position. If already at or past the target, return immediately:

```typescript
if (page.url().includes('/hosting-plan')) return; // Already past onboarding — skip
```

---

## 3. Test Design Rules

### Assertions

| Rule | Correct | Incorrect |
|------|---------|-----------|
| Text assertions | `expect(el).toHaveText(new RegExp(UI_CONSTANTS.AUTH.HEADING))` | `expect(el).toHaveText("Welcome")` |
| Waiting | `await expect(el).toBeVisible({ timeout: 10_000 })` | `await page.waitForTimeout(1000)` |
| Route checks | `expect(page.url()).toContain(ROUTES.DASHBOARD)` | `expect(page.url()).toContain('/dashboard')` |

### Test Naming

**Atomic tests** — outcome-based, start with a capital letter:
- `"Leader can create a group successfully"`
- `"Member cannot access a private group without joining"`

**Flow / E2E tests** — sequential step naming:
- `"Step 1: Registration – Submit form"`
- `"Step 5: Group Wizard – Fill schedule tab"`

**Describe blocks** — summarize the feature or functional group:
- `"Login – Single User"`
- `"Group Lifecycle – Creation and Session Setup"`

### Serial Suites — Special Rules

Serial suites (`test.describe.serial`) share a single browser context across all tests in the block. This means:

- A failure in test N causes tests N+1 onward to be skipped — keep serial suites focused
- UI state from test N carries into test N+1 — never assume panels, modals, or dropdowns are in a known state
- Always re-assert element visibility immediately before interacting: `await expect(element).toBeVisible()` before every `.click()`

---

## 4. Adding a New Test — Complete Guide

### Step 1 — Determine the Bucket

Before writing a single line, answer: does this test READ state or MUTATE state?

```
New test needed?
│
├── Reads app state only (navigation, UI, filters, validation)?
│   └── Bucket 1 → test.use({ storageState }) → add to default project
│
├── Mutates app state (payment, join group, create group, send message)?
│   ├── One-off flow → Bucket 2 → beforeAll fresh user → add to e2e-flows project
│   └── Repeating scenario → provision a new consumed storageState + setup project
│
└── Tests auth mechanics itself (OTP, password reset, login validation)?
    └── Bucket 3 → fresh browser + forceLogout → add to default project
```

### Step 2 — Choose the Right Storage State

Use the decision table in [Section 7](#7-auth-state-strategy--locked-final-structure). If none of the existing states fit, provision a new one following the isolation rule: one consumed state = one setup project = one test project.

### Step 3 — Implement in the Correct Layer

| What you need | Where it goes | Example |
|--------------|--------------|---------|
| Locator for an element | Page Object constructor | `this.submitBtn = page.getByRole('button', { name: UI_CONSTANTS.AUTH.LOGIN.BUTTON })` |
| Single-page UI action | Page Object method | `async clickSubmit() { await this.click(this.submitBtn); }` |
| Multi-step flow within one page domain | `lib/flows/` | `GroupFlow.createGroup(page, groupName)` |
| Cross-domain business workflow | `lib/helpers/` | `LeaderHelper.registerNewLeader(page, context, email)` |
| New UI text, label, or button name | `lib/data/constants/ui-constants.ts` | `SUBMIT: 'Submit your request'` |
| New route or URL path | `config/urls.ts` | `ROUTE_PATHS.MYGROUP` |
| New success/error message | `lib/data/constants/messages.ts` | |

### Step 4 — Write the Spec

```typescript
// Bucket 1 example — stateless parallel test
import { test } from '../../../lib/fixtures/index';
import { MyGroupsPage } from '../../../lib/pages/dashboard/MyGroupsPage';
import { UI_CONSTANTS } from '../../../lib/data/constants/ui-constants';

test.describe('My Feature — Description', { tag: ['@smoke', '@leader', '@mygroups'] }, () => {
    test.use({ storageState: 'storage/auth/leader.json' });  // choose correct state

    test('TC-01: Outcome-based test name', async ({ page }) => {
        const myPage = new MyGroupsPage(page);
        await myPage.openMyGroups(true);
        await myPage.verifyGroupCardsVisible();           // assertion via POM method
    });
});
```

**Rules that must not be broken in specs:**
- No raw locators — every locator lives in a Page Object
- No hardcoded strings — all values from `lib/data/constants/`
- No `waitForTimeout` — use `expect(el).toBeVisible({ timeout })` or `locator.or()`
- Tags are mandatory: one priority + one persona + one feature minimum

### Step 5 — Handle Empty States Correctly (Adaptive Sync)

When a page can render either populated content or an empty state depending on account data, use `locator.or()` — never assert on one outcome only:

```typescript
// WRONG — breaks if account data changes
await expect(this.page.getByText('No groups yet')).toBeVisible();

// CORRECT — resilient to any account state
await expect(
    this.page.getByText(UI_CONSTANTS.GROUPS.EMPTY_STATE).or(this.groupCards.first())
).toBeVisible({ timeout: 15_000 });
```

### Step 6 — Wire Up the Project (if adding a new spec file)

Add the spec file path to the correct project in `playwright.config.ts`. The `default` project uses `testIgnore` to exclude specific files — new spec files in `specs/features/` are picked up automatically unless explicitly excluded.

If you need a new consumed storage state:
1. Create `specs/setup/your-state.setup.ts` — provision the account, save to `storage/auth/your-state.json`
2. Add a new project in `playwright.config.ts` with `testMatch` pointing to that setup file and `dependencies: ['setup-auth']`
3. Add `dependencies: ['your-setup-project']` to the project that runs the consuming spec
4. Never point two different consuming projects at the same storage state file

### Step 7 — Self-Verify with the Compliance Checklist

Before marking any task complete, verify every item for every file created or modified:

**Specs**
- [ ] No inline locators — all in POM methods
- [ ] No raw `expect()` — all assertions in POM methods  
- [ ] No hardcoded strings — all from `lib/data/constants/`
- [ ] Correct tags: priority + persona + feature (minimum 3 tags)
- [ ] Manual browser contexts have `applyEnterpriseContextSettings` applied

**Page Objects**
- [ ] Locators declared in constructor only
- [ ] No cross-page navigation
- [ ] `Logger.step` / `Logger.success` on every public method
- [ ] New UI strings added to `ui-constants.ts`, not hardcoded

**Helpers / Flows**
- [ ] No direct `expect()` — helpers orchestrate, they do not assert
- [ ] Delegates to POM methods, not raw locators

**Constants**
- [ ] New text added to the correct constants file
- [ ] No duplicate keys

---

## 5. Video Recording on Failure

Video is recorded for every test and retained only when the test fails. There are two separate patterns in use — one for fixture-managed contexts and one for manual contexts. Both must be set up correctly or video will silently not record.

---

### Pattern A — Auth Fixtures (`memberPage`, `leaderPage`, `paidLeaderPage`)

These fixtures live in `lib/fixtures/auth.fixture.ts`. The recording logic is already implemented — it reads `testInfo.project.use.video` to decide whether to start recording.

**Critical:** `testInfo.project.use` only returns the **project-level** `use` block, not the global one. This means every project that uses these fixtures must declare `video: 'retain-on-failure'` explicitly in its own `use` block in `playwright.config.ts`:

```typescript
{
  name: 'default',
  use: { ...DEFAULT_BROWSER, video: 'retain-on-failure' },  // Required — without this, video never starts
  ...
}
```

Without this, `testInfo.project.use.video` is `undefined`, the fixture's `if` check fails silently, and no recording ever starts.

**Projects that require this line:** `default`, `group-lifecycle`, `plan-transition`, `group-transition`, `e2e-flows`. Setup projects (`setup-auth`, `setup-leader-functional`, `setup-leader-lifecycle`, `setup-leader-active-plan-transition`, `setup-leader-active-group-transition`) do not need it.

---

### Pattern B — Manual `browser.newContext()` Specs

Specs that create their own context (e.g. `group-join-flow.spec.ts`, `group-lifecycle.spec.ts`) must implement the full video pipeline manually. Three parts are required — all three must be present:

**1. Start recording** — pass `recordVideo` when creating the context:
```typescript
context = await browser.newContext({
    recordVideo: { dir: testInfo.outputPath('videos') }
});
```

**2. Track failures across serial tests** — `testInfo.status` in `afterAll` reflects the hook's own status, not the individual test results. Use `afterEach` with a flag instead:
```typescript
let suiteFailed = false;

test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) suiteFailed = true;
});
```

**3. Attach the video after context close** — the file is only fully written to disk after `context.close()`. Get the reference before close, call `.path()` after:
```typescript
test.afterAll(async ({}, testInfo) => {
    const video = page.video();         // Get reference BEFORE close
    await context.close();              // File is written here
    if (suiteFailed && video) {
        const videoPath = await video.path();   // Call .path() AFTER close
        await testInfo.attach('video', { path: videoPath, contentType: 'video/webm' });
    }
});
```

---

### Checklist for New Specs

| Scenario | What to do |
|----------|-----------|
| New spec using `memberPage` / `leaderPage` / `paidLeaderPage` | Ensure the project has `video: 'retain-on-failure'` in its `use` block — no code changes needed in the spec |
| New spec creating `browser.newContext()` manually | Add all three parts: `recordVideo` in newContext, `suiteFailed` flag in afterEach, video attach in afterAll |
| Adding a new project to `playwright.config.ts` | Add `video: 'retain-on-failure'` to its `use` block if it runs specs that use auth fixtures |

---

## 6. Maintenance Policy

- `test-results/`, `allure-results/`, `playwright-report/` are transient — safe to delete between runs
- `DOM Files/` and `DOM/` are locator audit references — **never delete**
- Dead spec files must be deleted outright — stale files in `specs/` create false coverage
- `.skip` extension files (`*.spec.ts.skip`) are kept intentionally for test count reporting — do not remove them
- When migrating a group of old scattered tests to a new flow-based spec, delete the old specs after the migration is complete

---

## 7. Auth State Strategy — Locked Final Structure

Every authenticated test must use one of the pre-provisioned session states below. Never create browser-based registration inside a test unless the test is specifically testing the registration flow itself.

### Storage State Files (9 total)

| File | Represents | State Type | Provisioned by | Used by |
|------|-----------|------------|----------------|---------|
| `member.json` | Member at dashboard, no groups joined | Stable — reused across runs | `auth.setup.ts` | `default` project |
| `leader.json` | Leader + Stripe + active groups + following groups | Stable — reused across runs | `auth.setup.ts` | `default` project |
| `leader_functional.json` | Leader with no Stripe connected, no groups — empty state | Re-provisioned every CI run, **read-only** | `leader-functional.setup.ts` | `default` project (MGT empty-state tests only) |
| `leader_lifecycle.json` | Paid leader ($19 Active plan), no groups created yet | Consumed — re-provisioned every CI run | `leader-lifecycle.setup.ts` | `group-lifecycle` project exclusively |
| `leader_active_plan_transition.json` | Leader with Active Plan ($19) + 1 active group — starting state for downgrade/re-activate/upgrade flow | Consumed — re-provisioned every CI run | `leader-active-plan-transition.setup.ts` | `plan-transition` project exclusively |
| `leader_active_group_transition.json` | Leader with Active Plan ($19) + 1 active group — starting state for group-level Subscription Options 3-dot menu flow (Downgrade/Reactivate/Cancel & Delete) | Consumed — re-provisioned every CI run | `leader-active-group-transition.setup.ts` | `group-transition` project exclusively |
| `leader_active_hosting_plan.json` | Leader at 1-group plan limit (Active plan) | Stable — reused across runs | `auth.setup.ts` | `default` project |
| `leader_multi_group_hosting_plan.json` | Leader at 3-group plan limit (Multi-Group plan) | Stable — reused across runs | `auth.setup.ts` | `default` project |
| `member_subscribed.json` | Member who has completed payment and joined AMActiveGroup | Consumed — re-provisioned every CI run | `setup-member-subscribed.ts` | `chat` project |
| `leader_with_session.json` | Leader with active group + at least one session created | Consumed — re-provisioned every CI run | `setup-leader-session.ts` *(pending)* | `default` project *(pending)* |

**Stable states** persist across runs. If the session file exists and CI is not running, `auth.setup.ts` skips re-authentication (smart cache).

**Re-provisioned states** (`leader_functional.json`, `leader_lifecycle.json`, `leader_active_plan_transition.json`, `leader_active_group_transition.json`) are created fresh on every CI run via their own setup projects. They use `DataGenerator.email()` to register a new account each time.

**Consumed states** are mutated by their target tests (groups created, payments made, plan changes). Each must have its own isolated setup project — sharing a consumed state between two different test projects causes race conditions and random failures.

### The Isolation Rule — Critical

> **One consumed state file = one setup project = one test project.**

Never point two different test projects at the same consumed storage state file. `leader_functional.json` and `leader_lifecycle.json` exist as separate files precisely because of this rule: `group-lifecycle` creates groups (consuming the account), while MGT tests need the account in clean empty state. They cannot share one file.

### Which State to Use — Decision Rules

| Test needs | Use |
|-----------|-----|
| Read-only leader test (navigation, UI, filter tabs, cards) | `leader.json` |
| Leader with no groups (My Groups empty state) | `leader_functional.json` |
| Leader creating groups through the wizard (lifecycle test) | `leader_lifecycle.json` |
| Leader creating groups up to plan limit | `leader_active_hosting_plan.json` or `leader_multi_group_hosting_plan.json` |
| Leader doing plan transitions (downgrade, re-activate, upgrade) | `leader_active_plan_transition.json` |
| Leader doing group transitions (3-dot menu: downgrade group, reactivate, cancel & delete) | `leader_active_group_transition.json` |
| Leader with a group AND session already created | `leader_with_session.json` *(pending)* |
| Read-only member test (dashboard, navigation, logout) | `member.json` |
| Member already inside a group (chat, conversations, post-join) | `member_subscribed.json` |
| Full E2E journey testing the registration path itself | Fresh browser in `beforeAll` — never as named test steps |
| Testing registration form, OTP, validation | Fresh browser — these are auth-specific specs |

### How to Apply in a Spec

```typescript
// Parallel tests — per describe block
test.describe('My Feature', () => {
    test.use({ storageState: 'storage/auth/leader.json' });
    // all tests here reuse the same session automatically
});

// Serial E2E flows — fresh user in beforeAll, never as TC-01/TC-02 steps
test.describe.serial('E2E Flow', () => {
    test.beforeAll(async ({ browser }, testInfo) => {
        email = DataGenerator.generateEmail();
        context = await browser.newContext({ recordVideo: { dir: testInfo.outputPath('videos') } });
        await applyEnterpriseContextSettings(context, testInfo);
        page = await context.newPage();
        await MemberHelper.registerNewMember(page, context, email); // silent setup
        await MemberHelper.selectRoleAndContinue(page);
        await MemberHelper.completeOnboardingViaSkip(page);
    });
    // TC-01 is now the first real business test, not registration
});
```

---

## 8. Test Categorization — Three Buckets

Every test belongs to exactly one bucket. The bucket determines the auth strategy and execution pattern.

### Bucket 1 — Stateless Authenticated (majority, ~70%)

Tests that verify UI, navigation, filters, validation, and read-only states. The user's account never changes as a result of the test.

- **Auth:** `test.use({ storageState: 'storage/auth/xxx.json' })`
- **Parallelism:** Fully parallel — no shared state, workers never conflict
- **Auth cost per test:** Zero — session loaded once from file
- **Examples:** navigation-integrity, my-groups-tabs, group-plan-limits, login (pre-auth variants), logout, security-audit

### Bucket 2 — State-Consuming E2E Flows (~20%)

Tests that permanently mutate user state: join a group, make a payment, create a group, schedule a session. The account's state is different after the test than before it.

- **Auth:** Fresh browser context created in `beforeAll` — registration and setup steps are silent setup, never named test steps (TC-01, TC-02, etc.)
- **Parallelism:** Serial within file (`describe.serial`), files run in `e2e-flows` project
- **Auth cost:** ~20s per suite (registration), paid once for the entire serial block
- **Examples:** group-join-flow, leader-active-group-flow, leader-complete-lifecycle-flow, stripe-payment-validation

### Bucket 3 — Auth-Specific Tests (~10%)

Tests that exist specifically to verify the authentication mechanics: registration form, OTP, validation constraints, password reset, login failure paths.

- **Auth:** Fresh browser with `forceLogout` in beforeEach — the test IS the registration/login flow
- **Parallelism:** Serial for flows (OTP lifecycle), parallel for constraint matrices
- **Examples:** registration.spec, login.spec, forgot-password.spec

---

## 9. Scale Strategy — 300+ Tests

### Execution Architecture

All chains start from `setup-auth` and are fully independent of each other. Running `npx playwright test` resolves dependencies automatically.

```
setup-auth
  ├── setup-leader-functional ──────── default
  │     └── leader_functional.json      (MGT empty-state tests — read-only, never consumed)
  │
  ├── setup-leader-lifecycle ─────────── group-lifecycle
  │     └── leader_lifecycle.json        (group/session creation — consumed, isolated)
  │
  ├── setup-leader-active-plan-transition ───── plan-transition
  │     └── leader_active_plan_transition.json  (downgrade/re-activate/upgrade — consumed, isolated)
  │
  ├── setup-leader-active-group-transition ──── group-transition
  │     └── leader_active_group_transition.json (3-dot menu downgrade/reactivate/delete — consumed, isolated)
  │
  ├── setup-member-subscribed ─────────── chat
  │     └── member_subscribed.json        (chat tests — consumed, isolated)
  │
  ├── ─────────────────────────────────── e2e-flows
  │       (fresh user per file — no shared storage state)
  │
  └── ─────────────────────────────────── session
          (join-session-flow — fresh leader + stable member.json, NOT member_subscribed)
```

**Why separate setup projects for each consumed leader state?**
Each serial suite mutates its account permanently (creates groups, changes plans, makes payments). If two projects shared one JSON file, whichever ran first would leave the account in a state that breaks the other. Separate files and separate setup projects guarantee full isolation.

| Project | Dependencies | Workers | State behaviour |
|---------|-------------|---------|-----------------|
| `setup-auth` | None | 1 | Provisions 4 stable session files |
| `setup-leader-functional` | `setup-auth` | 1 | Registers fresh leader, saves `leader_functional.json` |
| `setup-leader-lifecycle` | `setup-auth` | 1 | Registers fresh leader, saves `leader_lifecycle.json` |
| `setup-leader-active-plan-transition` | `setup-auth` | 1 | Registers fresh leader + pays Active Plan, saves `leader_active_plan_transition.json` |
| `setup-leader-active-group-transition` | `setup-auth` | 1 | Registers fresh leader + pays Active Plan + creates 1 group, saves `leader_active_group_transition.json` |
| `default` | `setup-auth` + `setup-leader-functional` | 5–10 CI / 2 local | Fully parallel — all stateless reads |
| `group-lifecycle` | `setup-leader-lifecycle` | 1 | Serial — creates group + session, consumes account |
| `plan-transition` | `setup-leader-active-plan-transition` | 1 | Serial — downgrade/re-activate/upgrade, consumes account |
| `group-transition` | `setup-leader-active-group-transition` | 1 | Serial — 3-dot menu downgrade/reactivate/cancel & delete, consumes account |
| `chat` | `setup-member-subscribed` | Parallel | Uses subscribed member state |
| `e2e-flows` | `setup-auth` | 2 | Serial per file — fresh user per flow |
| `session` | `setup-auth` | 1 | Serial per file — fresh leader + stable member.json |

### Tag-Based Execution Gates

```
@smoke   → ~50 tests  → every PR  → target <2 minutes
@regression → all tests → nightly → target <15 minutes (sharded)
```

Sharding for nightly runs: `--shard=1/4`, `--shard=2/4`, etc. across 4 CI runners.

### RuntimeStore — Deprecation Path

`RuntimeStore` (shared JSON file for cross-test data) is a parallelism hazard at scale. Multiple workers writing to the same file concurrently will corrupt data.

**Current rule:** RuntimeStore writes are only permitted from serial suites. No parallel spec may write to RuntimeStore.

**Scale rule:** As consumed states (`member_subscribed.json`, `leader_with_session.json`) are provisioned, remove RuntimeStore dependencies one by one. Target: RuntimeStore reads only at 300+ tests.

### Adding Tests at Scale — Decision Flow

```
New test needed?
│
├── Does it READ app state only?
│   └── Bucket 1 → test.use({ storageState }) → add to default project
│
├── Does it CONSUME/MUTATE app state (payment, join, create)?
│   └── Bucket 2 → beforeAll fresh user → add to e2e-flows project
│       OR → provision a new consumed storageState if this scenario repeats
│
└── Does it test AUTH MECHANICS itself (OTP, validation, reset)?
    └── Bucket 3 → fresh browser + forceLogout → add to default project
```

---

## 10. Tag Taxonomy — Locked

Always use object syntax: `{ tag: ['@smoke', '@leader'] }`

| Tag | Scope | Purpose |
|-----|-------|---------|
| `@smoke` | Priority | Critical path — must pass before any deployment |
| `@regression` | Priority | Full coverage — complete suite |
| `@leader` | Persona | All tests exercising the Leader role |
| `@member` | Persona | All tests exercising the Member role |
| `@auth` | Feature | Login, registration, logout, forgot-password flows |
| `@group` | Feature | Group creation, management, join flows |
| `@mygroups` | Feature | My Groups page — filter tabs, cards, empty states |
| `@session` | Feature | Session scheduling, management |
| `@payment` | Feature | Stripe, hosting plans, group activation |
| `@onboarding` | Feature | Welcome page, onboarding slides |
| `@third-party-chat-widget` | Feature | Third-party support widgets (Gleap, Chameleon, Intercom) — kill-switch is bypassed for these tests |
| `@chat` | Feature | In-app chat messaging tests |
| ~~`@multi-user`~~ | **INVALID** | Do not use — multi-persona specs use `@leader` + `@member` together |
| `@core` | Feature | Security perimeter, navigation integrity, app-load |

Every spec must have: one priority tag + one persona tag + one feature tag minimum.

---

*For AI Agents: Cross-reference `docs/AI_GUARDRAILS.md` before proposing any change. All suggestions must be grounded in log evidence or code analysis — not assumptions.*
