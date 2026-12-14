import { test } from '../../lib/fixtures/index';
import { ProvisioningHelper } from '../../lib/helpers/ProvisioningHelper';
import path from 'path';

/**
 * Multi-Group Transition Leader Setup
 * -----------------------------------
 * Provisions a fresh leader on the Multi-Group Plan ($49) with 3 active groups.
 * Consumed exclusively by transitions/multi-group-transition.spec.ts (per-group
 * Downgrade ↔ Reactivate ↔ Cancel & Delete via the per-group "Group options" menu).
 *
 * Provisioned-fresh each run — same pattern as the Active transitions. 3 groups: enough for the
 * per-group menu disambiguation AND for the destructive Cancel & Delete test to remove one while
 * leaving a genuine multi-group state behind.
 * Isolation rule: never share this file with another test project.
 */
test.describe('Setup - Multi-Group Transition Leader Provisioning', { tag: ['@setup', '@provisioner'] }, () => {

    test('Provision Multi-Group ($49) Leader with 3 Active Groups for Per-Group Transition Tests', async ({ page, context }) => {
        test.setTimeout(420_000); // One Stripe payment + three group creations.
        await ProvisioningHelper.provisionPaidLeader(page, context, {
            plan: 'multi',
            groups: 3,
            statePath: path.resolve(process.cwd(), 'storage/auth/leader_multi_group_transition.json'),
        });
    });
});
