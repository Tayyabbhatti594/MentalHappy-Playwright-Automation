import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';
import { MESSAGES } from '../../data/constants/messages';
import { Logger } from '../../utils/Logger';

/**
 * GroupMoveToListingModal
 * -----------------------
 * Modal shown when the leader clicks "Downgrade to Listing" from the
 * Plan & Billing 3-dot Subscription Options menu.
 *
 * Title: "Move Group to Listing Mode?"
 * Body : Active-group warning bullets (sessions cancel, payments stop, etc.)
 * Footer: [Cancel] [Downgrade to Listing]
 *
 * DOM reference: DOM Files/group-move-to-listing-modal.html (DOM-verified 2026-05-24)
 */
export class GroupMoveToListingModal extends BasePage {

    private readonly modal: Locator;
    private readonly modalHeading: Locator;
    private readonly warningBulletSessions: Locator;
    private readonly warningBulletPayments: Locator;
    private readonly policyText: Locator;
    private readonly cancelButton: Locator;
    private readonly downgradeButton: Locator;
    private readonly successToast: Locator;

    constructor(page: Page) {
        super(page);

        // Modal container — scoped by the aria-label that the app gives this dialog
        this.modal = page.locator('[role="dialog"][aria-label="Downgrade to Listing"]');

        this.modalHeading = this.modal.getByText(
            UI_CONSTANTS.PLAN_BILLING.MOVE_TO_LISTING_MODAL_HEADING,
            { exact: true }
        );

        // Two anchor bullets from the warning list — checked together via verifyWarningBulletsVisible
        this.warningBulletSessions = this.modal.getByText(
            /All upcoming sessions will be canceled/i
        );
        this.warningBulletPayments = this.modal.getByText(
            /You will stop collecting payments/i
        );

        this.policyText = this.modal.getByText(
            UI_CONSTANTS.PLAN_BILLING.POLICY_TEXT,
            { exact: true }
        );

        // Footer buttons — scoped to the modal so they don't collide with
        // the same labels in the trigger menu
        this.cancelButton = this.modal.getByRole('button', {
            name: UI_CONSTANTS.PLAN_BILLING.CANCEL_BUTTON,
            exact: true,
        });
        this.downgradeButton = this.modal.getByRole('button', {
            name: UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_TO_LISTING,
            exact: true,
        });

        // Toast appears outside the modal (Chakra portal) — toast auto-dismisses,
        // so capture happens right after the confirm click.
        // Regex covers text variations from dev changes (exact text has changed before).
        this.successToast = page.getByText(/downgraded.*listing|moved.*listing/i);
    }

    async verifyVisible(): Promise<void> {
        Logger.assertion('Move Group to Listing modal is visible');
        await this.expectVisible(this.modalHeading, 'Modal heading "Move Group to Listing Mode?" expected', 15_000);
        await this.expectVisible(this.downgradeButton, '"Downgrade to Listing" confirm button expected in modal', 10_000);
    }

    /** Confirms the modal names the specific group being downgraded (multi-group accounts). */
    async verifyNamesGroup(groupName: string): Promise<void> {
        Logger.assertion(`Move-to-Listing modal names the group "${groupName}"`);
        await this.expectVisible(
            this.modal.getByText(groupName, { exact: true }),
            `Modal should name the group being downgraded ("${groupName}")`,
            10_000
        );
    }

    async verifyWarningBulletsVisible(): Promise<void> {
        Logger.assertion('Move-to-Listing warning bullets are visible');
        await this.expectVisible(this.warningBulletSessions, '"All upcoming sessions will be canceled" bullet expected');
        await this.expectVisible(this.warningBulletPayments, '"You will stop collecting payments" bullet expected');
    }

    async clickDowngradeToListing(): Promise<void> {
        Logger.step('Clicking "Downgrade to Listing" — confirming downgrade');
        await this.click(this.downgradeButton);
    }

    async clickCancel(): Promise<void> {
        Logger.step('Clicking "Cancel" — dismissing Move to Listing modal');
        await this.click(this.cancelButton);
        await expect(this.modal).not.toBeVisible({ timeout: 5_000 });
    }

    async verifySuccessToast(): Promise<void> {
        Logger.assertion('Group Downgraded success toast is visible');
        // Toast can auto-dismiss within a few seconds — keep timeout tight
        await this.expectVisible(
            this.successToast,
            'Success toast confirming group moved to Listing expected',
            10_000
        );
    }
}
