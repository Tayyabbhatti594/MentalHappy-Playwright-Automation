import { test, expect } from '../../../lib/fixtures/index';
import { applyEnterpriseContextSettings } from '../../../lib/fixtures/base.fixture';
import { ProfilePlanBillingPage } from '../../../lib/pages/profile/ProfilePlanBillingPage';
import { GroupMoveToListingModal } from '../../../lib/pages/group/GroupMoveToListingModal';
import { GroupCancelDeleteModal } from '../../../lib/pages/group/GroupCancelDeleteModal';
import { CancelSubscriptionModal } from '../../../lib/pages/profile/CancelSubscriptionModal';
import { MyGroupsPage } from '../../../lib/pages/dashboard/MyGroupsPage';
import { GroupDetailsPage } from '../../../lib/pages/group/GroupDetailsPage';
import { UI_CONSTANTS } from '../../../lib/data/constants/ui-constants';
import { Logger } from '../../../lib/utils/Logger';
import { BrowserContext, Page } from '@playwright/test';
import path from 'path';

/**
 * Multi-Group — Per-Group Transition (Downgrade · Reactivate)
 * -----------------------------------------------------------
 * Bucket 2: State-consuming serial flow on a DEDICATED, provisioned-fresh Multi-Group
 * account (NOT leader_multi_group_hosting_plan — that one is shared by group-plan-limits).
 * Auth state: leader_multi_group_transition.json (Multi-Group $49 + multiple Active groups),
 * provisioned each run by leader-multi-group-transition.setup.ts — same pattern as the
 * Active Plan transition (leader-active-plan-transition.setup.ts). No .env credentials.
 *
 * Test 1 — Downgrade:   one group  Active → Listing (per-group "Group options" menu).
 *                       Downgrading a group REMOVES it from the Plan & Billing active
 *                       subscription list — it becomes a Listing group surfaced in My Groups.
 * Test 2 — Reactivate:  same group Listing → Active. The downgraded group renders in My Groups
 *                       with no status badge; reactivation is done by OPENING the group and
 *                       clicking "Upgrade to Active Group" on its leader-space page. On a
 *                       Multi-Group ($49) plan this is in-place and FREE (no Stripe) — the plan
 *                       already covers the slot. Tests 1–2 are self-restoring (net-zero).
 * Test 3 — Cancel & Delete: same group → permanently deleted via the per-group menu (mirrors the
 *                       Active group-transition CD flow; reuses the shared GroupCancelDeleteModal).
 * Test 4 — Cancel Subscription (PLAN-level, Multi-Group only): "Subscription options" → "Cancel
 *                       Subscription" cancels the whole $49 plan and moves ALL remaining active
 *                       groups to Listing. Terminal step for this throwaway account.
 *
 * Tests 3–4 are destructive — the account is provisioned with 3 groups (provisioned fresh each run).
 *
 * Reuses existing helpers: GroupMoveToListingModal + GroupCancelDeleteModal + CancelSubscriptionModal
 * + the group-scoped ProfilePlanBillingPage menu helpers; MyGroupsPage + GroupDetailsPage for
 * reactivation. The Multi-Group page renders one "Group options" 3-dot per ACTIVE group, so
 * single-group methods can't target a specific one.
 */
test.describe.configure({ retries: 0 });

