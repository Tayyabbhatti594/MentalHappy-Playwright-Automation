import { test } from '../../../lib/fixtures/index';
import { Page, BrowserContext } from '@playwright/test';
import { HostingPlanPage } from '../../../lib/pages/hosting/HostingPlanPage';
import { LeaderHelper } from '../../../lib/helpers/LeaderHelper';
import { DataGenerator } from '../../../lib/utils/DataGenerator';
import { applyEnterpriseContextSettings } from '../../../lib/fixtures/base.fixture';
import { Logger } from '../../../lib/utils/Logger';

test.describe.serial('Hosting Plan Selection', { tag: ['@smoke', '@leader', '@payment'] }, () => {
    let sharedPage: Page;
    let sharedContext: BrowserContext;
    let suiteFailed = false;

    test.beforeAll(async ({ browser }, testInfo) => {
        // Staging can be slow on hosting plan page
        test.setTimeout(120_000);

        sharedContext = await browser.newContext({
            recordVideo: { dir: testInfo.outputPath('videos') }
        });
        await applyEnterpriseContextSettings(sharedContext, testInfo);

        sharedPage = await sharedContext.newPage();

        const email = DataGenerator.generateEmail();
        await LeaderHelper.registerNewLeader(sharedPage, sharedContext, email);
        await LeaderHelper.selectRoleAndContinue(sharedPage);
        await LeaderHelper.completeOnboardingViaSkip(sharedPage);

        const hostingPage = new HostingPlanPage(sharedPage);
        await hostingPage.goto();
        await hostingPage.verifyPageLoaded();
    });

    test.afterEach(async ({}, testInfo) => {
        if (testInfo.status !== testInfo.expectedStatus) suiteFailed = true;
    });

    test.afterAll(async ({}, testInfo) => {
        const video = sharedPage?.video();
        // Suppress ENOENT thrown by Playwright when a test timeout tears down
        // trace/network artifact files before afterAll can finalize them.
        await sharedContext?.close().catch(() => {});
        if (suiteFailed && video) {
            const videoPath = await video.path().catch(() => null);
            if (videoPath) await testInfo.attach('video', { path: videoPath, contentType: 'video/webm' });
        }
    });

    test('Hosting plan page loads for authenticated leader', async () => {
        const hostingPage = new HostingPlanPage(sharedPage);
        // Re-navigate to ensure the page hasn't drifted away since beforeAll
        // (staging can redirect new leaders after onboarding completes).
        await hostingPage.goto();
        await hostingPage.verifyPageLoaded();
    });

    test('Free plan (Group Listing) card is visible', async () => {
        const hostingPage = new HostingPlanPage(sharedPage);
        await hostingPage.verifyFreePlanVisible();
    });

    test('Active Group ($19/month) card is visible', async () => {
        const hostingPage = new HostingPlanPage(sharedPage);
        await hostingPage.verifyActivePlanCardVisible();
    });

    test('Multi-Group/Org ($49/month) card is visible', async () => {
        const hostingPage = new HostingPlanPage(sharedPage);
        await hostingPage.verifyMultiGroupPlanCardVisible();
    });

    test('"Get Group Listing" CTA on Free plan is clickable', async () => {
        Logger.step('Verifying Free Plan CTA is enabled');
        const hostingPage = new HostingPlanPage(sharedPage);
        await hostingPage.verifyFreePlanEnabled();
    });

    test('Clicking "Get Group Listing" shows Free group popup', async () => {
        const hostingPage = new HostingPlanPage(sharedPage);
        await hostingPage.selectFreePlan();
        await hostingPage.verifyFreePlanModalVisible();
    });
});
