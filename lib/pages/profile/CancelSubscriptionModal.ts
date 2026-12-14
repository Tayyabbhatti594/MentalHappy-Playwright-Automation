import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';
import { Logger } from '../../utils/Logger';

/**
 * CancelSubscriptionModal
 * -----------------------
 * Plan-level "Cancel Subscription?" confirmation, reached from the Plan & Billing
 * "Subscription options" menu → "Cancel Subscription" on a Multi-Group ($49) account.
 *
 * Canceling moves ALL active groups to Listing and stops payments (the subscription
 * can be reactivated later). Distinct from the per-group "Cancel & Delete Group".
 *
 * Title : "Cancel Subscription?"
 * Body  : "All N active groups will be moved to Listing mode" + sessions/payments warnings.
 * Footer: [Keep My Plan] [Cancel Subscription]
 * DOM-verified 2026-06-11.
 */
export class CancelSubscriptionModal extends BasePage {
    private readonly modal: Locator;
    private readonly heading: Locator;
    private readonly confirmButton: Locator;
    private readonly keepMyPlanButton: Locator;

    constructor(page: Page) {
        super(page);
        const PB = UI_CONSTANTS.PLAN_BILLING;
        this.modal = page.locator(`[role="dialog"][aria-label="${PB.CANCEL_SUBSCRIPTION_ARIA}"]`);
        this.heading = this.modal.getByText(PB.CANCEL_SUBSCRIPTION_MODAL_HEADING, { exact: true });
        this.confirmButton = this.modal.getByRole('button', { name: PB.CANCEL_SUBSCRIPTION_ARIA, exact: true });
        this.keepMyPlanButton = this.modal.getByRole('button', { name: PB.KEEP_MY_PLAN_BUTTON, exact: true });
    }

    async verifyVisible(): Promise<void> {
        Logger.assertion('"Cancel Subscription?" confirmation modal is visible');
        await this.expectVisible(this.heading, '"Cancel Subscription?" heading expected', 15_000);
        await this.expectVisible(this.confirmButton, '"Cancel Subscription" confirm button expected', 10_000);
    }

    async verifyWarningsVisible(): Promise<void> {
        Logger.assertion('Cancel-subscription consequence warnings are visible');
        await this.expectVisible(
            this.modal.getByText(/active groups? will be moved to Listing/i),
            '"All N active groups will be moved to Listing mode" warning expected'
        );
        await this.expectVisible(
            this.modal.getByText(/stop collecting payments/i),
            '"You will stop collecting payments" warning expected'
        );
    }

    async clickCancelSubscription(): Promise<void> {
        Logger.step('Confirming "Cancel Subscription" — canceling the whole plan');
        await this.click(this.confirmButton);
        await expect(this.modal).not.toBeVisible({ timeout: 30_000 });
        Logger.success('Subscription cancellation confirmed — modal dismissed');
    }

    async clickKeepMyPlan(): Promise<void> {
        Logger.step('Clicking "Keep My Plan" — dismissing the cancel-subscription modal');
        await this.click(this.keepMyPlanButton);
        await expect(this.modal).not.toBeVisible({ timeout: 10_000 });
    }
}
