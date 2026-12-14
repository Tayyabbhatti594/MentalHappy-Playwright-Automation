import { test, expect } from '../../../lib/fixtures/index';
import { DataGenerator } from '../../../lib/utils/DataGenerator';
import { LeaderHelper } from '../../../lib/helpers/LeaderHelper';
import { PaymentHelper } from '../../../lib/helpers/PaymentHelper';
import { GroupHelper } from '../../../lib/helpers/GroupHelper';
import { AssertionHelper } from '../../../lib/helpers/AssertionHelper';
import { GroupDetailsPage } from '../../../lib/pages/group/GroupDetailsPage';
import { RegistrationPage } from '../../../lib/pages/auth/RegistrationPage';
import { VerificationService } from '../../../lib/utils/VerificationService';
import { MESSAGES } from '../../../lib/data/constants/messages';
import { APP_CONSTANTS } from '../../../lib/data/constants/app-constants';
import { Logger } from '../../../lib/utils/Logger';

/**
 * Leader Complete Lifecycle Flow
 * ------------------------------
 * Gold Standard E2E — covers the entire leader journey end-to-end with no shortcuts:
 * Registration -> OTP -> Role Selection -> Onboarding (Continue path) -> Pricing -> Payment -> Group Creation.
 *
 * Key differentiator from leader-active-group-flow: uses the full Continue onboarding path,
 * not Skip, and ends with group creation as proof of access.
 * Standardized to 8 granular steps for maximum visibility and coverage.
 */
test.describe('Leader Complete Lifecycle Flow', { tag: ['@smoke', '@leader', '@group', '@payment'] }, () => {

    test('Leader Complete Lifecycle Flow Journey', async ({ page, context }, testInfo) => {
        // Expand timeout since this single test runs the entire E2E journey
        test.setTimeout(180_000);
        const email = DataGenerator.email();
        const groupName = DataGenerator.generateGroupName();

        // --- PHASE 1: AUTHENTICATION ---
        await test.step('LIFECYCLE-01: Registration - Create fresh account', async () => {
            const registrationPage = new RegistrationPage(page);
            await registrationPage.goto();
            await registrationPage.fillRegistrationForm({
                firstName: DataGenerator.firstName(),
                lastName: DataGenerator.lastName(),
                email: email,
                password: APP_CONSTANTS.TEST_DATA.PASSWORD_TEST.DEFAULT
            });
            await registrationPage.clickCreateAccount();
            await registrationPage.waitForOTPPage();
        });

        await test.step('LIFECYCLE-02: Registration - Verify OTP email', async () => {
            const otp = await VerificationService.getOTP(page, email);

            await page.bringToFront();
            const registrationPage = new RegistrationPage(page);
            await registrationPage.verifyEmailWithOTP(otp);
            await AssertionHelper.verifyToastMessage(page, new RegExp(MESSAGES.AUTH.REGISTRATION.EMAIL_CONFIRMED, 'i'));
        });

        // --- PHASE 2: ONBOARDING ---
        await test.step('LIFECYCLE-03: Welcome - Select leader role', async () => {
            await LeaderHelper.selectRoleAndContinue(page);
        });

        await test.step('LIFECYCLE-04: Onboarding - Complete full CONTINUE path', async () => {
            await LeaderHelper.completeOnboardingViaContinue(page);
        });

        // --- PHASE 3: PRICING & PAYMENT ---
        await test.step('LIFECYCLE-05: Hosting Plan - Select Active plan', async () => {
            await PaymentHelper.selectActivePlanAndProceed(page);
        });

        await test.step('LIFECYCLE-06: Payment - Complete Stripe checkout', async () => {
            await PaymentHelper.fillStripeAndPay(page);
        });

        await test.step('LIFECYCLE-07: Payment Success - Verify redirect to Group Creation', async () => {
            // Post-payment, the app now redirects directly to /groups/create (no popup).
            await PaymentHelper.verifySuccessAndContinue(page);
            // Confirm we landed on the group creation or groups section
            await expect(page).toHaveURL(/.*\/groups(\/create)?$/, { timeout: 15_000 });
            Logger.success('Payment succeeded and redirected to Group Creation flow');
        });

        // --- PHASE 4: FEATURE USAGE ---
        await test.step('LIFECYCLE-08: Group - Create first group and verify success', async () => {
            await GroupHelper.createGroup(page, groupName);
            // Verification: Ensure redirection to the new group's dashboard/listing
            await page.waitForURL(/.*\/groups\/.*/, { timeout: 15_000 });
            await new GroupDetailsPage(page).verifyPageLoaded(groupName);
            Logger.success(`Full Lifecycle Complete: Group "${groupName}" created.`);
        });
    });
});
