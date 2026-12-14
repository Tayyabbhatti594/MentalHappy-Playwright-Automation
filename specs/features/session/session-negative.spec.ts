import { test } from '../../../lib/fixtures/index';
import { DataGenerator } from '../../../lib/utils/DataGenerator';
import { Logger } from '../../../lib/utils/Logger';
import { SessionFlow } from '../../../lib/flows/SessionFlow';
import { LeaderHelper } from '../../../lib/helpers/LeaderHelper';
import { PaymentHelper } from '../../../lib/helpers/PaymentHelper';
import { GroupHelper } from '../../../lib/helpers/GroupHelper';

/**
 * Session Creation - Negative Validation
 * ---------------------------------------
 * Verifies Create Session modal validation independently of the happy-path
 * SessionFlow.createSession(). Each scenario delegates to a dedicated
 * SessionFlow method that opens and closes its own modal instance, so no
 * scenario relies on state left behind by another.
 */
test.describe('Session Creation - Negative Validation', { tag: ['@regression', '@leader', '@session'] }, () => {

    test('Create Session modal rejects invalid input', async ({ page }) => {
        // Fresh leader + active group is required to reach the Sessions tab —
        // registration + payment + group creation take ~2m combined.
        test.setTimeout(240_000);

        const email = DataGenerator.generateEmail();
        const groupName = DataGenerator.generateGroupName();

        await test.step('Setup: Leader creates group with an active plan', async () => {
            await LeaderHelper.registerNewLeader(page, page.context(), email);
            await LeaderHelper.selectRoleAndContinue(page);
            await LeaderHelper.completeOnboardingViaSkip(page);

            await PaymentHelper.selectActivePlanAndProceed(page);
            await PaymentHelper.fillStripeAndPay(page);
            await PaymentHelper.verifySuccessAndContinue(page);

            await GroupHelper.createGroup(page, groupName);
            await SessionFlow.navigateToSessionsTab(page);
            Logger.success('Leader ready with an active group on the Sessions tab');
        });

        await test.step('Negative: Missing title is rejected', async () => {
            await SessionFlow.verifyMissingTitleValidation(page);
        });

        await test.step('Negative: Start time after end time is rejected', async () => {
            await SessionFlow.verifyStartTimeAfterEndTimeValidation(page);
        });

        await test.step('Negative: Equal start and end time is rejected', async () => {
            await SessionFlow.verifyEqualStartEndTimeValidation(page);
        });

        await test.step('Negative: Cleared date is rejected', async () => {
            await SessionFlow.verifyInvalidDateValidation(page);
        });
    });
});
