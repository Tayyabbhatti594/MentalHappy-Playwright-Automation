import { test } from '../../lib/fixtures/index';
import { ProvisioningHelper } from '../../lib/helpers/ProvisioningHelper';
import path from 'path';

/**
 * Active Plan Transition Leader Setup
 * -----------------------------------
 * Provisions a fresh leader with Active Plan ($19) + 1 active group.
 * Consumed exclusively by transitions/active-plan-transition.spec.ts.
 * Isolation rule: never share this file with another test project.
 */
test.describe('Setup - Active Plan Transition Leader Provisioning', { tag: ['@setup', '@provisioner'] }, () => {

    test('Provision Active-Plan Leader with 1 Active Group for Plan Transition Tests', async ({ page, context }) => {
        test.setTimeout(300_000);
        await ProvisioningHelper.provisionPaidLeader(page, context, {
            plan: 'active',
            groups: 1,
            statePath: path.resolve(process.cwd(), 'storage/auth/leader_active_plan_transition.json'),
        });
    });
});
