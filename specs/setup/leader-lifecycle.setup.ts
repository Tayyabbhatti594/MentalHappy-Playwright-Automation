import { test, expect } from '../../lib/fixtures/index';
import { DataGenerator } from '../../lib/utils/DataGenerator';
import { LeaderHelper } from '../../lib/helpers/LeaderHelper';
import { PaymentHelper } from '../../lib/helpers/PaymentHelper';
import { Logger } from '../../lib/utils/Logger';
import path from 'path';

/**
 * Lifecycle Leader Setup
 * ----------------------
 * Provisions a fresh leader account exclusively for group-lifecycle tests.
 * Isolated from leader_functional.json so MGT empty-state tests are never affected.
 */
test.describe('Setup - Lifecycle Leader Provisioning', { tag: ['@setup', '@provisioner'] }, () => {

    test('Provision Paid Leader for Lifecycle Tests', async ({ page, context }) => {
        const statePath = path.resolve(process.cwd(), 'storage/auth/leader_lifecycle.json');

        test.setTimeout(240_000);
        const email = DataGenerator.email();

        await LeaderHelper.registerNewLeader(page, context, email);
        await LeaderHelper.selectRoleAndContinue(page);
        await LeaderHelper.completeOnboardingViaSkip(page);
        await PaymentHelper.selectActivePlanAndProceed(page);
        await PaymentHelper.fillStripeAndPay(page);

        await PaymentHelper.verifySuccessAndContinue(page);
        await expect(page).toHaveURL(/.*\/groups(\/create)?$/, { timeout: 15_000 });

        await context.storageState({ path: statePath });
        Logger.success('Lifecycle Leader provisioned and state captured at Dashboard.');
    });
});
