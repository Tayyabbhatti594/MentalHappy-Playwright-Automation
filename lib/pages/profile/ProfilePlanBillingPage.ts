import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { ROUTES, ROUTE_PATHS } from '../../../config/urls';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';
import { Logger } from '../../utils/Logger';

export class ProfilePlanBillingPage extends BasePage {
    private readonly changePlanButton: Locator;
    private readonly subscriptionOptionsButton: Locator;
    private readonly groupOptionsButton: Locator;
    private readonly sectionHeading: Locator;

    constructor(page: Page) {
        super(page);
        this.changePlanButton = page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.CHANGE_PLAN_BUTTON, exact: true });
        this.subscriptionOptionsButton = page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.SUBSCRIPTION_OPTIONS_ARIA, exact: true });
        this.groupOptionsButton = page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.GROUP_OPTIONS_ARIA, exact: true });
        this.sectionHeading = page.getByRole('heading', { name: UI_CONSTANTS.PLAN_BILLING.SECTION_HEADING });
    }

    async goto(): Promise<void> {
        Logger.step('Navigating to Profile → Plan & Billing');
        await super.goto(ROUTES.profilePlanBilling());
        await this.page.waitForURL(url => url.pathname.includes(ROUTE_PATHS.PROFILE_PLAN_BILLING), { timeout: 30_000 });
        Logger.success('Profile Plan & Billing page loaded');
    }

    async verifyPageLoaded(): Promise<void> {
        Logger.step('Verifying Plan & Billing page content');
        await this.expectVisible(this.sectionHeading, 'My Subscriptions section should be visible', 20_000);
        await this.expectVisible(this.changePlanButton, 'Change Plan button should be visible', 20_000);
        Logger.success('Plan & Billing page verified');
    }

    async clickChangePlan(): Promise<void> {
        Logger.step('Clicking Change Plan → navigating to Hosting Plan page');
        await this.click(this.changePlanButton);
        await this.page.waitForURL(url => url.pathname.includes(ROUTE_PATHS.HOSTING_PLAN), { timeout: 20_000 });
        Logger.success('Redirected to Hosting Plan page');
    }

    async openSubscriptionMenu(): Promise<void> {
        Logger.step('Opening subscription options menu');
        await this.click(this.subscriptionOptionsButton);
        // Wait for the Chakra popover/menu portal to be visible before querying items.
        // The portal renders outside the button's DOM tree and requires an explicit wait
        // after each open — especially after a prior close via Escape which can leave
        // Chakra's internal menu state inconsistent on re-open.
        await this.page.locator('[role="dialog"].chakra-popover__content, [role="menu"]')
            .waitFor({ state: 'visible', timeout: 5_000 })
            .catch(() => {});
        const downgradeOption = this.page.getByText(UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_TO_LISTING, { exact: true });
        await this.expectVisible(downgradeOption, 'Downgrade to Listing option should appear', 10_000);
        Logger.success('Subscription options menu open');
    }

    async clickDowngradeToListingFromMenu(): Promise<void> {
        Logger.step('Clicking Downgrade to Listing from subscription menu');
        await this.openSubscriptionMenu();
        const downgradeOption = this.page.getByText(UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_TO_LISTING, { exact: true });
        await this.click(downgradeOption);
        Logger.success('Downgrade to Listing selected from menu');
    }

    /**
     * Open the 3-dot menu and click "Cancel & Delete Group".
     * Used to enter both the active-state outer modal and the
     * listing-state direct-reason modal.
     */
    async clickCancelAndDeleteFromMenu(): Promise<void> {
        Logger.step('Clicking "Cancel & Delete Group" from subscription menu');
        // Open menu directly (openSubscriptionMenu asserts Downgrade is visible
        // which is only true in Active state — in Listing state the menu has
        // Reactivate instead, so we can't use that helper here).
        await this.click(this.subscriptionOptionsButton);
        const cancelDelete = this.page.getByRole('button', {
            name: UI_CONSTANTS.PLAN_BILLING.CANCEL_AND_DELETE_GROUP_ARIA,
            exact: true,
        });
        await this.expectVisible(cancelDelete, '"Cancel & Delete Group" option should appear in menu', 10_000);
        await this.click(cancelDelete);
        Logger.success('"Cancel & Delete Group" selected from menu');
    }

    /**
     * Open the 3-dot menu (Listing/Paused state) and click "Reactivate Subscription".
     * Triggers a redirect to the Stripe checkout page.
     */
    async clickReactivateSubscriptionFromMenu(): Promise<void> {
        Logger.step('Clicking "Upgrade to Active Group" from Group options menu');
        await this.click(this.groupOptionsButton);
        const upgrade = this.page.getByRole('button', {
            name: UI_CONSTANTS.PLAN_BILLING.UPGRADE_TO_ACTIVE_GROUP,
            exact: true,
        });
        await this.expectVisible(upgrade, '"Upgrade to Active Group" option should appear in Group options menu (Listing state)', 10_000);
        await this.click(upgrade);
        Logger.success('"Upgrade to Active Group" selected from Group options menu');
    }

    /**
     * Open the 3-dot menu and assert both expected Active-state options
     * are visible ("Cancel & Delete Group" + "Downgrade to Listing").
     * Closes the menu after verification.
     */
    async verifyActiveStateMenuOptions(): Promise<void> {
        Logger.assertion('Active-state menu shows "Cancel & Delete Group" + "Downgrade to Listing"');
        await this.click(this.subscriptionOptionsButton);
        await this.expectVisible(
            this.page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.CANCEL_AND_DELETE_GROUP_ARIA, exact: true }),
            '"Cancel & Delete Group" option expected in Active-state menu'
        );
        await this.expectVisible(
            this.page.getByText(UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_TO_LISTING, { exact: true }),
            '"Downgrade to Listing" option expected in Active-state menu'
        );
        // Close via button toggle, not Escape. Escape leaves Chakra's internal menu
        // state inconsistent and causes the portal items to stay hidden on the next open.
        await this.click(this.subscriptionOptionsButton);
        await this.page.waitForTimeout(300);
    }

    /**
     * Open the 3-dot menu and assert both expected Listing/Paused-state
     * options are visible ("Cancel & Delete Group" + "Reactivate Subscription").
     * Closes the menu after verification.
     */
    async verifyPausedStateMenuOptions(): Promise<void> {
        Logger.assertion('Listing-state menu shows "Cancel & Delete Group" + "Upgrade to Active Group"');
        await this.click(this.groupOptionsButton);
        await this.expectVisible(
            this.page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.CANCEL_AND_DELETE_GROUP_ARIA, exact: true }),
            '"Cancel & Delete Group" option expected in Listing-state menu'
        );
        await this.expectVisible(
            this.page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.UPGRADE_TO_ACTIVE_GROUP, exact: true }),
            '"Upgrade to Active Group" option expected in Listing-state menu'
        );
        await this.page.keyboard.press('Escape');
    }

    /**
     * Verify the subscription card shows "• Paused" suffix next to the price line.
     * Used after a group is downgraded to Listing — the plan card label switches
     * from "Active Group $19 / month" to "Active Group $19 / month • Paused".
     */
    async verifySubscriptionPaused(): Promise<void> {
        Logger.assertion('Subscription card shows "Paused" indicator');
        // Live UI renders the indicator as "• Paused" (bullet separator + word),
        // not as a standalone "Paused" text node — so use substring match, not exact.
        await this.expectVisible(
            this.page.getByText(/Paused/i).first(),
            '"Paused" indicator expected on subscription card after downgrade'
        );
    }

    async verifySubscriptionNotVisible(planPrice: string): Promise<void> {
        Logger.step(`Verifying ${planPrice} subscription is NOT visible (plan no longer active)`);
        // Exact match only — avoids matching subscription description lines like
        // "1 × STRIPE_USER_HOSTING_PRODUCT (at $19.00 / month)" which also contain the price.
        await expect(
            this.page.getByText(planPrice, { exact: true })
        ).not.toBeVisible({ timeout: 10_000 });
        Logger.success(`${planPrice} subscription confirmed absent — billing state correct`);
    }

    async verifySubscriptionVisible(planPrice: string): Promise<void> {
        Logger.step(`Verifying subscription with price ${planPrice} is visible`);
        // Exact match only — avoids matching subscription description lines like
        // "1 × STRIPE_USER_HOSTING_PRODUCT (at $19.00 / month)" which also contain the price.
        await expect(
            this.page.getByText(planPrice, { exact: true }).first()
        ).toBeVisible({ timeout: 15_000 });
        Logger.success('Subscription details verified');
    }

    /**
     * After a Stripe payment the webhook may take several seconds to update the billing page.
     * Reloads the page periodically until the subscription card shows the expected price.
     */
    async waitForSubscriptionAfterPayment(planPrice: string, maxAttempts = 10, pollMs = 5_000): Promise<void> {
        Logger.step(`Waiting for ${planPrice} subscription to appear after payment (up to ${maxAttempts * pollMs / 1000}s)`);
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            await this.goto();
            await this.verifyPageLoaded();
            const isVisible = await this.page.getByText(planPrice, { exact: true }).first().isVisible().catch(() => false);
            if (isVisible) {
                Logger.success(`${planPrice} subscription visible after ${attempt} reload(s)`);
                return;
            }
            if (attempt < maxAttempts) {
                Logger.info(`Attempt ${attempt}/${maxAttempts}: ${planPrice} not yet visible — waiting ${pollMs / 1000}s before reload`);
                await this.page.waitForTimeout(pollMs);
            }
        }
        await expect(
            this.page.getByText(planPrice, { exact: true }).first()
        ).toBeVisible({ timeout: 5_000 });
    }

    /* ============================================================
       MULTI-GROUP per-group transitions
       ------------------------------------------------------------
       On a Multi-Group account the Plan & Billing page lists several
       group cards, each rendered as:
         <... group name> <status> <button aria-label="Group options">
       All "Group options" buttons share the same aria-label, so a
       specific group's menu must be scoped via its card (by name).
       DOM-verified: profile-plan-billing-multi-group-state.html,
       multi-group-group-options-menu.html (2026-06-10).
       These are ADDITIVE — the single-group methods above are unchanged.
    ============================================================ */

    /** Innermost card row that contains BOTH the given group name and its "Group options" button. */
    private groupCard(groupName: string): Locator {
        return this.page
            .locator('div')
            .filter({ has: this.page.getByText(groupName, { exact: true }) })
            .filter({ has: this.page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.GROUP_OPTIONS_ARIA, exact: true }) })
            .last();
    }

    /** Returns the names of all group cards on the Plan & Billing page (one per "Group options" button). */
    async getGroupNames(): Promise<string[]> {
        const optionButtons = this.page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.GROUP_OPTIONS_ARIA, exact: true });
        const count = await optionButtons.count();
        const names: string[] = [];
        for (let i = 0; i < count; i++) {
            const name = await optionButtons.nth(i).evaluate((btn) => {
                // Climb to the card container and read the group-name text node,
                // skipping status labels and known action/meta texts.
                const skip = /^(Active|Listing|Paused)$/i;
                const meta = /Next billing|Host live|Cancel|Downgrade|Upgrade|policy|Change Plan/i;
                let el: Element | null = btn as Element;
                for (let up = 0; up < 6 && el; up++) {
                    el = el.parentElement;
                    if (!el) break;
                    const texts = Array.from(el.querySelectorAll('p.chakra-text'))
                        .map(p => (p.textContent || '').trim())
                        .filter(t => t && !skip.test(t) && !meta.test(t));
                    if (texts.length) return texts[0];
                }
                return '';
            });
            if (name) names.push(name);
        }
        Logger.info(`Group cards on Plan & Billing: ${JSON.stringify(names)}`);
        return names;
    }

    /** Opens the 3-dot "Group options" menu for a specific group and waits for the popover. */
    async openGroupOptionsMenu(groupName: string): Promise<void> {
        Logger.step(`Opening "Group options" menu for group "${groupName}"`);
        const optionsButton = this.groupCard(groupName).getByRole('button', {
            name: UI_CONSTANTS.PLAN_BILLING.GROUP_OPTIONS_ARIA,
            exact: true,
        });
        await this.click(optionsButton);
        await this.page.locator('section.chakra-popover__content[role="dialog"]').last()
            .waitFor({ state: 'visible', timeout: 8_000 })
            .catch(() => Logger.info('Popover wait fell through — proceeding to item lookup'));
    }

    /** Closes any open "Group options" popover by toggling that group's button (Escape leaves Chakra state inconsistent). */
    private async closeGroupOptionsMenu(groupName: string): Promise<void> {
        await this.groupCard(groupName)
            .getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.GROUP_OPTIONS_ARIA, exact: true })
            .click()
            .catch(() => {});
        await this.page.waitForTimeout(300);
    }

    /** Active-state group menu shows "Downgrade to Listing" + "Cancel & Delete Group". */
    async verifyGroupActiveMenuOptions(groupName: string): Promise<void> {
        Logger.assertion(`Active-state menu for "${groupName}" shows Downgrade to Listing + Cancel & Delete Group`);
        await this.openGroupOptionsMenu(groupName);
        await this.expectVisible(
            this.page.locator(`[role="button"][aria-label="${UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_TO_LISTING}"]:visible`).first(),
            '"Downgrade to Listing" option expected in Active-state group menu'
        );
        await this.expectVisible(
            this.page.locator(`[role="button"][aria-label="${UI_CONSTANTS.PLAN_BILLING.CANCEL_AND_DELETE_GROUP_ARIA}"]:visible`).first(),
            '"Cancel & Delete Group" option expected in Active-state group menu'
        );
        await this.closeGroupOptionsMenu(groupName);
    }

    /** From a group's menu, clicks "Downgrade to Listing" (opens the Move-to-Listing modal). */
    async clickDowngradeToListingForGroup(groupName: string): Promise<void> {
        Logger.step(`Clicking "Downgrade to Listing" for group "${groupName}"`);
        await this.openGroupOptionsMenu(groupName);
        await this.click(
            this.page.locator(`[role="button"][aria-label="${UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_TO_LISTING}"]:visible`).first()
        );
    }

    /** From a group's menu, clicks "Cancel & Delete Group" (opens the shared GroupCancelDeleteModal). */
    async clickCancelAndDeleteForGroup(groupName: string): Promise<void> {
        Logger.step(`Clicking "Cancel & Delete Group" for group "${groupName}"`);
        await this.openGroupOptionsMenu(groupName);
        await this.click(
            this.page.locator(`[role="button"][aria-label="${UI_CONSTANTS.PLAN_BILLING.CANCEL_AND_DELETE_GROUP_ARIA}"]:visible`).first()
        );
    }

    /** Verifies the plan card now shows "Listing Group" — the state after a subscription cancellation. */
    async verifyPlanIsListing(): Promise<void> {
        Logger.assertion('Plan card shows "Listing Group" (subscription canceled / downgraded to Listing)');
        await expect(
            this.page.getByText(UI_CONSTANTS.PLAN_BILLING.LISTING_GROUP_PLAN_LABEL, { exact: true }).first()
        ).toBeVisible({ timeout: 15_000 });
    }

    /**
     * Opens the PLAN-level "Subscription options" menu and clicks "Cancel Subscription"
     * (Multi-Group only — cancels the whole $49 plan). Opens CancelSubscriptionModal.
     */
    async clickCancelSubscriptionFromPlanMenu(): Promise<void> {
        Logger.step('Opening plan-level "Subscription options" menu → "Cancel Subscription"');
        await this.click(this.subscriptionOptionsButton.first());
        // The menu's "Cancel Subscription" item (the confirm button shares this label but
        // only appears after the modal opens, so :visible + first targets the menu item).
        await this.click(
            this.page.locator(`[role="button"][aria-label="${UI_CONSTANTS.PLAN_BILLING.CANCEL_SUBSCRIPTION_ARIA}"]:visible`).first()
        );
    }

    // NOTE: a group downgraded to Listing leaves the Plan & Billing subscription card entirely
    // (it surfaces in My Groups as a Listing group), so there is no Listing-state group menu
    // here to reactivate from. Reactivation goes through the My Groups pay-to-activate flow
    // (GroupHelper.activateGroup) — see transitions/multi-group-transition.spec.ts.
}
