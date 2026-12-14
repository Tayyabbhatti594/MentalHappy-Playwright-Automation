import { test, expect } from '../../../lib/fixtures/index';
import { applyEnterpriseContextSettings } from '../../../lib/fixtures/base.fixture';
import { ProfilePlanBillingPage } from '../../../lib/pages/profile/ProfilePlanBillingPage';
import { GroupMoveToListingModal } from '../../../lib/pages/group/GroupMoveToListingModal';
import { GroupCancelDeleteModal } from '../../../lib/pages/group/GroupCancelDeleteModal';
import { StripePage } from '../../../lib/pages/payment/StripePage';
import { PaymentHelper } from '../../../lib/helpers/PaymentHelper';
import { Logger } from '../../../lib/utils/Logger';
import { UI_CONSTANTS } from '../../../lib/data/constants/ui-constants';
import { BrowserContext, Page } from '@playwright/test';
import path from 'path';

/**
 * Group Transition — Downgrade · Reactivate · Cancel & Delete (3 serial tests)
 * ---------------------------------------------------------------------------
 * Bucket 2: State-consuming serial flow.
 * Auth state: leader_active_group_transition.json (Active Plan $19 + 1 Active Group)
 * Execution: serial, shared browser context — state carries across all 3 tests.
 *
 * Test 1 — Downgrade:        Active Group     → Listing (Paused)
 * Test 2 — Reactivate:       Listing (Paused) → Active Group (Stripe payment)
 * Test 3 — Cancel & Delete:  Active Group     → deleted (subscription cancelled)
 *
 * This spec tests the group-level Subscription Options 3-dot menu actions,
 * which is distinct from active-plan-transition.spec.ts (that one changes
 * the hosting plan tier via "Change Plan").
 */
// Disable retries — this is a serial destructive flow. If Test 1 destroys
// state and then fails, the retry would replay against a different starting
// state and compound errors (e.g. trying to Downgrade an already-Paused
// account). One-shot semantics are correct for this suite.
test.describe.configure({ retries: 0 });

