import { test, expect } from '../../../lib/fixtures/index';
import { Page, BrowserContext } from '@playwright/test';
import { HostingPlanPage } from '../../../lib/pages/hosting/HostingPlanPage';
import { FreeGroupPopup } from '../../../lib/pages/hosting/FreeGroupPopup';
import { LeaderHelper } from '../../../lib/helpers/LeaderHelper';
import { DataGenerator } from '../../../lib/utils/DataGenerator';
import { applyEnterpriseContextSettings } from '../../../lib/fixtures/base.fixture';
import { Logger } from '../../../lib/utils/Logger';

/**
 * Free Group Confirmation Popup
 * -----------------------------
 * Validates the popup/modal that appears after a Leader selects the Free Group plan.
 * Bucket 2 — State-Consuming E2E: registers a fresh leader once in beforeAll.
 */
test.describe.serial('Free Group Confirmation Popup', { tag: ['@smoke', '@leader', '@group'] }, () => {
    let sharedPage: Page;
    let sharedContext: BrowserContext;
    let suiteFailed = false;

    test.beforeAll(async ({ browser }, testInfo) => {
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
        // selectFreePlan() is intentionally NOT called here — it belongs in the
        // first test so the popup is triggered fresh rather than potentially
        // auto-dismissing between beforeAll and the first test step.
    });

    test.afterEach(async ({}, testInfo) => {
        if (testInfo.status !== testInfo.expectedStatus) suiteFailed = true;
    });

    test.afterAll(async ({}, testInfo) => {
        const video = sharedPage?.video();
        await sharedContext?.close().catch(() => {});
        if (suiteFailed && video) {
            const videoPath = await video.path().catch(() => null);
            if (videoPath) await testInfo.attach('video', { path: videoPath, contentType: 'video/webm' });
        }
    });

    test('Free group popup appears after "Get Group Listing" click', async () => {
        const hostingPage = new HostingPlanPage(sharedPage);
        await hostingPage.selectFreePlan();
        const freePopup = new FreeGroupPopup(sharedPage);
        await freePopup.verifyVisible();
    });

    test('Popup modal container and CTA button are visible', async () => {
        const freePopup = new FreeGroupPopup(sharedPage);
        await freePopup.verifyModalContainerVisible();
    });

    test('Clicking popup CTA proceeds to group dashboard', async () => {
        const freePopup = new FreeGroupPopup(sharedPage);
        await freePopup.clickGoToGroup();
        await expect(sharedPage).toHaveURL(/.*\/groups(\/create)?$/);
        Logger.success('Free Group popup CTA navigated to group dashboard');
    });
});
