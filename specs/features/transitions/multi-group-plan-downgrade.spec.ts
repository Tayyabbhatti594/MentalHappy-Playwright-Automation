import { test, expect } from '../../../lib/fixtures/index';
import { applyEnterpriseContextSettings } from '../../../lib/fixtures/base.fixture';
import { ProfilePlanBillingPage } from '../../../lib/pages/profile/ProfilePlanBillingPage';
import { HostingPlanPage } from '../../../lib/pages/hosting/HostingPlanPage';
import { MultiGroupDowngradeSelectionPage } from '../../../lib/pages/hosting/MultiGroupDowngradeSelectionPage';
import { MultiGroupDowngradeConfirmationModal } from '../../../lib/pages/hosting/MultiGroupDowngradeConfirmationModal';
import { MyGroupsPage } from '../../../lib/pages/dashboard/MyGroupsPage';
import { Logger } from '../../../lib/utils/Logger';
import { UI_CONSTANTS } from '../../../lib/data/constants/ui-constants';
import { BrowserContext, Page } from '@playwright/test';
import path from 'path';

/**
 * Multi-Group Plan Downgrade — Multi-Group ($49) → Active Group ($19)
 * ------------------------------------------------------------------
 * Bucket 2: State-consuming serial flow (deletes groups + changes plan).
 * Auth state: leader_multi_group_downgrade.json — a DEDICATED, provisioned-fresh
 * Multi-Group ($49 + 3 active groups) account (see leader-multi-group-downgrade.setup.ts).
 * Never reuse leader_multi_group_hosting_plan here — that account is shared
 * (group-plan-limits) and this flow is destructive.
 * Execution: serial, shared browser context so state carries across the flow.
 *
 * Unlike the Active Plan → Listing downgrade (single confirmation), downgrading FROM the
 * Multi-Group plan forces the leader to pick which groups to delete down to the Active
 * plan's 1-group limit, via a dedicated selection page + confirmation modal.
 *
 * Covers the 5 validation scenarios:
 *   1. Action disabled when fewer than required groups are selected.
 *   2. Action enabled after selecting the required number of groups.
 *   3. Confirmation modal displayed after clicking the action.
 *   4. Selected groups in the modal match the user's selections.
 *   5. Successful downgrade after final confirmation (plan changes + groups removed).
 */
