import { test, expect } from '../../lib/fixtures/index';
import { DataGenerator } from '../../lib/utils/DataGenerator';
import { LeaderHelper } from '../../lib/helpers/LeaderHelper';
import { PaymentHelper } from '../../lib/helpers/PaymentHelper';
import { Logger } from '../../lib/utils/Logger';
import { ENV } from '../../config/env';
import path from 'path';

/**
 * Functional Leader Setup
 * ------------------------
 * Provisions a fresh leader, completes registration and payment, 
 * then captures the state for Lifecycle tests.
 */
test.describe('Setup - Functional Leader Provisioning', { tag: ['@setup', '@provisioner'] }, () => {

    test('Provision Paid Leader with Available Slots', async ({ page, context }, testInfo) => {
        const statePath = path.resolve(process.cwd(), 'storage/auth/leader_functional.json');

        // Opt-out for payment-free suites (e.g. Auth CI) and always on LIVE, where
        // Stripe rejects the test card (4242…) in live mode. Skipped (not failed)
        // so dependent projects still run; provisioning is bypassed entirely.
        if (ENV.SKIP_FUNCTIONAL_PROVISIONING || ENV.CURRENT === 'live') {
            const reason = ENV.CURRENT === 'live' ? 'LIVE environment (test card unsupported)' : 'SKIP_FUNCTIONAL_PROVISIONING';
            Logger.info(`Skipping paid-leader provisioning — ${reason}.`);
            test.skip();
            return;
        }

        test.setTimeout(240_000);
        const email = DataGenerator.email();

        await LeaderHelper.registerNewLeader(page, context, email);
        await LeaderHelper.selectRoleAndContinue(page);
        await LeaderHelper.completeOnboardingViaSkip(page);
        await PaymentHelper.selectActivePlanAndProceed(page);
        await PaymentHelper.fillStripeAndPay(page);

        // Verification & State Capture
        await PaymentHelper.verifySuccessAndContinue(page);
        await expect(page).toHaveURL(/.*\/groups(\/create)?$/, { timeout: 15_000 });
        
        // Finalize state capture
        await context.storageState({ path: statePath });
        Logger.success('Functional Leader provisioned and state captured at Dashboard.');
    });
});

