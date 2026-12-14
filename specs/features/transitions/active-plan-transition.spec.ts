import { test, expect } from '../../../lib/fixtures/index';
import { applyEnterpriseContextSettings } from '../../../lib/fixtures/base.fixture';
import { ProfilePlanBillingPage } from '../../../lib/pages/profile/ProfilePlanBillingPage';
import { HostingPlanPage } from '../../../lib/pages/hosting/HostingPlanPage';
import { DowngradeConfirmationPage } from '../../../lib/pages/hosting/DowngradeConfirmationPage';
import { DowngradeConfirmationModal } from '../../../lib/pages/hosting/DowngradeConfirmationModal';
import { StripePage } from '../../../lib/pages/payment/StripePage';
import { PaymentHelper } from '../../../lib/helpers/PaymentHelper';
import { Logger } from '../../../lib/utils/Logger';
import { UI_CONSTANTS } from '../../../lib/data/constants/ui-constants';
import { ROUTE_PATHS } from '../../../config/urls';
import { BrowserContext, Page } from '@playwright/test';
import path from 'path';

/**
 * Hosting Plan Transition — Full Cycle (3 serial tests)
 * -----------------------------------------------------
 * Bucket 2: State-consuming serial flow.
 * Auth state: leader_active_plan_transition.json (Active Plan $19 + 1 active group)
 * Execution: serial, shared browser context so state carries across all 3 tests.
 *
 * Test 1 — Downgrade:   Active Plan ($19)  → Listing (Free)
 * Test 2 — Re-activate: Listing (Free)     → Active Plan ($19)
 * Test 3 — Upgrade:     Active Plan ($19)  → Multi-Group Plan ($49)
 */