test.describe.serial('Multi-Group Plan Downgrade — Multi-Group ($49) → Active Group ($19)', {
    tag: ['@regression', '@leader', '@payment'],
}, () => {

    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let suiteFailed = false;

    test.beforeAll(async ({ browser, baseURL }, testInfo) => {
        sharedContext = await browser.newContext({
            storageState: path.resolve(process.cwd(), 'storage/auth/leader_multi_group_downgrade.json'),
            baseURL: baseURL,
            recordVideo: { dir: testInfo.outputPath('videos') },
        });
        await applyEnterpriseContextSettings(sharedContext, testInfo);
        sharedPage = await sharedContext.newPage();
        Logger.info('[LIFECYCLE] Shared context initialised — Multi-Group ($49) + 3 groups starting state');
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
            testInfo.attachments.push({ name: 'multi-group-downgrade-video', path: videoPath, contentType: 'video/webm' });
        }
    });

    test('Downgrade: Multi-Group ($49) → Active ($19) — select groups to delete, confirm, and verify plan + group removal', async () => {
        const page = sharedPage;
        const profilePlanBillingPage = new ProfilePlanBillingPage(page);
        const hostingPlanPage = new HostingPlanPage(page);
        const selectionPage = new MultiGroupDowngradeSelectionPage(page);
        const confirmationModal = new MultiGroupDowngradeConfirmationModal(page);
        const myGroupsPage = new MyGroupsPage(page);

        let selectedGroups: string[] = [];

        await test.step('MGD-01: Plan & Billing — verify Multi-Group ($49) subscription is active before downgrade', async () => {
            await profilePlanBillingPage.goto();
            await profilePlanBillingPage.verifyPageLoaded();
            await profilePlanBillingPage.verifySubscriptionVisible(UI_CONSTANTS.GROUPS.HOSTING.MULTI_GROUP_PLAN_PRICE);
            Logger.success('MGD-01 PASSED: $49 Multi-Group Plan confirmed on Plan & Billing');
        });

        await test.step('MGD-02: Click "Change Plan" → verify redirect to Hosting Plan with Multi-Group as current plan', async () => {
            await profilePlanBillingPage.clickChangePlan();
            await hostingPlanPage.verifyPageLoaded();
            await hostingPlanPage.verifyCurrentPlanDisabled();
            Logger.success('MGD-02 PASSED: Hosting Plan loaded — Multi-Group is the current plan');
        });

        await test.step('MGD-03: Click "Downgrade" on the Active Group card → verify group-selection page loads', async () => {
            await hostingPlanPage.verifyDowngradeToActiveCTAVisible();
            await hostingPlanPage.clickDowngradeToActivePlan();
            await selectionPage.verifyPageLoaded();
            Logger.success('MGD-03 PASSED: Group-selection page loaded ("Downgrade to 1 Active Group Plan")');
        });

        await test.step('MGD-04: Selection page — verify left-panel downgrade warnings are visible', async () => {
            await selectionPage.verifyWarningBulletsVisible();
            Logger.success('MGD-04 PASSED: Downgrade consequence warnings confirmed visible');
        });

        // ── Scenario 1 ──────────────────────────────────────────────────────────
        await test.step('MGD-05: Verify action is disabled before any group is selected', async () => {
            await selectionPage.verifyActionDisabled();
            Logger.success('MGD-05 PASSED: "Delete & Downgrade" disabled with 0 groups selected');
        });

        let requiredCount = 0;
        await test.step('MGD-06: Select FEWER than required → verify action remains disabled', async () => {
            requiredCount = await selectionPage.getRequiredCount();
            expect(requiredCount, 'Required group count should be at least 1').toBeGreaterThan(0);
            if (requiredCount > 1) {
                await selectionPage.selectGroups(requiredCount - 1);
                await selectionPage.verifyActionDisabled();
                Logger.success(`MGD-06 PASSED: action still disabled with ${requiredCount - 1}/${requiredCount} selected`);
            } else {
                Logger.info('MGD-06 SKIPPED: required count is 1 — no "fewer than required" state to assert');
            }
        });

        // ── Scenario 2 ──────────────────────────────────────────────────────────
        await test.step('MGD-07: Select the REQUIRED number of groups → verify action becomes enabled', async () => {
            // Re-select from scratch so the captured names match the final selection exactly.
            selectedGroups = await selectionPage.selectGroups(requiredCount);
            await selectionPage.verifyActionEnabled();
            Logger.success(`MGD-07 PASSED: action enabled with ${requiredCount} groups selected: ${selectedGroups.join(', ')}`);
        });

        // ── Edge case: deselecting drops below the required count → action re-disables ──
        await test.step('MGD-07b: Toggle one selection off then on → verify action re-disables then re-enables', async () => {
            const last = requiredCount - 1;
            await selectionPage.setGroupChecked(last, false);
            await selectionPage.verifyActionDisabled();
            await selectionPage.setGroupChecked(last, true);
            await selectionPage.verifyActionEnabled();
            Logger.success('MGD-07b PASSED: action re-disabled on deselect and re-enabled on reselect');
        });

        // ── Scenario 3 ──────────────────────────────────────────────────────────
        await test.step('MGD-08: Click "Delete & Downgrade N Groups" → verify confirmation modal appears', async () => {
            await selectionPage.clickDeleteAndDowngrade();
            await confirmationModal.verifyVisible();
            Logger.success('MGD-08 PASSED: confirmation modal displayed with title, policy text, and confirm button');
        });

        // ── Scenario 4 ──────────────────────────────────────────────────────────
        await test.step('MGD-09: Verify the modal lists exactly the selected groups', async () => {
            await confirmationModal.verifySelectedGroupsListed(selectedGroups);
            Logger.success(`MGD-09 PASSED: modal lists the selected groups: ${selectedGroups.join(', ')}`);
        });

        // ── Cancel path: backing out of the confirmation modal must NOT downgrade ──
        await test.step('MGD-09b: Cancel the confirmation modal → verify it closes and selection is preserved, then re-open', async () => {
            await confirmationModal.clickCancel();
            await selectionPage.verifyActionEnabled();
            await selectionPage.clickDeleteAndDowngrade();
            await confirmationModal.verifyVisible();
            Logger.success('MGD-09b PASSED: Cancel dismissed the modal without downgrading; re-opened to proceed');
        });

        // ── Scenario 5 ──────────────────────────────────────────────────────────
        await test.step('MGD-10: Click "Delete & Downgrade" → verify downgrade completes (modal closes)', async () => {
            await confirmationModal.clickDeleteAndDowngrade();
            await confirmationModal.verifySuccessToastIfPresent();
            Logger.success('MGD-10 PASSED: downgrade confirmed — modal dismissed');
        });

        await test.step('MGD-11: Plan & Billing — verify plan changed to Active ($19) and Multi-Group ($49) is gone', async () => {
            await profilePlanBillingPage.waitForSubscriptionAfterPayment(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
            await profilePlanBillingPage.verifySubscriptionNotVisible(UI_CONSTANTS.GROUPS.HOSTING.MULTI_GROUP_PLAN_PRICE);
            Logger.success('MGD-11 PASSED: plan downgraded — $19 Active active, $49 Multi-Group absent');
        });

        await test.step('MGD-12: My Groups — verify the selected groups were removed', async () => {
            await myGroupsPage.verifyGroupsAbsent(selectedGroups);
            Logger.success('MGD-12 PASSED: selected groups removed from My Groups');
        });
    });
});
