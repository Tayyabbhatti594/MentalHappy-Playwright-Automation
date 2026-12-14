import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';
import { Logger } from '../../utils/Logger';

/**
 * MultiGroupDowngradeSelectionPage
 * --------------------------------
 * Group-selection page reached when a Multi-Group ($49) leader clicks
 * "Downgrade" on the Active Group ($19) card.
 *
 * Layout:
 *   - Left  : "Downgrade to 1 Active Group Plan ($19/month)" + warning/consequence bullets.
 *   - Right : "Select N Groups to Delete" — one card per owned group (name + status + checkbox).
 *   - Footer: [Cancel] [Delete & Downgrade N Groups]  ← stays disabled until exactly N are selected.
 *
 * DOM-verified 2026-06-11 against DOM Files/downgrade-multi-group-selection-page.html
 * (3 native checkboxes, action-button aria-label "Delete & Downgrade N Groups",
 *  "Select N Groups to Delete" heading, and the consequence warnings).
 */
export class MultiGroupDowngradeSelectionPage extends BasePage {
    private readonly pageHeading: Locator;
    private readonly selectGroupsHeading: Locator;
    private readonly actionButton: Locator;
    private readonly cancelButton: Locator;
    private readonly groupCheckboxes: Locator;

    constructor(page: Page) {
        super(page);
        const MD = UI_CONSTANTS.PLAN_BILLING.MULTI_DOWNGRADE;

        this.pageHeading = page.getByText(new RegExp(MD.ACTIVE_PLAN_HEADING, 'i'));
        // "Select N Groups to Delete" — the count is dynamic, so anchor on the suffix.
        this.selectGroupsHeading = page.getByText(new RegExp(`Select\\s+\\d+\\s+${MD.SELECT_GROUPS_SUFFIX}`, 'i'));
        // "Delete & Downgrade N Groups" — anchor on the prefix (count is dynamic).
        this.actionButton = page.getByRole('button', { name: new RegExp(`${MD.ACTION_BUTTON_PREFIX}\\s+\\d+\\s+Groups?`, 'i') });
        this.cancelButton = page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.CANCEL_BUTTON, exact: true });
        this.groupCheckboxes = page.getByRole('checkbox');
    }

    async verifyPageLoaded(): Promise<void> {
        Logger.step('Verifying Multi-Group downgrade selection page loaded');
        await this.expectVisible(this.pageHeading, '"Downgrade to 1 Active Group Plan" heading should be visible', 20_000);
        await this.expectVisible(this.selectGroupsHeading, '"Select N Groups to Delete" heading should be visible', 15_000);
        await this.expectVisible(this.actionButton, '"Delete & Downgrade N Groups" button should be visible', 10_000);
        Logger.success('Multi-Group downgrade selection page verified');
    }

    /**
     * Verifies the left-panel consequence warnings are visible.
     */
    async verifyWarningBulletsVisible(): Promise<void> {
        Logger.assertion('Downgrade consequence warnings are visible');
        await this.expectVisible(
            this.page.getByText(/you must choose \d+ groups? to be permanently deleted/i),
            'Warning title "you must choose N groups to be permanently deleted" expected'
        );
        await this.expectVisible(
            this.page.getByText(/This action cannot be undone/i),
            '"This action cannot be undone" warning expected'
        );
    }

    /**
     * Reads the required number of groups to delete from the "Select N Groups to Delete" heading.
     */
    async getRequiredCount(): Promise<number> {
        const text = (await this.selectGroupsHeading.innerText()).trim();
        const match = text.match(/Select\s+(\d+)\s+/i);
        const count = match ? parseInt(match[1], 10) : 0;
        Logger.info(`Required groups to delete: ${count}`);
        return count;
    }

    /**
     * Resolves the group name rendered inside a given checkbox's row card.
     */
    private async rowName(checkbox: Locator): Promise<string> {
        // Walk up to the nearest card container, then read its visible text and drop the status line.
        const row = checkbox.locator('xpath=ancestor::div[contains(@class,"chakra-stack")][1]');
        const text = (await row.innerText()).trim();
        const statuses: string[] = [
            UI_CONSTANTS.PLAN_BILLING.GROUP_STATUS_ACTIVE,
            UI_CONSTANTS.PLAN_BILLING.GROUP_STATUS_LISTING,
            UI_CONSTANTS.PLAN_BILLING.GROUP_STATUS_PAUSED,
        ];
        const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
        return lines.find(l => !statuses.includes(l)) ?? lines[0] ?? '';
    }

    /**
     * Selects the first `count` selectable groups and returns their names (in selection order).
     */
    async selectGroups(count: number): Promise<string[]> {
        Logger.step(`Selecting ${count} group(s) for deletion`);
        const selected: string[] = [];
        for (let i = 0; i < count; i++) {
            const checkbox = this.groupCheckboxes.nth(i);
            const name = await this.rowName(checkbox);
            // force: bypasses Chakra's visually-hidden native input actionability check.
            await checkbox.check({ force: true });
            selected.push(name);
            Logger.info(`Selected group: ${name}`);
        }
        Logger.success(`Selected ${count} group(s): ${selected.join(', ')}`);
        return selected;
    }

    /** Checks/unchecks the nth group checkbox (used to assert the action toggles enabled/disabled). */
    async setGroupChecked(index: number, checked: boolean): Promise<void> {
        Logger.step(`${checked ? 'Selecting' : 'Unselecting'} group checkbox #${index}`);
        // force: bypasses Chakra's visually-hidden native input actionability check.
        await this.groupCheckboxes.nth(index).setChecked(checked, { force: true });
    }

    async verifyActionDisabled(): Promise<void> {
        Logger.assertion('"Delete & Downgrade" action is disabled (insufficient selection)');
        await expect(this.actionButton, 'Action should be disabled until the required groups are selected').toBeDisabled({ timeout: 10_000 });
    }

    async verifyActionEnabled(): Promise<void> {
        Logger.assertion('"Delete & Downgrade" action is enabled (required selection met)');
        await expect(this.actionButton, 'Action should be enabled once the required groups are selected').toBeEnabled({ timeout: 10_000 });
    }

    async clickDeleteAndDowngrade(): Promise<void> {
        Logger.step('Clicking "Delete & Downgrade N Groups" — expecting confirmation modal');
        await this.click(this.actionButton);
        Logger.success('"Delete & Downgrade" clicked — expecting confirmation modal');
    }

    async clickCancel(): Promise<void> {
        Logger.step('Clicking Cancel on the group-selection page');
        await this.click(this.cancelButton);
    }
}
