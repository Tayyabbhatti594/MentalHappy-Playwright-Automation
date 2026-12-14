import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';
import { ROUTE_PATHS } from '../../../config/urls';
import { Logger } from '../../utils/Logger';

export class DowngradeConfirmationModal extends BasePage {
    private readonly modal: Locator;
    private readonly deleteAndDowngradeButton: Locator;
    private readonly cancelButton: Locator;

    constructor(page: Page) {
        super(page);
        this.modal = page.locator('section.chakra-modal__content[role="dialog"]');
        this.deleteAndDowngradeButton = this.modal.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_BUTTON, exact: true });
        this.cancelButton = this.modal.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.CANCEL_BUTTON, exact: true });
    }

    async verifyVisible(): Promise<void> {
        Logger.step('Verifying downgrade confirmation modal content');
        await this.expectVisible(this.modal, 'Downgrade confirmation modal should be visible', 15_000);
        await expect(this.page.getByText(new RegExp(UI_CONSTANTS.PLAN_BILLING.POLICY_TEXT, 'i'))).toBeVisible({ timeout: 10_000 });
        await this.expectVisible(this.deleteAndDowngradeButton, 'Delete & Downgrade button should be visible', 10_000);
        Logger.success('Downgrade confirmation modal verified');
    }

    async clickDeleteAndDowngrade(): Promise<void> {
        Logger.step('Clicking Downgrade — confirming plan downgrade');
        await this.click(this.deleteAndDowngradeButton);
        await this.page.waitForURL(url => url.pathname.includes(ROUTE_PATHS.PROFILE_PLAN_BILLING), { timeout: 30_000 });
        Logger.success('Downgrade confirmed — landed on Plan & Billing page');
    }

    async clickCancel(): Promise<void> {
        Logger.step('Clicking Cancel on downgrade confirmation modal');
        await this.click(this.cancelButton);
        await expect(this.modal).not.toBeVisible({ timeout: 10_000 });
        Logger.success('Modal dismissed via Cancel');
    }
}
