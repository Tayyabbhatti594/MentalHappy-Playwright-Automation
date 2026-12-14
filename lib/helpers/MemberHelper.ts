import { Page, BrowserContext, expect } from '@playwright/test';
import { RegistrationPage } from '../pages/auth/RegistrationPage';
import { WelcomePage } from '../pages/auth/WelcomePage';
import { OnboardingPage } from '../pages/auth/OnboardingPage';
import { VerificationService } from '../utils/VerificationService';
import { AssertionHelper } from './AssertionHelper';
import { MESSAGES } from '../data/constants/messages';
import { Logger } from '../utils/Logger';
import { ROUTE_PATHS } from '../../config/urls';
import { UI_CONSTANTS } from '../data/constants/ui-constants';
import { DashboardPage } from '../pages/dashboard/DashboardPage';
import { GroupDetailsPage } from '../pages/group/GroupDetailsPage';

/**
 * MemberHelper
 * ------------
 * Orchestrates high-level business flows for the Support Member persona.
 * Centralizes duplicate logic from member-full-flow.spec.ts and member-lifecycle.spec.ts.
 */
export class MemberHelper {

    /**
     * Step 1: Submits the registration form and lands on the OTP page.
     */
    static async submitRegistrationForm(page: Page, email: string) {
        Logger.step(`Submitting member registration form for: ${email}`);
        const registrationPage = new RegistrationPage(page);
        await registrationPage.goto(undefined, 40000);
        await registrationPage.fillRegistrationForm({
            firstName: 'Auto',
            lastName: 'Member',
            email: email,
            password: 'Password123!'
        });
        await registrationPage.clickCreateAccount();
        await registrationPage.waitForOTPPage();
        Logger.success('Registration form submitted, OTP page reached');
    }

    /**
     * Step 2: Fetches OTP from Mailinator and verifies it on the OTP page.
     */
    static async verifyEmailWithOTP(page: Page, context: BrowserContext, email: string) {
        Logger.step(`Verifying email for: ${email}`);
        const registrationPage = new RegistrationPage(page);

        // OTP Fetch (Handles Bypass vs Real)
        const otp = await VerificationService.getOTP(page, email);

        // 4. Verification with Parallel Event Handling (Senior Pattern)
        await page.bringToFront();
        await registrationPage.enterOTP(otp);

        Logger.step('Submitting OTP and syncing Parallel UI Events');
        await Promise.all([
            registrationPage.clickVerifyEmail(),
            AssertionHelper.verifyToastMessage(page, new RegExp(MESSAGES.AUTH.REGISTRATION.EMAIL_CONFIRMED, 'i')),
            page.waitForURL(url => url.pathname.includes(ROUTE_PATHS.WELCOME), { timeout: 30000 })
        ]);
        Logger.success('Email verification (OTP) successful');
        return otp;
    }

    /**
     * Performs a full registration flow by combining the granular steps.
     */
    static async registerNewMember(page: Page, context: BrowserContext, email: string) {
        await this.submitRegistrationForm(page, email);
        return await this.verifyEmailWithOTP(page, context, email);
    }

    /**
     * Selects 'Explore support groups' and continues past the Welcome screen.
     */
    static async selectRoleAndContinue(page: Page) {
        Logger.step('Selecting Member role on Welcome page');
        const welcomePage = new WelcomePage(page);
        await welcomePage.verifyPageLoaded();
        await welcomePage.selectSupportGroupMember();
        await welcomePage.clickContinue();
        Logger.success('Role selection completed');
    }

    /**
     * Completes member onboarding using the multi-step Continue path.
     */
    static async completeOnboardingViaContinue(page: Page) {
        Logger.step('Completing Member onboarding via CONTINUE path');
        const onboardingPage = new OnboardingPage(page);
        // Wait for first onboarding screen
        await expect(page.getByText(new RegExp(UI_CONSTANTS.AUTH.ONBOARDING.MEMBER_INTRO, 'i'))).toBeVisible({ timeout: 20000 });
        await onboardingPage.completeMemberOnboardingViaContinue();
        Logger.success('Member onboarding (Continue) completed');
    }

    /**
     * Completes member onboarding using the Skip path.
     */
    static async completeOnboardingViaSkip(page: Page) {
        Logger.step('Completing Member onboarding via SKIP path');
        const onboardingPage = new OnboardingPage(page);
        // Wait for first onboarding screen
        await expect(page.getByText(new RegExp(UI_CONSTANTS.AUTH.ONBOARDING.MEMBER_INTRO, 'i'))).toBeVisible({ timeout: 20000 });
        await onboardingPage.completeMemberOnboardingViaSkip();
        Logger.success('Member onboarding (Skip) completed');
    }

    /**
     * Verifies the member dashboard is loaded with key UI elements visible.
     */
    static async verifyDashboard(page: Page) {
        Logger.step('Verifying Member Dashboard content');
        await AssertionHelper.verifyDashboardLoaded(page);

        // Specific Member Dashboard element: "Explore Groups" link
        const exploreHeading = page.getByRole('heading', { name: /Support Groups/i }).or(page.getByText(UI_CONSTANTS.DASHBOARD.FIND_SUPPORT_GROUP_BUTTON)).first();
        await expect(exploreHeading).toBeVisible({ timeout: 15000 });

        const findButton = page.getByRole('link', { name: UI_CONSTANTS.DASHBOARD.FIND_SUPPORT_GROUP_BUTTON }).first();
        await expect(findButton).toBeVisible();

        Logger.success('Member dashboard verification successful');
    }

    static async searchAndJoinGroup(page: Page, groupName: string) {
        const groupDetails = new GroupDetailsPage(page);
        const dashboardPage = new DashboardPage(page);
        await dashboardPage.searchGroup(groupName);
        Logger.step('Clicking on the group card from search results');
        await dashboardPage.clickGroupCard(groupName);
        Logger.step('Verify by clicking Join Group CTA');
        await groupDetails.clickJoinGroupCTA();
    }

    static async joinSessionAsMember(page: Page, sessionName: string) {
        const groupDetails = new GroupDetailsPage(page);
        await groupDetails.waitForGroupPageLoad();
        await groupDetails.dismissSuccessModalIfVisible();
        Logger.step('Member Flow: Joining session');
        await groupDetails.clickConversationsTab();
        await groupDetails.verifySessionInConversation(sessionName);
        await groupDetails.registerForSession(sessionName);
        await groupDetails.verifySessionRegistrationSucceeded(sessionName);
    }
}