test.describe.serial('Multi-Group — Transitions (Downgrade · Reactivate · Cancel & Delete · Cancel Subscription)', {
    tag: ['@regression', '@leader', '@group'],
}, () => {

    let sharedContext: BrowserContext;
    let sharedPage: Page;
    let suiteFailed = false;
    let targetGroup = '';

    test.beforeAll(async ({ browser, baseURL }, testInfo) => {
        sharedContext = await browser.newContext({
            storageState: path.resolve(process.cwd(), 'storage/auth/leader_multi_group_transition.json'),
            baseURL: baseURL,
            recordVideo: { dir: testInfo.outputPath('videos') },
        });
        await applyEnterpriseContextSettings(sharedContext, testInfo);
        sharedPage = await sharedContext.newPage();

        // Pick the target group up front so both tests act on the SAME group.
        const billing = new ProfilePlanBillingPage(sharedPage);
        await billing.goto();
        await billing.verifyPageLoaded();
        const names = await billing.getGroupNames();
        targetGroup = names[0] ?? '';
        Logger.info(`[LIFECYCLE] Multi-Group transition target group: "${targetGroup}" (of ${names.length})`);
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
            testInfo.attachments.push({ name: 'multi-group-transition-video', path: videoPath, contentType: 'video/webm' });
        }
    });

    // ── TEST 1 — DOWNGRADE A GROUP TO LISTING ────────────────────────────────
    test('Downgrade: one group Active → Listing — verifies group-scoped menu, modal, and success toast', async () => {
        const page = sharedPage;
        const billing = new ProfilePlanBillingPage(page);
        const moveToListingModal = new GroupMoveToListingModal(page);

        await test.step('DL-01: Plan & Billing — load and confirm a target group is present', async () => {
            await billing.goto();
            await billing.verifyPageLoaded();
            expect(targetGroup, 'A target group should be resolvable from the Multi-Group account').not.toBe('');
            Logger.success(`DL-01 PASSED: target group "${targetGroup}" present`);
        });

        await test.step('DL-02: Group options menu — verify Active-state options for the target group', async () => {
            await billing.verifyGroupActiveMenuOptions(targetGroup);
            Logger.success('DL-02 PASSED: Active-state group menu confirmed (Downgrade to Listing + Cancel & Delete Group)');
        });

        await test.step('DL-03: Click "Downgrade to Listing" → verify modal appears and names the target group', async () => {
            await billing.clickDowngradeToListingForGroup(targetGroup);
            await moveToListingModal.verifyVisible();
            await moveToListingModal.verifyNamesGroup(targetGroup);
            Logger.success(`DL-03 PASSED: "Move Group to Listing Mode?" modal opened for "${targetGroup}"`);
        });

        await test.step('DL-04: Modal — verify warning bullets (sessions cancel + payments stop)', async () => {
            await moveToListingModal.verifyWarningBulletsVisible();
            Logger.success('DL-04 PASSED: Modal warning bullets verified');
        });

        await test.step('DL-05: Confirm "Downgrade to Listing" → verify success toast', async () => {
            await moveToListingModal.clickDowngradeToListing();
            await moveToListingModal.verifySuccessToast();
            Logger.success('DL-05 PASSED: Group downgraded — success toast confirmed');
        });

        await test.step('DL-06: Plan & Billing — verify the downgraded group left the active subscription list', async () => {
            await billing.goto();
            await billing.verifyPageLoaded();
            // A group downgraded to Listing is removed from the Multi-Group subscription's
            // active-group list (it now lives in My Groups as a Listing group).
            const remaining = await billing.getGroupNames();
            expect(
                remaining,
                `Downgraded group "${targetGroup}" should no longer appear among the active groups`
            ).not.toContain(targetGroup);
            Logger.success(`DL-06 PASSED: "${targetGroup}" removed from the active subscription list (now Listing)`);
        });
    });

    // ── TEST 2 — REACTIVATE THE GROUP TO ACTIVE ──────────────────────────────
    test('Reactivate: same group Listing → Active — via My Groups → group leader-space → Upgrade to Active Group', async () => {
        const page = sharedPage;
        const myGroups = new MyGroupsPage(page);
        const groupDetails = new GroupDetailsPage(page);
        const billing = new ProfilePlanBillingPage(page);

        await test.step('RA-01: My Groups — open the downgraded Listing group', async () => {
            await myGroups.openMyGroups(true);
            await myGroups.clickGroupName(targetGroup);
            Logger.success(`RA-01 PASSED: opened leader-space for "${targetGroup}"`);
        });

        await test.step('RA-02: Click "Upgrade to Active Group" → group reactivates in-place (no Stripe on Multi-Group plan)', async () => {
            await groupDetails.reactivateListingGroup();
            Logger.success(`RA-02 PASSED: "${targetGroup}" reactivated to Active`);
        });

        await test.step('RA-03: Plan & Billing — verify the group is Active again (back in the subscription list with its menu)', async () => {
            await billing.goto();
            await billing.verifyPageLoaded();
            await billing.verifyGroupActiveMenuOptions(targetGroup);
            Logger.success(`RA-03 PASSED: "${targetGroup}" Active again — group menu restored`);
        });
    });

    // ── TEST 3 — CANCEL & DELETE THE GROUP ───────────────────────────────────
    test('Cancel & Delete: same group → permanently deleted — verifies per-group menu, reason flow, and removal', async () => {
        const page = sharedPage;
        const billing = new ProfilePlanBillingPage(page);
        const cancelDeleteModal = new GroupCancelDeleteModal(page);

        await test.step('CD-01: Plan & Billing — confirm the target group is Active and ready to delete', async () => {
            await billing.goto();
            await billing.verifyPageLoaded();
            await billing.verifyGroupActiveMenuOptions(targetGroup);
            Logger.success(`CD-01 PASSED: "${targetGroup}" Active — ready to delete`);
        });

        await test.step('CD-02: Click "Cancel & Delete Group" from the group menu → verify outer 2-button modal', async () => {
            await billing.clickCancelAndDeleteForGroup(targetGroup);
            await cancelDeleteModal.verifyOuterModalVisible();
            Logger.success('CD-02 PASSED: outer modal opened ([Downgrade to Listing] + [Delete Group])');
        });

        await test.step('CD-03: Click "Delete Group" → verify Reason-selection modal appears', async () => {
            await cancelDeleteModal.clickOuterDeleteGroup();
            await cancelDeleteModal.verifyReasonModalVisible();
            Logger.success('CD-03 PASSED: "Why Are You Leaving?" reason modal opened');
        });

        await test.step('CD-04: "Continue to Delete" disabled until a reason is selected, then enabled', async () => {
            await cancelDeleteModal.verifyContinueToDeleteDisabled();
            await cancelDeleteModal.selectFirstReason();
            await cancelDeleteModal.verifyContinueToDeleteEnabled();
            Logger.success('CD-04 PASSED: reason-gating verified (disabled → enabled)');
        });

        await test.step('CD-05: Confirm "Continue to Delete" → verify success toast', async () => {
            await cancelDeleteModal.clickContinueToDelete();
            await cancelDeleteModal.verifyDeleteSuccessToast();
            Logger.success('CD-05 PASSED: "Subscription canceled and Group Deleted" toast confirmed');
        });

        await test.step('CD-06: Plan & Billing — verify the deleted group is gone from the active list', async () => {
            await billing.goto();
            await billing.verifyPageLoaded();
            const remaining = await billing.getGroupNames();
            expect(
                remaining,
                `Deleted group "${targetGroup}" should no longer appear among the active groups`
            ).not.toContain(targetGroup);
            Logger.success(`CD-06 PASSED: "${targetGroup}" deleted — removed from the active list`);
        });
    });

    // ── TEST 4 — CANCEL THE WHOLE SUBSCRIPTION (PLAN-LEVEL) ───────────────────
    test('Cancel Subscription: cancel the whole Multi-Group plan — all remaining groups → Listing', async () => {
        const page = sharedPage;
        const billing = new ProfilePlanBillingPage(page);
        const cancelModal = new CancelSubscriptionModal(page);

        await test.step('PC-01: Plan & Billing — confirm the $49 Multi-Group subscription is active', async () => {
            await billing.goto();
            await billing.verifyPageLoaded();
            await billing.verifySubscriptionVisible(UI_CONSTANTS.GROUPS.HOSTING.MULTI_GROUP_PLAN_PRICE);
            Logger.success('PC-01 PASSED: $49 Multi-Group subscription confirmed active');
        });

        await test.step('PC-02: "Subscription options" → "Cancel Subscription" → verify confirmation modal + warnings', async () => {
            await billing.clickCancelSubscriptionFromPlanMenu();
            await cancelModal.verifyVisible();
            await cancelModal.verifyWarningsVisible();
            Logger.success('PC-02 PASSED: "Cancel Subscription?" modal + warnings verified');
        });

        await test.step('PC-03: Confirm "Cancel Subscription" → modal closes', async () => {
            await cancelModal.clickCancelSubscription();
            Logger.success('PC-03 PASSED: subscription cancellation confirmed');
        });

        await test.step('PC-04: Plan & Billing — verify the plan is now "Listing Group" (subscription canceled)', async () => {
            await billing.goto();
            await billing.verifyPageLoaded();
            // Cancellation relabels the plan to "Listing Group" and moves its groups to Listing
            // status (they remain listed — unlike a per-group downgrade, which removes the group).
            await billing.verifyPlanIsListing();
            Logger.success('PC-04 PASSED: subscription canceled — plan downgraded to Listing Group');
        });
    });
});
