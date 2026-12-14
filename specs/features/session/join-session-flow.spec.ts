import { test } from '../../../lib/fixtures/index';
import { DataGenerator } from '../../../lib/utils/DataGenerator';
import { Logger } from '../../../lib/utils/Logger';
import { applyEnterpriseContextSettings } from '../../../lib/fixtures/base.fixture';
import { SessionFlow } from '../../../lib/flows/SessionFlow';
import { LeaderHelper } from '../../../lib/helpers/LeaderHelper';
import { PaymentHelper } from '../../../lib/helpers/PaymentHelper';
import { GroupHelper } from '../../../lib/helpers/GroupHelper';
import { MemberHelper } from '../../../lib/helpers/MemberHelper';
import { ROLES } from '../../../lib/data/constants/roles';

test.describe.serial(
    'Join Session - Full E2E Journey',
    {
        tag: ['@smoke', '@regression', '@leader', '@member', '@session']
    },
    () => {

        const groupName = DataGenerator.generateGroupName();
        const sessionName = DataGenerator.generateSessionName();
        const leaderEmail = DataGenerator.generateEmail();
        test(
            'Member can join leader-created session',
            async ({ browser, loginAs, page }, testInfo) => {
                // Full multi-user journey: two complete user flows with two Stripe
                // payments (leader register→pay→group→session, member login→pay→join).
                // The default 90s timeout is far too short — the leader half alone is ~2m.
                test.setTimeout(300_000);

                await test.step(
                    'Setup: Leader creates group and session',
                    async () => {

                        const leaderPage = await browser.newPage();
                        await applyEnterpriseContextSettings(leaderPage.context(), testInfo);

                        Logger.step('Leader Flow: Registering new leader');
                        await LeaderHelper.registerNewLeader(leaderPage, leaderPage.context(), leaderEmail);
                        await LeaderHelper.selectRoleAndContinue(leaderPage);
                        await LeaderHelper.completeOnboardingViaSkip(leaderPage);

                        Logger.step('Leader Flow: Completing payment');
                        await PaymentHelper.selectActivePlanAndProceed(leaderPage);
                        await PaymentHelper.fillStripeAndPay(leaderPage);
                        await PaymentHelper.verifySuccessAndContinue(leaderPage);

                        Logger.step('Leader Flow: Creating group');
                        await GroupHelper.createGroup(leaderPage, groupName);

                        Logger.step('Leader Flow: Creating session');
                        await SessionFlow.navigateToSessionsTab(leaderPage);
                        await SessionFlow.createSession(leaderPage, sessionName);
                        await SessionFlow.verifySessionListed(leaderPage, sessionName);

                        Logger.success('Leader successfully created group and session');
                        await leaderPage.close();
                    }
                );
                await test.step(
                    'Member joins group and session',
                    async () => {

                        await applyEnterpriseContextSettings(
                            page.context(),
                            testInfo
                        );
                        Logger.step('Member Flow: Logging in as member');
                        await loginAs(ROLES.MEMBER);
                        Logger.step('Member Flow: Searching and joining group');
                        await MemberHelper.searchAndJoinGroup(page, groupName);

                        Logger.step('Member Flow: Completing payment');
                        await PaymentHelper.fillStripeAndPay(page);
                        // Note: verifySuccessAndContinue is leader-only (waits for the
                        // hosting-payment success URL/popup). A member joining a group
                        // lands on the group page, so joinSessionAsMember verifies the
                        // post-payment state via waitForGroupPageLoad + modal dismissal.
                        await MemberHelper.joinSessionAsMember(page, sessionName);
                        Logger.success('Member joined session successfully');
                    }
                );
            }
        );
    });
