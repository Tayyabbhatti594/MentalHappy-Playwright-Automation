import { Page, BrowserContext, expect } from '@playwright/test';
import { DataGenerator } from '../utils/DataGenerator';
import { LeaderHelper } from './LeaderHelper';
import { PaymentHelper } from './PaymentHelper';
import { GroupHelper } from './GroupHelper';
import { NavigationHelper } from './NavigationHelper';
import { Logger } from '../utils/Logger';

export type HostingPlanTier = 'active' | 'multi';

export interface ProvisionPaidLeaderOptions {
    /** 'active' → Active Plan ($19); 'multi' → Multi-Group Plan ($49). */
    plan: HostingPlanTier;
    /** Number of groups to create (each auto-activates under the paid plan). */
    groups: number;
    /** Absolute path to write the captured storage state to. */
    statePath: string;
}

/**
 * ProvisioningHelper
 * ------------------
 * Single source of truth for provisioning fresh, paid leader accounts used by the
 * transition setups. Replaces the per-setup copy-paste of
 * register → pay → create N groups → save state.
 *
 * Consumed only by specs/setup/*.setup.ts. Reuses existing helpers — no new flow logic.
 */
export class ProvisioningHelper {

    /**
     * Provisions a brand-new leader on the requested plan with `groups` active groups,
     * then captures the storage state to `statePath`. Returns the created group names.
     */
    static async provisionPaidLeader(
        page: Page,
        context: BrowserContext,
        opts: ProvisionPaidLeaderOptions,
    ): Promise<string[]> {
        const { plan, groups, statePath } = opts;
        const email = DataGenerator.email();
        Logger.info(`[SETUP] Provisioning ${plan === 'multi' ? 'Multi-Group ($49)' : 'Active ($19)'} leader with ${groups} group(s): ${email}`);

        // Step 1 — Register + role + onboarding
        await LeaderHelper.registerNewLeader(page, context, email);
        await LeaderHelper.selectRoleAndContinue(page);
        await LeaderHelper.completeOnboardingViaSkip(page);

        // Step 2 — Pay for the hosting plan
        if (plan === 'multi') {
            await PaymentHelper.selectMultiGroupPlanAndProceed(page);
        } else {
            await PaymentHelper.selectActivePlanAndProceed(page);
        }
        await PaymentHelper.fillStripeAndPay(page);
        await PaymentHelper.verifySuccessAndContinue(page);

        // Step 3 — Create `groups` groups (each auto-activates under the paid plan).
        const groupNames: string[] = [];
        for (let i = 1; i <= groups; i++) {
            const groupName = DataGenerator.generateGroupName();
            await GroupHelper.createGroup(page, groupName);

            // Wait for the create-group POST to finish AND the app to redirect off
            // /groups/create before the next createGroup() navigates to dashboard
            // (root cause: net::ERR_ABORTED on /v1/group/create-group otherwise).
            await page.waitForURL(
                url => !url.pathname.includes('/groups/create'),
                { timeout: 30_000 }
            );
            groupNames.push(groupName);
            Logger.success(`[SETUP] Group ${i}/${groups} created: ${groupName}`);
        }

        // Step 4 — Land on dashboard, then capture state.
        await NavigationHelper.gotoDashboard(page);
        await context.storageState({ path: statePath });
        Logger.success(`[SETUP] State captured at ${statePath} — groups: ${groupNames.join(', ')}`);

        expect(groupNames.length, 'Expected all groups to be provisioned').toBe(groups);
        return groupNames;
    }
}