test.describe.serial('Hosting Plan Transition — Downgrade · Re-activate · Upgrade', {
    tag: ['@regression', '@leader', '@payment'],
}, () => {

    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let suiteFailed = false;

    test.beforeAll(async ({ browser, baseURL }, testInfo) => {
        sharedContext = await browser.newContext({
            storageState: path.resolve(process.cwd(), 'storage/auth/leader_active_plan_transition.json'),
            baseURL: baseURL,
            recordVideo: { dir: testInfo.outputPath('videos') },
        });
        await applyEnterpriseContextSettings(sharedContext, testInfo);
        sharedPage = await sharedContext.newPage();
        Logger.info('[LIFECYCLE] Shared context initialised — Active Plan ($19) starting state');
    });

    test.afterEach(async ({}, testInfo) => {
        if (testInfo.status !== testInfo.expectedStatus) suiteFailed = true;
    });

    test.afterAll(async ({}, testInfo) => {
        const video = sharedPage?.video();
        try {
            if (sharedPage) await sharedPage.close();
            if (sharedContext) await sharedContext.close();
        } catch { /* disposed */ }
        if (suiteFailed && video) {
            const videoPath = await video.path();
            testInfo.attachments.push({ name: 'transition-video', path: videoPath, contentType: 'video/webm' });
        }
    });

    // ── TEST 1 ────────────────────────────────────────────────────────────────
    test('Downgrade: Active Plan ($19) → Listing — verifies billing removal, plan card state, and full downgrade flow', async () => {
        const page = sharedPage;
        const profilePlanBillingPage = new ProfilePlanBillingPage(page);
        const hostingPlanPage = new HostingPlanPage(page);
        const downgradeConfirmationPage = new DowngradeConfirmationPage(page);
        const downgradeConfirmationModal = new DowngradeConfirmationModal(page);

        await test.step('D-01: Plan & Billing — verify Active Plan ($19) subscription is active before downgrade', async () => {
            await profilePlanBillingPage.goto();
            await profilePlanBillingPage.verifyPageLoaded();
            await profilePlanBillingPage.verifySubscriptionVisible(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
            Logger.success('D-01 PASSED: $19 Active Plan confirmed on Plan & Billing');
        });

        await test.step('D-02: Click "Change Plan" → verify redirect to Hosting Plan page URL', async () => {
            await profilePlanBillingPage.clickChangePlan();
            await hostingPlanPage.verifyPageLoaded();
            Logger.success('D-02 PASSED: Redirected to Hosting Plan page');
        });

        await test.step('D-03: Hosting Plan — verify Active Plan card shows "Current Plan" (user is on Active)', async () => {
            await hostingPlanPage.verifyCurrentPlanDisabled();
            Logger.success('D-03 PASSED: "Current Plan" label confirmed on Active Plan card');
        });

        await test.step('D-04: Hosting Plan — verify Free plan card shows "Downgrade" CTA (downgrade path is available)', async () => {
            await hostingPlanPage.verifyDowngradeCTAVisible();
            Logger.success('D-04 PASSED: "Downgrade" CTA visible on Free plan card');
        });

        await test.step('D-05: Click "Downgrade" → verify Downgrade Confirmation page loads with correct heading', async () => {
            await hostingPlanPage.clickDowngrade();
            await downgradeConfirmationPage.verifyPageLoaded();
            Logger.success('D-05 PASSED: Downgrade Confirmation page loaded with heading');
        });

        await test.step('D-06: Confirmation page — verify consequence warnings visible (sessions canceled + payments stop)', async () => {
            await downgradeConfirmationPage.verifyConsequencesBulletVisible();
            Logger.success('D-06 PASSED: Both consequence warnings confirmed visible');
        });

        await test.step('D-07: Click "Downgrade" button → verify confirmation modal appears with policy text and action button', async () => {
            await downgradeConfirmationPage.clickDowngrade();
            await downgradeConfirmationModal.verifyVisible();
            Logger.success('D-07 PASSED: Modal appeared — policy text and "Delete & Downgrade" button verified');
        });

        await test.step('D-08: Click "Downgrade" → verify page stays on Plan & Billing (downgrade complete)', async () => {
            await downgradeConfirmationModal.clickDeleteAndDowngrade();
            await expect(page).toHaveURL(new RegExp(ROUTE_PATHS.PROFILE_PLAN_BILLING), { timeout: 20_000 });
            Logger.success('D-08 PASSED: Plan & Billing page confirmed — downgrade complete');
        });

        await test.step('D-09: Plan & Billing — verify $19 subscription is GONE (billing reflects Listing plan)', async () => {
            await profilePlanBillingPage.goto();
            await profilePlanBillingPage.verifyPageLoaded();
            await profilePlanBillingPage.verifySubscriptionNotVisible(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
            Logger.success('D-09 PASSED: $19 subscription absent — billing confirmed as Listing plan');
        });

        await test.step('D-10: Hosting Plan — verify "Upgrade to Active Group" CTA visible (Listing is now current plan)', async () => {
            await profilePlanBillingPage.clickChangePlan();
            await hostingPlanPage.verifyPageLoaded();
            await hostingPlanPage.verifyActivePlanCTAVisible();
            Logger.success('D-10 PASSED: Active Plan CTA visible — Listing is now the current plan');
        });
    });

    // ── TEST 2 ────────────────────────────────────────────────────────────────
    test('Re-activate: Listing → Active Plan ($19) — verifies Stripe payment, billing restoration, and plan card state', async () => {
        const page = sharedPage;
        const profilePlanBillingPage = new ProfilePlanBillingPage(page);
        const hostingPlanPage = new HostingPlanPage(page);
        const stripePage = new StripePage(page);

        await test.step('R-01: Plan & Billing — confirm NO $19 subscription (starting state: Listing plan)', async () => {
            await profilePlanBillingPage.goto();
            await profilePlanBillingPage.verifyPageLoaded();
            await profilePlanBillingPage.verifySubscriptionNotVisible(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
            Logger.success('R-01 PASSED: No $19 subscription — Listing plan starting state confirmed');
        });

        await test.step('R-02: Click "Change Plan" → verify redirect to Hosting Plan page', async () => {
            await profilePlanBillingPage.clickChangePlan();
            await hostingPlanPage.verifyPageLoaded();
            Logger.success('R-02 PASSED: Redirected to Hosting Plan page');
        });

        await test.step('R-03: Hosting Plan — verify "Current Plan" label is present (Listing plan is current)', async () => {
            await hostingPlanPage.verifyCurrentPlanDisabled();
            Logger.success('R-03 PASSED: "Current Plan" label confirmed — Listing is current');
        });

        await test.step('R-04: Hosting Plan — verify Active Plan shows "Upgrade to Active Group" CTA (re-activation available)', async () => {
            await hostingPlanPage.verifyActivePlanCTAVisible();
            Logger.success('R-04 PASSED: "Upgrade to Active Group" CTA visible and available');
        });

        await test.step('R-05: Select Active Plan → verify "Pay Now" button appears (plan selection registered)', async () => {
            await hostingPlanPage.selectActivePlan();
            await hostingPlanPage.verifyPayNowVisible();
            Logger.success('R-05 PASSED: "Pay Now" button appeared after Active Plan selection');
        });

        await test.step('R-06: Click "Pay Now" → verify Stripe checkout form loads', async () => {
            await hostingPlanPage.clickPayNow();
            await stripePage.verifyStripeFormVisible();
            Logger.success('R-06 PASSED: Stripe checkout form loaded successfully');
        });

        await test.step('R-07: Complete Stripe payment → verify redirect URL contains plan=ACTIVE_GROUP', async () => {
            await PaymentHelper.fillStripeAndPay(page);
            await PaymentHelper.verifyPlanChangeAndReturn(page, 'plan=ACTIVE_GROUP');
            Logger.success('R-07 PASSED: Payment complete — plan=ACTIVE_GROUP confirmed in redirect URL');
        });

        await test.step('R-08: Plan & Billing — verify $19 subscription restored (Active Plan billing active)', async () => {
            await profilePlanBillingPage.waitForSubscriptionAfterPayment(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
            Logger.success('R-08 PASSED: $19 subscription restored — Active Plan billing confirmed');
        });

        await test.step('R-09: Hosting Plan — verify Active Plan shows "Current Plan" + "Downgrade" CTA (re-activation confirmed)', async () => {
            // Navigate directly — avoids the clickChangePlan() timing race where the page may
            // briefly show Listing state before settling into Active Plan state post-reactivation.
            await hostingPlanPage.goto();
            await hostingPlanPage.verifyDowngradeCTAVisible();
            await hostingPlanPage.verifyCurrentPlanDisabled();
            Logger.success('R-09 PASSED: "Downgrade" CTA + "Current Plan" confirmed — Active Plan fully active');
        });

        await test.step('R-10: Hosting Plan — confirm "Downgrade" CTA persists (plan state is stable)', async () => {
            await hostingPlanPage.verifyDowngradeCTAVisible();
            Logger.success('R-10 PASSED: "Downgrade" CTA stable — Active Plan re-activation fully verified');
        });
    });

    // ── TEST 3 ────────────────────────────────────────────────────────────────
    test('Upgrade: Active Plan ($19) → Multi-Group Plan ($49) — verifies Stripe payment, $49 billing, and Multi-Group card state', async () => {
        const page = sharedPage;
        const profilePlanBillingPage = new ProfilePlanBillingPage(page);
        const hostingPlanPage = new HostingPlanPage(page);
        const stripePage = new StripePage(page);

        await test.step('U-01: Plan & Billing — verify Active Plan ($19) is active (starting state for upgrade)', async () => {
            await profilePlanBillingPage.goto();
            await profilePlanBillingPage.verifyPageLoaded();
            await profilePlanBillingPage.verifySubscriptionVisible(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
            Logger.success('U-01 PASSED: $19 Active Plan confirmed — ready to upgrade');
        });

        await test.step('U-02: Click "Change Plan" → verify redirect to Hosting Plan page', async () => {
            await profilePlanBillingPage.clickChangePlan();
            await hostingPlanPage.verifyPageLoaded();
            Logger.success('U-02 PASSED: Redirected to Hosting Plan page');
        });

        await test.step('U-03: Hosting Plan — verify Active Plan card shows "Current Plan" (user is on Active)', async () => {
            await hostingPlanPage.verifyCurrentPlanDisabled();
            Logger.success('U-03 PASSED: "Current Plan" label on Active Plan card confirmed');
        });

        await test.step('U-04: Hosting Plan — verify Multi-Group card shows "Upgrade to Multi-Group" CTA (upgrade path available)', async () => {
            await hostingPlanPage.verifyMultiGroupCTAVisible();
            Logger.success('U-04 PASSED: "Upgrade to Multi-Group" CTA visible and available');
        });

        await test.step('U-05: Select Multi-Group Plan → verify "Pay Now" button appears (plan selection registered)', async () => {
            await hostingPlanPage.selectMultiGroupPlan();
            await hostingPlanPage.verifyPayNowVisible();
            Logger.success('U-05 PASSED: "Pay Now" button appeared after Multi-Group selection');
        });

        await test.step('U-06: Click "Pay Now" → verify Stripe checkout form loads', async () => {
            await hostingPlanPage.clickPayNow();
            await stripePage.verifyStripeFormVisible();
            Logger.success('U-06 PASSED: Stripe checkout form loaded successfully');
        });

        await test.step('U-07: Complete Stripe payment ($49) → verify payment completes and returns to app', async () => {
            await PaymentHelper.fillStripeAndPay(page);
            await PaymentHelper.verifyPlanChangeAndReturn(page);
            Logger.success('U-07 PASSED: Payment complete — redirected back to app');
        });

        await test.step('U-08: Plan & Billing — verify Multi-Group Plan ($49) subscription is now active', async () => {
            await profilePlanBillingPage.waitForSubscriptionAfterPayment(UI_CONSTANTS.GROUPS.HOSTING.MULTI_GROUP_PLAN_PRICE);
            Logger.success('U-08 PASSED: $49 Multi-Group Plan confirmed on Plan & Billing');
        });

        await test.step('U-09: Hosting Plan — verify "Downgrade" CTA + "Current Plan" visible (upgrade confirmed in UI)', async () => {
            // Navigate directly to avoid post-payment timing race in verifyPageLoaded()
            await hostingPlanPage.goto();
            await hostingPlanPage.verifyDowngradeCTAVisible();
            await hostingPlanPage.verifyCurrentPlanDisabled();
            Logger.success('U-09 PASSED: "Downgrade" CTA + "Current Plan" confirmed — Multi-Group upgrade verified');
        });

        await test.step('U-10: Hosting Plan — verify "Downgrade" CTA visible (Multi-Group is active and downgradeable)', async () => {
            await hostingPlanPage.verifyDowngradeCTAVisible();
            Logger.success('U-10 PASSED: "Downgrade" CTA visible — Multi-Group Plan fully active');
        });
    });
});
