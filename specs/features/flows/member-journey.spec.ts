import { test, expect } from '../../../lib/fixtures/index';
import { DataGenerator } from '../../../lib/utils/DataGenerator';
import { MemberHelper } from '../../../lib/helpers/MemberHelper';
import { AssertionHelper } from '../../../lib/helpers/AssertionHelper';
import { OnboardingPage } from '../../../lib/pages/auth/OnboardingPage';
import { WelcomePage } from '../../../lib/pages/auth/WelcomePage';
import { Logger } from '../../../lib/utils/Logger';
import { ROUTE_PATHS } from '../../../config/urls';
import { ENV } from '../../../config/env';

/**
 * Member Journey Refinement
 * ------------------------
 * This spec handles the complete end-to-end lifecycle for the Support Member persona.
 * 
 * DESIGN PRINCIPLES:
 * 1. Journey Architecture: Single test() block per journey using granular test.step().
 * 2. Robustness: Uses centralized MemberHelper for logic reuse.
 * 3. Visibility: High-quality traces and videos generated for the entire flow.
 */
test.describe('Member E2E Journeys', { tag: ['@smoke', '@member', '@onboarding'] }, () => {

    test('Member Journey: Registration -> Onboarding (CONTINUE) -> Dashboard', async ({ page, context }) => {
        const email = DataGenerator.email();

        await test.step('MEMBER-01: Registration - Fresh account creation', async () => {
            await MemberHelper.submitRegistrationForm(page, email);
        });

        await test.step('MEMBER-02: Registration - OTP Email Verification', async () => {
            await MemberHelper.verifyEmailWithOTP(page, context, email);
        });

        await test.step('MEMBER-03: Welcome - Role Selection (Member)', async () => {
            await MemberHelper.selectRoleAndContinue(page);
        });

        await test.step('MEMBER-04: Onboarding - Complete multi-step CONTINUE path', async () => {
            await MemberHelper.completeOnboardingViaContinue(page);
        });

        await test.step('MEMBER-05: Dashboard - Verify successful landing', async () => {
            await AssertionHelper.verifyDashboardLoaded(page);
            await MemberHelper.verifyDashboard(page);
            Logger.success('Member CONTINUE journey completed successfully');
        });
    });

    test('Member Journey: Registration -> Onboarding (SKIP) -> Dashboard', async ({ page, context }) => {
        const email = DataGenerator.email();

        await test.step('MEMBER-01: Registration - Fresh account creation', async () => {
            await MemberHelper.submitRegistrationForm(page, email);
        });

        await test.step('MEMBER-02: Registration - OTP Email Verification', async () => {
            await MemberHelper.verifyEmailWithOTP(page, context, email);
        });

        await test.step('MEMBER-03: Welcome - Role Selection (Member)', async () => {
            await MemberHelper.selectRoleAndContinue(page);
        });

        await test.step('MEMBER-04: Onboarding - Complete via SKIP path', async () => {
            await MemberHelper.completeOnboardingViaSkip(page);
        });

        await test.step('MEMBER-05: Dashboard - Verify successful landing', async () => {
            await AssertionHelper.verifyDashboardLoaded(page);
            await MemberHelper.verifyDashboard(page);

            // Extra: verify stability after reload
            await page.reload();
            await AssertionHelper.verifyDashboardLoaded(page);
            Logger.success('Member SKIP journey completed successfully');
        });
    });

    test('Security Check: Unauthenticated Member Access Redirect', async ({ page }) => {
        Logger.step('Attempting to access member protected routes without session');
        
        const PROTECTED_ROUTES = [ROUTE_PATHS.DASHBOARD, ROUTE_PATHS.PROFILE];
        
        for (const path of PROTECTED_ROUTES) {
            Logger.info(`Checking path: ${path}`);
            await page.goto(`${ENV.BASE_URL}${path}`);
            
            // Verify redirection to login
            await expect(page).toHaveURL(/.*\/login/);
            Logger.success(`Successfully redirected from ${path} to login`);
        }
    });

    test('Onboarding Integrity: Refresh Resets to Welcome (Role Re-selection)', async ({ page, context }) => {
        const email = DataGenerator.generateEmail();

        await test.step('Step 1: Register and reach Onboarding screen', async () => {
            await MemberHelper.registerNewMember(page, context, email);
            await MemberHelper.selectRoleAndContinue(page);
        });

        await test.step('Step 2: Verify refresh redirects to Welcome for role re-selection', async () => {
            Logger.step('Verifying onboarding intro is visible before reload');
            const onboardingPage = new OnboardingPage(page);
            await onboardingPage.verifyMemberIntroVisible();

            await page.waitForLoadState('networkidle', { timeout: 10_000 });
            await page.reload();

            Logger.step('Verifying app resets to Welcome screen after reload');
            await new WelcomePage(page).verifyPageLoaded();
            Logger.success('Refresh correctly resets to Welcome for role re-selection');
        });
    });
});
