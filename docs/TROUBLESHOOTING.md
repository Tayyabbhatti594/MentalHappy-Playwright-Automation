# Troubleshooting Guide

**Framework:** MentalHappy – Playwright Enterprise Automation
**Last Updated:** June 2026

---

## Quick Triage

Start here. Most failures fall into one of five categories.

| Symptom | Most Likely Cause | Jump To |
|---------|-----------------|---------|
| `MODULE_NOT_FOUND` or `Cannot find module` on startup | `node_modules` not installed | [Issue 1](#1-cannot-find-module-playwrighttest) |
| "Storage state file not found" for `group-lifecycle` | `setup-leader-lifecycle` not run | [Issue 7](#7-group-lifecycle-tests-fail--leader_lifecyclejson-missing) |
| "Storage state file not found" for `plan-transition` | `setup-leader-active-plan-transition` not run | [Issue 13](#13-plan-transition-tests-fail--leader_active_plan_transitionjson-missing) |
| "Storage state file not found" for `group-transition`, OR DL-01 asserts $19 not visible | `setup-leader-active-group-transition` not run, or stale state from interrupted prior run | [Issue 14](#14-group-transition-tests-fail--leader_active_group_transitionjson-missing-or-stale) |
| MGT empty-state tests fail — group card visible instead | `leader_functional.json` missing or polluted | [Issue 11](#11-mgt-empty-state-tests-fail--leader_functionaljson-missing-or-polluted) |
| Click timeouts on elements that are clearly visible | Third-party widget overlay blocking the click | [Issue 3](#3-third-party-widget-blocking-clicks) |
| Test navigates to `/login` but lands on `/dashboard` | Stale session cookie from a previous test | [Issue 4](#4-stale-storage-state-auto-login-redirect) |
| `ENVIRONMENT variable is missing` — framework exits immediately | `.env` not configured or missing | [Issue 6](#6-environment-variable-missing-on-startup) |

---

## 1. `Cannot find module '@playwright/test'`

**Symptom:** The framework fails to start with `MODULE_NOT_FOUND` on `@playwright/test` or any other package.

**Cause:** `node_modules` is missing or corrupted. This typically happens after a fresh clone or after manually deleting dependencies.

**Fix:**
```bash
npm install
npx playwright install --with-deps
```

After this completes, run `npx playwright test --list` to confirm test discovery works.

---

## 2. OTP Rate Limit — Registration or Verification Blocked

**Symptom:** The OTP step hangs or fails. Logs show `OTP rate limit exceeded`, or the verification email does not arrive within the timeout.

**Cause:** Mailinator or the staging email service enforces a cooldown period (typically 120+ seconds between OTP requests).

**Fix:** This is an environmental constraint, not a test bug.
- Confirm `.env` has `USE_OTP_BYPASS=true` — this makes the framework use the fixed OTP code `456321` (defined in `app-constants.ts`) instead of a real email.
- If the rate limit occurs even with the bypass enabled, log a `[WARN]` Force Pass in the test output and re-run after the cooldown period.

---

## 3. Third-Party Widget Blocking Clicks

**Symptom:** A `TimeoutError` on a button that exists in the DOM and appears visually enabled. The test fails mid-flow on a click that should succeed.

**Cause:** Gleap, Chameleon, or Intercom injects a transparent Shadow DOM overlay that intercepts click events before they reach the application element.

**Fix for standard specs:** The Kill-Switch in `base.fixture.ts` blocks these widgets automatically. No action needed for specs that use the standard `{ page, context }` fixtures.

**Fix for specs with a manual browser context:** If your spec creates its own context via `browser.newContext()`, the Kill-Switch is not applied automatically. You must apply it yourself:

```typescript
import { applyEnterpriseContextSettings } from '../../../lib/fixtures/base.fixture';

test.beforeAll(async ({ browser }, testInfo) => {
    context = await browser.newContext();
    await applyEnterpriseContextSettings(context, testInfo); // Required — without this, widget overlays will block clicks
    page = await context.newPage();
});
```

This missing call is the most common cause of unexplained click timeouts in custom-context specs.

---

## 4. Stale Storage State (Auto-Login Redirect)

**Symptom:** A test navigates to `/login` but is immediately redirected to `/dashboard`. Anonymous-flow tests fail because they start on the wrong page.

**Cause:** The browser context still holds active session cookies from a previous test. The application detects the valid session and auto-redirects to the dashboard.

**Fix:** Add `forceLogout` before any test that exercises anonymous capabilities (registration, forgot password, login form behavior):

```typescript
test.beforeEach(async ({ page }) => {
    await AuthHelper.forceLogout(page);
});
```

---

## 5. Stripe iframe Not Loading

**Symptom:** Stripe-related tests fail. `iframe[title*="Secure payment"]` is not visible within the configured timeout.

**Cause:** The Stripe iframe loads asynchronously and is sensitive to network conditions. Staging environments can be slow to establish the connection to Stripe's servers.

**Fix:**
- The spec already waits up to 20,000ms for the iframe. If it consistently fails, check the browser console for Content Security Policy (CSP) errors blocking the Stripe domain.
- Verify the Stripe test publishable key is correctly configured in the staging environment.
- Run headed to observe what happens in real time:
  ```bash
  npx playwright test specs/features/payment/stripe-payment-validation.spec.ts --project=default --headed --debug
  ```

---

## 6. `ENVIRONMENT variable is missing` on Startup

**Symptom:** The framework throws `ENVIRONMENT variable is missing in .env file` and exits before running any tests.

**Cause:** The `.env` file does not exist at the project root, or the `ENVIRONMENT` key is not set inside it.

**Fix:** Create or update `.env` at the project root with at minimum:
```env
ENVIRONMENT=staging
```

See [SETUP_GUIDE.md](SETUP_GUIDE.md) for the full `.env` template with all required and optional variables.

---

## 7. Group Lifecycle Tests Fail — `leader_lifecycle.json` Missing

**Symptom:** The `group-lifecycle` project fails immediately with a storage state file not found error. No group lifecycle tests run at all.

**Cause:** `setup-leader-lifecycle` has not been run, so `storage/auth/leader_lifecycle.json` does not exist. The `group-lifecycle` project depends on this file exclusively.

**Fix:** Run setup projects in the required order:
```bash
npx playwright test --project=setup-auth
npx playwright test --project=setup-leader-lifecycle
npx playwright test --project=group-lifecycle
```

Or run the full suite — dependencies resolve automatically:
```bash
npx playwright test
```

> Do not confuse `leader_lifecycle.json` with `leader_functional.json`. They are separate files for separate purposes. `leader_lifecycle.json` is consumed by group-lifecycle. `leader_functional.json` is used by the MGT empty-state tests in the `default` project and is never consumed.

---

## 8. `Tracing has been already started` Error

**Symptom:** A test crashes with a tracing conflict error in a fixture or role context.

**Cause:** A spec or fixture is manually calling `context.tracing.start()`. This conflicts with the automatic tracing that `playwright.config.ts` manages via `trace: 'retain-on-failure'`. Playwright does not allow two simultaneous tracing sessions on the same context.

**Fix:** Remove all manual `context.tracing.start()` and `context.tracing.stop()` calls. The configuration handles tracing automatically — manual calls are not needed and cause crashes.

---

## 9. Side Panel Click Fails After Visibility Check

**Symptom:** `expect(button).toBeVisible()` passes in test N, but `button.click()` times out in test N+1 within the same serial suite.

**Cause:** In serial suites, side panels and modals can auto-close or animate between individual tests. By the time test N+1 runs, the locator may be detached or the element may no longer be interactable, even though it was visible moments earlier.

**Fix:** Re-assert element visibility immediately before every interaction in serial suites — do not assume state from the previous test is still valid:

```typescript
await expect(sidePanel).toBeVisible({ timeout: 10_000 });
await expect(button).toBeVisible({ timeout: 10_000 });
await button.click();
```

---

## 10. CI Gate — Tests Not Running on Push

**Symptom:** A push or PR triggers a GitHub Actions workflow run, but the smoke or regression tests are skipped and show as not executed.

**Cause:** `config/ci-config.json` has `"enableAutoRun": false`. The CI gate is disabled, so push and PR triggers are suppressed.

**Fix:** Set `enableAutoRun` to `true` in `config/ci-config.json`. Manual workflow dispatch always runs regardless of this flag — use that as a workaround while investigating the gate.

---

## 11. MGT Empty-State Tests Fail — `leader_functional.json` Missing or Polluted

**Symptom:** Tests `MGT-02`, `MGT-03`, `MGT-04`, or `MGT-07` fail because "Connect Your Stripe Account" or "Most Requested Groups" elements are not found. A group card appears instead of empty state.

**Cause A — File missing:** `setup-leader-functional` has not been run yet.

**Fix:**
```bash
npx playwright test --project=setup-leader-functional
```

**Cause B — File polluted:** A previous run of `group-lifecycle` ran against this account (which should not happen — they now use separate files). Verify `playwright.config.ts` shows `group-lifecycle` depending on `setup-leader-lifecycle`, not `setup-leader-functional`.

**Cause C — Account data drift:** A test outside of the framework joined or created something on the `leader_functional.json` account directly.

**Fix for B and C:** Re-provision a clean account:
```bash
npx playwright test --project=setup-leader-functional
```

> `leader_functional.json` and `leader_lifecycle.json` must never point to the same account. If you see the same email in both files, re-run both setup projects to generate fresh isolated accounts.

---

## 13. Plan Transition Tests Fail — `leader_active_plan_transition.json` Missing

**Symptom:** The `plan-transition` project fails immediately with a storage state file not found error. No plan transition tests run at all.

**Cause:** `setup-leader-active-plan-transition` has not been run, so `storage/auth/leader_active_plan_transition.json` does not exist. The `plan-transition` project depends on this file exclusively.

**Fix:** Run setup projects in the required order:
```bash
npx playwright test --project=setup-auth
npx playwright test --project=setup-leader-active-plan-transition
npx playwright test --project=plan-transition
```

Or run the full suite — dependencies resolve automatically:
```bash
npx playwright test
```

> `leader_active_plan_transition.json` represents a leader with Active Plan ($19) + 1 active group already created. The setup script registers a fresh account, pays the Active Plan via Stripe, creates one group, then saves the session. This is different from `leader_lifecycle.json` (no groups yet) and `leader_functional.json` (no Stripe at all).

---

## 14. Group Transition Tests Fail — `leader_active_group_transition.json` Missing or Stale

**Symptom A — file missing:** The `group-transition` project fails immediately with a storage state file not found error. No group transition tests run at all.

**Cause:** `setup-leader-active-group-transition` has not been run, so `storage/auth/leader_active_group_transition.json` does not exist. The `group-transition` project depends on this file exclusively.

**Fix:**
```bash
npx playwright test --project=setup-auth
npx playwright test --project=setup-leader-active-group-transition
npx playwright test --project=group-transition
```

Or run the full suite — dependencies resolve automatically:
```bash
npx playwright test
```

**Symptom B — DL-01 fails ("$19 subscription not visible"):** The first Downgrade test asserts that the account starts in Active Plan state, but the assertion fails. The other tests are then skipped because they're serial.

**Cause:** The storage state file exists, but the underlying account state on the server has drifted. The destructive `group-transition` flow (downgrade → reactivate → delete) leaves the account in different states across runs; if the previous run was interrupted mid-flow, the saved JSON tokens are still valid for login but the server account is no longer in "Active Plan + 1 Active Group" state.

**Fix:** Force a re-provision by deleting the stale JSON and re-running the setup project:
```bash
rm storage/auth/leader_active_group_transition.json     # bash
# or
Remove-Item storage/auth/leader_active_group_transition.json     # PowerShell

npx playwright test --project=setup-leader-active-group-transition
npx playwright test --project=group-transition
```

> `leader_active_group_transition.json` represents a leader with Active Plan ($19) + 1 active group — the same starting condition as `leader_active_plan_transition.json`, but a separately provisioned isolated account. Sharing the file between the two projects would create race conditions (both mutate the account permanently). This is different from `leader_active_plan_transition.json` (changes hosting plan tier via "Change Plan") — `leader_active_group_transition.json` covers the per-group 3-dot Subscription Options menu (Downgrade group / Reactivate / Cancel & Delete).

---

## 12. New Consumed State Causes Random Failures in Unrelated Tests

**Symptom:** After adding a new storage state or test project, unrelated tests start failing intermittently.

**Cause:** Two test projects are sharing the same consumed storage state file. When one project mutates the account (creates groups, makes payments), the other project sees polluted data.

**Fix:** Each consumed state must have its own dedicated setup project and storage state file. Review `playwright.config.ts` — each consuming project must declare a unique dependency pointing to a unique setup project that writes to a unique JSON file.

```
WRONG:  group-lifecycle → setup-leader-functional → leader_functional.json
        default (MGT)   → setup-leader-functional → leader_functional.json  ← shared = race condition

CORRECT: group-lifecycle → setup-leader-lifecycle → leader_lifecycle.json
         default (MGT)   → setup-leader-functional → leader_functional.json  ← isolated
```

---

## 15. Forgot Password Test Fails — Mailinator Inbox Empty

**Symptom:** Phase 3 (`FORGOT-03`) fails with `TimeoutError: browserContext.waitForEvent: Timeout exceeded while waiting for event "page"`. Mailinator inbox shows 0 emails or redirects to the Mailinator homepage.

**Cause:** `STAGING_FORGOT_PASSWORD_USERNAME` is set to a `pw_auto_mh_*` account. The staging backend suppresses ALL email delivery for `pw_auto_mh_*` accounts (the same mechanism that enables OTP bypass). The reset email is never sent, so Mailinator's inbox is always empty.

**Fix:** The forgot-password account MUST use the `mh_` prefix (or any non-`pw_auto_mh_` prefix) so the backend delivers the real email.

Correct configuration in `.env`:
```env
STAGING_FORGOT_PASSWORD_USERNAME=mh_forgotpass@mailinator.com
```

This account (`mh_forgotpass@mailinator.com` / `Am123456`) was registered on staging 2026-06-03. If it needs to be re-registered:
```bash
# Register via the existing registration helper in headed mode
npx playwright test specs/scripts/register-forgotpass-account.spec.ts --project=default --headed
```

> Never revert this to `pw_auto_mh_forgotpass@mailinator.com` — the inbox will always be empty.

---

## 16. TC-10 Payment Execution Timed Out (Stripe)

**Symptom:** `group-join-flow.spec.ts` TC-10 fails with `TimeoutError: page.waitForURL: Timeout 30000ms exceeded` or `Promise.race timeout`. The Stripe payment form was filled but the payment didn't complete within the timeout.

**Cause A — Stripe processing slow:** Stripe test-mode on staging can take >30s under CI load. The race timeout in `StripePage.submitPayment` was previously 30s and is now 60s.

**Cause B — Country dropdown reverted:** Stripe auto-sets the country to the runner's IP-based default (India for typical CI environments). If `selectOption('US')` was called but Stripe reverted to India, payment processing is slower or fails validation.

**Fix:** Verify both are in place in the code:
1. `StripePage.submitPayment` — `Promise.race` uses `timeout: 60_000` (not 30_000)
2. `StripePage.fillPaymentDetails` — after `selectOption(countryCode)`, verifies and re-selects after 500ms
3. TC-10 in `group-join-flow.spec.ts` has `test.setTimeout(120_000)`

If all three are in place and it still fails, the issue is staging network latency — re-run once.

---

## 17. Session Project Tests Fail — Storage State Missing

**Symptom:** The `session` project fails immediately with a storage state file not found error (`member.json` or similar).

**Cause:** `setup-auth` has not been run. The `session` project depends only on `setup-auth` (it uses the stable `member.json` for the member login step).

**Fix:**
```bash
npx playwright test --project=setup-auth
npx playwright test --project=session
```

Or run the full suite — dependencies resolve automatically:
```bash
npx playwright test
```

> `session` does NOT require `setup-member-subscribed`. The session flow creates a fresh leader every run and logs in with the stable `member.json`. If you mistakenly run `session` with `--project=chat`, it will fail — these are separate projects.

---

## General Debug Workflow

When a test fails and the cause is not immediately obvious, work through this sequence:

```bash
# Step 1 — Run headed to watch what actually happens in the browser
npx playwright test <spec-file> --project=<project> --headed

# Step 2 — Use Playwright Inspector to step through each action
npx playwright test <spec-file> --project=<project> --debug

# Step 3 — Open the trace file from the last failure (full timeline, network, screenshots)
npx playwright show-trace test-results/<folder>/trace.zip

# Step 4 — Confirm test discovery is working correctly (catch file path or naming issues)
npx playwright test --list
```
