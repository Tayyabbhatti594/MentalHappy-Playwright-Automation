import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';
import { Logger } from '../../utils/Logger';

export class DowngradeConfirmationPage extends BasePage {
    private readonly pageHeading: Locator;
    private readonly downgradeButton: Locator;
    private readonly cancelButton: Locator;

    constructor(page: Page) {
        super(page);
        this.pageHeading = page.getByText(UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_PAGE_HEADING);
        this.downgradeButton = page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_BUTTON, exact: true });
        this.cancelButton = page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.CANCEL_BUTTON, exact: true });
    }

    async verifyPageLoaded(): Promise<void> {
        Logger.step('Verifying Downgrade Confirmation page loaded');
        await this.expectVisible(this.pageHeading, 'Downgrade page heading should be visible', 20_000);
        await this.expectVisible(this.downgradeButton, 'Downgrade button should be visible', 10_000);
        Logger.success('Downgrade Confirmation page verified');
    }

    async clickDowngrade(): Promise<void> {
        Logger.step('Clicking Downgrade — expecting confirmation popup');
        await this.click(this.downgradeButton);
        Logger.success('Downgrade button clicked');
    }

    async clickCancel(): Promise<void> {
        Logger.step('Clicking Cancel on Downgrade Confirmation page');
        await this.click(this.cancelButton);
        Logger.success('Downgrade cancelled');
    }

    async verifyConsequencesBulletVisible(): Promise<void> {
        Logger.step('Verifying downgrade consequence bullets are visible');
        await expect(this.page.getByText(/All upcoming sessions will be canceled/i)).toBeVisible({ timeout: 10_000 });
        await expect(this.page.getByText(/You will stop collecting payments/i)).toBeVisible({ timeout: 10_000 });
        Logger.success('Downgrade consequence bullets verified');
    }
}
