import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';
import { MESSAGES } from '../../data/constants/messages';
import { Logger } from '../../utils/Logger';

/**
 * MultiGroupDowngradeConfirmationModal
 * ------------------------------------
 * Final confirmation modal in the Multi-Group ($49) → Active Group ($19) downgrade flow.
 *
 * Title : "Delete this N Groups Permanently?"
 * Body  : list of the groups the user selected for deletion + Mental Happy policy text.
 * Footer: [Cancel] [Delete & Downgrade]
 *
 * DOM-verified 2026-06-11 against DOM Files/multi-group-downgrade-confirmation-modal.html.
 * NOTE: the confirm button's accessible name is its aria-label "Delete and Downgrade"
 * ("and", not "&") — see UI_CONSTANTS.PLAN_BILLING.MULTI_DOWNGRADE.CONFIRM_BUTTON.
 */
export class MultiGroupDowngradeConfirmationModal extends BasePage {
    private readonly modal: Locator;
    private readonly title: Locator;
    private readonly deleteAndDowngradeButton: Locator;
    private readonly cancelButton: Locator;
    private readonly successToast: Locator;

    constructor(page: Page) {
        super(page);
        const MD = UI_CONSTANTS.PLAN_BILLING.MULTI_DOWNGRADE;

        this.modal = page.locator('section.chakra-modal__content[role="dialog"]');
        // "Delete this N Groups Permanently?" — count is dynamic, anchor on the suffix.
        this.title = this.modal.getByText(new RegExp(`Delete this \\d+ Groups? ${MD.CONFIRM_MODAL_SUFFIX}`, 'i'));
        this.deleteAndDowngradeButton = this.modal.getByRole('button', { name: MD.CONFIRM_BUTTON, exact: true });
        this.cancelButton = this.modal.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.CANCEL_BUTTON, exact: true });
        // Toast renders in a Chakra portal outside the modal — best-effort success signal.
        this.successToast = page.getByText(MESSAGES.PLAN_BILLING.MULTI_GROUP_DOWNGRADE_SUCCESS);
    }

    async verifyVisible(): Promise<void> {
        Logger.step('Verifying Multi-Group downgrade confirmation modal content');
        await this.expectVisible(this.modal, 'Confirmation modal should be visible', 15_000);
        await this.expectVisible(this.title, '"Delete this N Groups Permanently?" title should be visible', 10_000);
        await expect(this.modal.getByText(new RegExp(UI_CONSTANTS.PLAN_BILLING.POLICY_TEXT, 'i'))).toBeVisible({ timeout: 10_000 });
        await this.expectVisible(this.deleteAndDowngradeButton, '"Delete & Downgrade" button should be visible', 10_000);
        Logger.success('Confirmation modal verified');
    }

    /**
     * Verifies the modal lists exactly the groups the user selected for deletion.
     */
    async verifySelectedGroupsListed(groupNames: string[]): Promise<void> {
        Logger.assertion(`Confirmation modal lists the ${groupNames.length} selected group(s)`);
        for (const name of groupNames) {
            await this.expectVisible(
                this.modal.getByText(name, { exact: true }),
                `Selected group "${name}" should be listed in the confirmation modal`,
                10_000
            );
        }
    }

    async clickDeleteAndDowngrade(): Promise<void> {
        Logger.step('Clicking "Delete & Downgrade" — confirming Multi-Group downgrade');
        await this.click(this.deleteAndDowngradeButton);
        // Success signal: the modal closes once the downgrade request is accepted.
        await expect(this.modal).not.toBeVisible({ timeout: 30_000 });
        Logger.success('Downgrade confirmed — modal dismissed');
    }

    /**
     * Best-effort success-toast check (task: "validate toast if available").
     * Non-fatal — the authoritative success check is the plan/billing + group-removal state.
     */
    async verifySuccessToastIfPresent(): Promise<void> {
        const visible = await this.successToast.first().isVisible().catch(() => false);
        if (visible) {
            Logger.success('Downgrade success toast observed');
        } else {
            Logger.info('No downgrade success toast observed (may have auto-dismissed) — relying on plan/billing verification');
        }
    }

    async clickCancel(): Promise<void> {
        Logger.step('Clicking Cancel on the downgrade confirmation modal');
        await this.click(this.cancelButton);
        await expect(this.modal).not.toBeVisible({ timeout: 10_000 });
    }
}