test.describe.serial('Group Transition — Downgrade · Reactivate · Cancel & Delete', {
    tag: ['@regression', '@leader', '@group', '@payment'],
}, () => {

    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let suiteFailed = false;

    test.beforeAll(async ({ browser, baseURL }, testInfo) => {
        sharedContext = await browser.newContext({
            storageState: path.resolve(process.cwd(), 'storage/auth/leader_active_group_transition.json'),
            baseURL: baseURL,
            recordVideo: { dir: testInfo.outputPath('videos') },
        });
        await applyEnterpriseContextSettings(sharedContext, testInfo);
        sharedPage = await sharedContext.newPage();
        Logger.info('[LIFECYCLE] Shared context initialised — Active Plan + 1 Active Group starting state');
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
            testInfo.attachments.push({ name: 'group-transition-video', path: videoPath, contentType: 'video/webm' });
        }
    });

    // ── TEST 1 — DOWNGRADE TO LISTING ────────────────────────────────────────
    test('Downgrade: Active Group → Listing — verifies modal flow, success toast, and paused billing state', async () => {
        const page = sharedPage;
        const profilePlanBillingPage = new ProfilePlanBillingPage(page);
        const moveToListingModal = new GroupMoveToListingModal(page);

        await test.step('DL-01: Plan & Billing — verify Active Plan ($19) is the starting state', async () => {
            await profilePlanBillingPage.goto();
            await profilePlanBillingPage.verifyPageLoaded();
            await profilePlanBillingPage.verifySubscriptionVisible(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
            Logger.success('DL-01 PASSED: $19 Active Plan confirmed');
        });

        await test.step('DL-02: 3-dot menu — verify Active-state options ("Cancel & Delete Group" + "Downgrade to Listing")', async () => {
            await profilePlanBillingPage.verifyActiveStateMenuOptions();
            Logger.success('DL-02 PASSED: Active-state subscription menu options confirmed');
        });

        await test.step('DL-03: Click "Downgrade to Listing" → verify "Move Group to Listing Mode?" modal appears', async () => {
            await profilePlanBillingPage.clickDowngradeToListingFromMenu();
            await moveToListingModal.verifyVisible();
            Logger.success('DL-03 PASSED: Move to Listing modal opened with correct heading');
        });

        await test.step('DL-04: Modal — verify warning bullets visible (sessions cancel + payments stop)', async () => {
            await moveToListingModal.verifyWarningBulletsVisible();
            Logger.success('DL-04 PASSED: Modal warning bullets verified');
        });

        await test.step('DL-05: Click "Downgrade to Listing" in modal → verify success toast', async () => {
            await moveToListingModal.clickDowngradeToListing();
            await moveToListingModal.verifySuccessToast();
            Logger.success('DL-05 PASSED: Success toast "Group Downgraded to Listing Successfully" confirmed');
        });

        await test.step('DL-06: Plan & Billing — verify $19 Active Group subscription is replaced with Listing plan', async () => {
            await profilePlanBillingPage.goto();
            await profilePlanBillingPage.verifyPageLoaded();
            await profilePlanBillingPage.verifySubscriptionNotVisible(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
            Logger.success('DL-06 PASSED: $19 subscription absent — downgrade reflected in billing UI');
        });

        await test.step('DL-07: 3-dot menu — verify Listing-state options ("Cancel & Delete Group" + "Upgrade to Active Group")', async () => {
            await profilePlanBillingPage.verifyPausedStateMenuOptions();
            Logger.success('DL-07 PASSED: Listing-state Group options menu confirmed');
        });
    });

    // ── TEST 2 — REACTIVATE SUBSCRIPTION ─────────────────────────────────────
    test('Reactivate: Listing → Active Group — verifies Stripe payment, billing restoration, and Active-state menu', async () => {
        const page = sharedPage;
        const profilePlanBillingPage = new ProfilePlanBillingPage(page);
        const stripePage = new StripePage(page);

        await test.step('RA-01: Plan & Billing — confirm $19 subscription is absent (Listing plan starting state from Test 1)', async () => {
            await profilePlanBillingPage.goto();
            await profilePlanBillingPage.verifyPageLoaded();
            await profilePlanBillingPage.verifySubscriptionNotVisible(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
            Logger.success('RA-01 PASSED: $19 absent — Listing plan starting state confirmed');
        });

        await test.step('RA-02: Click "Upgrade to Active Group" from Group options menu → verify redirect to Stripe', async () => {
            await profilePlanBillingPage.clickReactivateSubscriptionFromMenu();
            await stripePage.verifyStripeFormVisible();
            Logger.success('RA-02 PASSED: Stripe checkout form loaded after Upgrade to Active Group click');
        });

        await test.step('RA-03: Complete Stripe payment → verify redirect back to app', async () => {
            await PaymentHelper.fillStripeAndPay(page);
            await PaymentHelper.verifyPlanChangeAndReturn(page, 'plan=ACTIVE_GROUP');
            Logger.success('RA-03 PASSED: Payment complete — redirected to app with plan=ACTIVE_GROUP');
        });

        await test.step('RA-04: Plan & Billing — verify $19 subscription restored (no Paused suffix)', async () => {
            await profilePlanBillingPage.waitForSubscriptionAfterPayment(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
            Logger.success('RA-04 PASSED: $19 Active Plan subscription restored on Plan & Billing');
        });

        await test.step('RA-05: 3-dot menu — verify Active-state options have returned ("Cancel & Delete Group" + "Downgrade to Listing")', async () => {
            await profilePlanBillingPage.verifyActiveStateMenuOptions();
            Logger.success('RA-05 PASSED: Reactivation fully confirmed via Active-state menu');
        });
    });

    // ── TEST 3 — CANCEL & DELETE GROUP ───────────────────────────────────────
    test('Cancel & Delete: Active Group → Deleted — verifies outer modal, reason flow, and success toast', async () => {
        const page = sharedPage;
        const profilePlanBillingPage = new ProfilePlanBillingPage(page);
        const cancelDeleteModal = new GroupCancelDeleteModal(page);

        await test.step('CD-01: Plan & Billing — confirm Active state (Test 2 left us here)', async () => {
            await profilePlanBillingPage.goto();
            await profilePlanBillingPage.verifyPageLoaded();
            await profilePlanBillingPage.verifySubscriptionVisible(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
            Logger.success('CD-01 PASSED: Active Plan confirmed as starting point');
        });

        await test.step('CD-02: Click "Cancel & Delete Group" from 3-dot menu → verify outer 2-button modal', async () => {
            await profilePlanBillingPage.clickCancelAndDeleteFromMenu();
            await cancelDeleteModal.verifyOuterModalVisible();
            Logger.success('CD-02 PASSED: Outer modal opened with [Downgrade to Listing] + [Delete Group] choices');
        });

        await test.step('CD-03: Click "Delete Group" in outer modal → verify Reason modal appears', async () => {
            await cancelDeleteModal.clickOuterDeleteGroup();
            await cancelDeleteModal.verifyReasonModalVisible();
            Logger.success('CD-03 PASSED: Reason-selection modal opened with "Why Are You Leaving?"');
        });

        await test.step('CD-04: Verify "Continue to Delete" starts disabled (no reason selected yet)', async () => {
            await cancelDeleteModal.verifyContinueToDeleteDisabled();
            Logger.success('CD-04 PASSED: "Continue to Delete" correctly disabled before reason selection');
        });

        await test.step('CD-05: Select a reason → verify "Continue to Delete" becomes enabled', async () => {
            await cancelDeleteModal.selectFirstReason();
            await cancelDeleteModal.verifyContinueToDeleteEnabled();
            Logger.success('CD-05 PASSED: "Continue to Delete" enabled after reason selection');
        });

        await test.step('CD-06: Click "Continue to Delete" → verify success toast', async () => {
            await cancelDeleteModal.clickContinueToDelete();
            await cancelDeleteModal.verifyDeleteSuccessToast();
            Logger.success('CD-06 PASSED: Success toast "Subscription canceled and Group Deleted Successfully" confirmed');
        });

        await test.step('CD-07: Plan & Billing — verify group is gone (3-dot Subscription Options button no longer rendered)', async () => {
            // Known product behavior (documented in GROUP_TRANSITION_PLAN — "Important
            // Observations"): the success toast says "Subscription canceled and Group
            // Deleted" but the subscription card itself persists in Paused state — only
            // the GROUP is actually deleted. So we can't assert "$19 not visible";
            // instead, assert the 3-dot Subscription Options button is gone (it only
            // renders when a group is attached to the subscription).
            await profilePlanBillingPage.goto();
            await profilePlanBillingPage.verifyPageLoaded();
            await expect(
                page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.SUBSCRIPTION_OPTIONS_ARIA, exact: true })
            ).not.toBeVisible({ timeout: 10_000 });
            Logger.success('CD-07 PASSED: Subscription Options 3-dot button absent — group successfully deleted (per actual product behavior)');
        });
    });
});
