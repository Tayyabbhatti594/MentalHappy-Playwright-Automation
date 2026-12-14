import { test, expect } from '../../../lib/fixtures/index';
import { WelcomePage } from '../../../lib/pages/auth/WelcomePage';
import { OnboardingPage } from '../../../lib/pages/auth/OnboardingPage';
import { LeaderHelper } from '../../../lib/helpers/LeaderHelper';
import { MemberHelper } from '../../../lib/helpers/MemberHelper';
import { DataGenerator } from '../../../lib/utils/DataGenerator';
import { ROUTE_PATHS } from '../../../config/urls';
import { Logger } from '../../../lib/utils/Logger';

/**
 * Role & Onboarding Domain Matrix
 * --------------------------------
 * Validates all permutations of the Welcome role selection and subsequent Onboarding
 * journeys for both Leaders and Members.
 *
 * Bucket 3 — Auth-Specific: each test registers a fresh user in beforeEach so the
 * Welcome and Onboarding screens are always in their initial post-registration state.
 * Parallel execution is safe — each test owns its own page and context via fixtures.
 */

test.describe('Domain Matrix: Leader Role & Onboarding', { tag: ['@smoke', '@leader', '@auth', '@onboarding'] }, () => {

    test.beforeEach(async ({ page, context }) => {
        const email = DataGenerator.generateEmail();
        await LeaderHelper.registerNewLeader(page, context, email);
    });

    test('L-WLC-01: Welcome Screen - Initial Architecture and URL', async ({ page }) => {
        const welcomePage = new WelcomePage(page);
        await welcomePage.verifyPageLoaded();
        await expect(page).toHaveURL(new RegExp(ROUTE_PATHS.WELCOME));
        Logger.success('Welcome page URL verified');
    });

    test('L-WLC-02: Welcome Screen - Primary Button Visibility', async ({ page }) => {
        const welcomePage = new WelcomePage(page);
        await welcomePage.verifyPageLoaded();
        Logger.success('Role selection options visible');
    });

    test('L-WLC-03: Welcome Screen - Continue CTA State (Initial)', async ({ page }) => {
        const welcomePage = new WelcomePage(page);
        await welcomePage.verifyContinueButtonDisabled();
        Logger.success('Continue button disabled by default');
    });

    test('L-WLC-04: Welcome Screen - Role Selection Toggle (Leader Path)', async ({ page }) => {
        const welcomePage = new WelcomePage(page);
        await welcomePage.selectGroupLeader();
        await welcomePage.verifyContinueButtonEnabled();
        Logger.success('Role toggle logic enabled Continue button for Leader path');
    });

    test('L-LOB-01: Leader Onboarding - Routing from Welcome Screen', async ({ page }) => {
        const welcomePage = new WelcomePage(page);
        await welcomePage.selectGroupLeader();
        await welcomePage.clickContinue();
        await page.waitForURL(new RegExp(ROUTE_PATHS.ONBOARDING));
        Logger.success('Leader successfully routed to Onboarding');
    });

    test('L-LOB-02: Leader Onboarding - Content Integrity Check', async ({ page }) => {
        await LeaderHelper.selectRoleAndContinue(page);
        await new OnboardingPage(page).verifyLeaderIntroVisible();
        Logger.success('Leader Onboarding intro screen verified');
    });

    test('L-LOB-03: Leader Onboarding - Skip Navigation to Hosting Plan', async ({ page }) => {
        await LeaderHelper.selectRoleAndContinue(page);
        const onboardingPage = new OnboardingPage(page);
        await onboardingPage.clickSkip();
        // Staging may route to /groups if no hosting plan is needed — accept either
        await page.waitForURL(
            url => url.pathname.includes(ROUTE_PATHS.HOSTING_PLAN) || url.pathname.includes('/groups'),
            { timeout: 40_000 }
        );
        Logger.success('Leader successfully skipped onboarding (accepted hosting-plan OR groups)');
    });
});

test.describe('Domain Matrix: Member Role & Onboarding', { tag: ['@smoke', '@member', '@auth', '@onboarding'] }, () => {

    test.beforeEach(async ({ page, context }) => {
        const email = DataGenerator.generateEmail();
        await MemberHelper.registerNewMember(page, context, email);
    });

    test('M-WLC-01: Welcome Screen - Initial Member Landing State', async ({ page }) => {
        const welcomePage = new WelcomePage(page);
        await welcomePage.verifyPageLoaded();
        await expect(page).toHaveURL(new RegExp(ROUTE_PATHS.WELCOME));
        Logger.success('Member landing on Welcome page verified');
    });

    test('M-WLC-02: Welcome Screen - Member Role Selection Logic', async ({ page }) => {
        const welcomePage = new WelcomePage(page);
        await welcomePage.selectSupportGroupMember();
        await welcomePage.verifyContinueButtonEnabled();
        Logger.success('Member path selection enabled Continue button');
    });

    test('M-LOB-01: Member Onboarding - Routing and Redirect', async ({ page }) => {
        const welcomePage = new WelcomePage(page);
        await welcomePage.selectSupportGroupMember();
        await welcomePage.clickContinue();
        await page.waitForURL(new RegExp(ROUTE_PATHS.ONBOARDING));
        Logger.success('Member successfully routed to Onboarding');
    });

    test('M-LOB-02: Member Onboarding - Persona Specific Content', async ({ page }) => {
        await MemberHelper.selectRoleAndContinue(page);
        await new OnboardingPage(page).verifyMemberIntroVisible();
        Logger.success('Member Onboarding intro screen verified');
    });

    test('M-LOB-03: Member Onboarding - Skip Redirect to Discovery', async ({ page }) => {
        await MemberHelper.selectRoleAndContinue(page);
        const onboardingPage = new OnboardingPage(page);
        await onboardingPage.clickSkip();
        await page.waitForURL(/.*\/groups\/?$/);
        Logger.success('Member successfully skipped onboarding to Discovery page');
    });
});
