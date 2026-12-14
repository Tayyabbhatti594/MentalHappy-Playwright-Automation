import { test, BrowserContext, Page } from '@playwright/test';
import { MemberHelper } from '../../../lib/helpers/MemberHelper';
import { DashboardPage } from '../../../lib/pages/dashboard/DashboardPage';
import { StripePage } from '../../../lib/pages/payment/StripePage';
import { GroupDetailsPage } from '../../../lib/pages/group/GroupDetailsPage';
import { APP_CONSTANTS } from '../../../lib/data/constants/app-constants';
import { DataGenerator } from '../../../lib/utils/DataGenerator';
import { Logger } from '../../../lib/utils/Logger';
import { applyEnterpriseContextSettings } from '../../../lib/fixtures/base.fixture';
import path from 'path';

/**
 * Member Group Join Flow
 * ----------------------
 * Bucket 2 — State-Consuming E2E Flow. Registration/role/onboarding run as
 * silent beforeAll setup; coverage for those flows is owned by registration.spec.ts
 * and member-journey.spec.ts. Tests here assert the group join business path only.
 */
test.describe.serial('Member Group Join Flow', { tag: ['@smoke', '@member', '@group'] }, () => {

    let email: string;
    let context: BrowserContext;
    let page: Page;
    let dashboardPage: DashboardPage;
    let suiteFailed = false;

    test.beforeAll(async ({ browser }, testInfo) => {
        email = DataGenerator.generateEmail();
        context = await browser.newContext({
            recordVideo: { dir: testInfo.outputPath('videos') }
        });
        await applyEnterpriseContextSettings(context, testInfo);
        page = await context.newPage();
        dashboardPage = new DashboardPage(page);

        // Silent setup — registration/onboarding coverage owned by registration.spec.ts and member-journey.spec.ts
        Logger.info(`[SETUP] Registering fresh member: ${email}`);
        await MemberHelper.registerNewMember(page, context, email);
        await MemberHelper.selectRoleAndContinue(page);
        await MemberHelper.completeOnboardingViaSkip(page);
        Logger.success('[SETUP] Fresh member ready — entering group join flow');
    });

    test.afterEach(async ({}, testInfo) => {
        if (testInfo.status !== testInfo.expectedStatus) suiteFailed = true;
    });

    test.afterAll(async ({}, testInfo) => {
        const video = page.video();

        // Capture subscribed member session for chat and post-join specs.
        // Only save if the full suite passed — a partial run would produce an incomplete session.
        if (!suiteFailed) {
            const statePath = path.resolve(process.cwd(), 'storage/auth/member_subscribed.json');
            await context.storageState({ path: statePath });
            Logger.success('[SETUP] member_subscribed.json captured from group-join-flow');
        }

        await context.close();
        if (suiteFailed && video) {
            const videoPath = await video.path();
            await testInfo.attach('video', { path: videoPath, contentType: 'video/webm' });
        }
    });

    // ─────────────────────────────────────────────────────────────────────────
    // EXPLORE PAGE & LISTING
    // ─────────────────────────────────────────────────────────────────────────

    test('TC-01: Dashboard Load & Explore Navigation', async () => {
        await dashboardPage.verifyDashboardLoaded();
        await dashboardPage.clickFindSupportGroup();
        Logger.success('Landed on Explore Groups page');
    });

    test('TC-02: Group Discovery - Search Functionality', async () => {
        Logger.step(`Searching for: ${APP_CONSTANTS.GROUP_NAME}`);
        await dashboardPage.searchGroup(APP_CONSTANTS.GROUP_NAME);
        await dashboardPage.verifyGroupFound(APP_CONSTANTS.GROUP_NAME);
    });

    test('TC-03: Group Card - Component Visibility (Listing)', async () => {
        await dashboardPage.verifyGroupCardContent(APP_CONSTANTS.GROUP_NAME);
    });

    // ─────────────────────────────────────────────────────────────────────────
    // SIDE PANEL (DETAIL DRAWER)
    // ─────────────────────────────────────────────────────────────────────────

    test('TC-04: Side Panel - Trigger & Visibility', async () => {
        await dashboardPage.clickGroupCard(APP_CONSTANTS.GROUP_NAME);
        await dashboardPage.verifyGroupSidePanelVisible(APP_CONSTANTS.GROUP_NAME);
    });

    test('TC-05: Side Panel - Content & Metadata Validation', async () => {
        await dashboardPage.verifyGroupSidePanelContent(APP_CONSTANTS.GROUP_NAME);
    });

    test('TC-06: Side Panel - Join CTA Visibility & State', async () => {
        await dashboardPage.verifyJoinButtonVisible(APP_CONSTANTS.GROUP_NAME);
    });

    // ─────────────────────────────────────────────────────────────────────────
    // CHECKOUT & PAYMENT
    // ─────────────────────────────────────────────────────────────────────────

    test('TC-07: Join Action - Redirection to Payment Page', async () => {
        await dashboardPage.clickJoinAndWaitForPayment(APP_CONSTANTS.GROUP_NAME);
    });

    test('TC-08: Checkout Summary - Verify Plan Information', async () => {
        const stripePage = new StripePage(page);
        await stripePage.verifyCheckoutSummary(APP_CONSTANTS.GROUP_NAME);
    });

    test('TC-09: Stripe Gateway - Verify Secure Element Injection', async () => {
        const stripePage = new StripePage(page);
        await stripePage.verifyStripeIframeVisible();
    });

    test('TC-10: Payment Execution - Submit Stripe Details', async () => {
        // Stripe test-mode processing on staging can be slow — extend timeout beyond
        // the global 90s to cover 60s payment wait + form fill time.
        test.setTimeout(120_000);
        const stripePage = new StripePage(page);
        await stripePage.fillPaymentDetails();
        await stripePage.submitPayment();
    });

    // ─────────────────────────────────────────────────────────────────────────
    // ACCESS & VERIFICATION
    // ─────────────────────────────────────────────────────────────────────────

    test('TC-11: Access Verification - Group Conversations Access', async () => {
        const groupDetailsPage = new GroupDetailsPage(page);
        await groupDetailsPage.waitForGroupPageLoad();
        await groupDetailsPage.dismissSuccessModalIfVisible();
        await groupDetailsPage.verifyConversationsTabVisible();
        Logger.success('TC-11 PASSED: Membership access confirmed');
    });
});
