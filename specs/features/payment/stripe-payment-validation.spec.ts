import { test } from '../../../lib/fixtures/index';
import { DataGenerator } from '../../../lib/utils/DataGenerator';
import { LeaderHelper } from '../../../lib/helpers/LeaderHelper';
import { PaymentHelper } from '../../../lib/helpers/PaymentHelper';
import { StripePage } from '../../../lib/pages/payment/StripePage';
import { APP_CONSTANTS } from '../../../lib/data/constants/app-constants';
import { Logger } from '../../../lib/utils/Logger';
import { applyEnterpriseContextSettings } from '../../../lib/fixtures/base.fixture';

/**
 * Stripe Payment Validation - Edge Cases
 * -------------------------------------
 * This spec verifies that Stripe handles invalid payment scenarios correctly.
 * 
 * Optimized Flow:
 * 1. Registers a new Leader ONCE (beforeAll).
 * 2. Navigates to the Hosting Plan page.
 * 3. Runs multiple edge cases (Declined, Expired, etc.) sequentially.
 */
test.describe.serial('Stripe Payment Validation', { tag: ['@regression', '@leader', '@payment'] }, () => {
    let context: any;
    let page: any;
    let email: string;
    let suiteFailed = false;

    test.beforeAll(async ({ browser }, testInfo) => {
        const use = testInfo.project.use;
        context = await browser.newContext({
            ...use,
            // Only recordVideo needs explicit mapping — Playwright auto-manages tracing in test hooks
            ...(use.video && use.video !== 'off'
                ? { recordVideo: { dir: testInfo.outputPath('videos') } }
                : {}),
        });

        // Manually apply enterprise stability settings to the shared context
        await applyEnterpriseContextSettings(context, testInfo);
        page = await context.newPage();
        email = DataGenerator.email();

        Logger.step('Prerequisite: Setting up new Leader for payment testing');

        // 1. Register & Verify OTP
        await LeaderHelper.registerNewLeader(page, context, email);

        // 2. Select Leader Role
        await LeaderHelper.selectRoleAndContinue(page);

        // 3. Complete Onboarding (Skip path for speed)
        await LeaderHelper.completeOnboardingViaSkip(page);

        // 4. Land on Hosting Plan Page
        await PaymentHelper.selectActivePlanAndProceed(page);
    });

    test.afterEach(async ({}, testInfo) => {
        if (testInfo.status !== testInfo.expectedStatus) suiteFailed = true;
    });

    test.afterAll(async ({}, testInfo) => {
        const video = page.video();
        await context.close();
        if (suiteFailed && video) {
            const videoPath = await video.path();
            await testInfo.attach('video', { path: videoPath, contentType: 'video/webm' });
        }
    });

    test('Declined Card - Verify error feedback', async () => {
        Logger.step('Testing Declined Card scenario');
        await PaymentHelper.fillStripeAndPay(page, {
            cardNumber: APP_CONSTANTS.TEST_DATA.PAYMENT.CARD_DECLINED
        });
        await new StripePage(page).verifyDeclinedCardError();
    });

    test('Expired Card - Verify expiry validation feedback', async () => {
        Logger.step('Testing Expired Card scenario');
        await PaymentHelper.fillStripeAndPay(page, {
            cardNumber: APP_CONSTANTS.TEST_DATA.PAYMENT.CARD_NUMBER,
            expiry: APP_CONSTANTS.TEST_DATA.PAYMENT.CARD_EXPIRED_EXPIRY
        });
        await new StripePage(page).verifyExpiredCardError();
    });

    test('Invalid CVC - Verify security code validation', async () => {
        Logger.step('Testing Invalid CVC scenario');
        await PaymentHelper.fillStripeAndPay(page, {
            cardNumber: APP_CONSTANTS.TEST_DATA.PAYMENT.CARD_NUMBER,
            cvc: APP_CONSTANTS.TEST_DATA.PAYMENT.CARD_INVALID_CVC_VALUE
        });
        await new StripePage(page).verifyInvalidCvcError();
    });

    test('Successful Transaction - Verify happy path completion', async () => {
        Logger.step('Testing Successful Transaction (Happy Path)');

        await PaymentHelper.fillStripeAndPay(page); // Uses default valid card from constants

        // 6. Verify Success Redirect/Popup
        await PaymentHelper.verifySuccessAndContinue(page);

        Logger.success('Stripe Payment Validation suite completed successfully');
    });
});
