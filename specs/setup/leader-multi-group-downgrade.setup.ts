import { test } from '../../lib/fixtures/index';
import { ProvisioningHelper } from '../../lib/helpers/ProvisioningHelper';
import path from 'path';

/**
 * Multi-Group Downgrade Leader Setup
 * ----------------------------------
 * Provisions a fresh leader on the Multi-Group Plan ($49) with 3 active groups.
 * Consumed exclusively by transitions/multi-group-plan-downgrade.spec.ts (the destructive
 * $49 → $19 plan-level downgrade that deletes groups down to the 1-group limit).
 *
 * Provisioned-fresh each run because the spec is destructive. 3 groups → downgrade to the
 * 1-group Active plan requires deleting 2, which also gives the spec a "fewer than required"
 * (1/2) state to assert.
 * Isolation rule: never share this file with another test project.
 */
test.describe('Setup - Multi-Group Downgrade Leader Provisioning', { tag: ['@setup', '@provisioner'] }, () => {

    test('Provision Multi-Group ($49) Leader with 3 Active Groups for Plan Downgrade Tests', async ({ page, context }) => {
        test.setTimeout(420_000); // One Stripe payment + three group creations.
        await ProvisioningHelper.provisionPaidLeader(page, context, {
            plan: 'multi',
            groups: 3,
            statePath: path.resolve(process.cwd(), 'storage/auth/leader_multi_group_downgrade.json'),
        });
    });
});
