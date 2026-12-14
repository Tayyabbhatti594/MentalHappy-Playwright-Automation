import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { ROUTES, URLS } from '../../../config/urls';
import { Logger } from '../../utils/Logger';
import { Wait } from '../../utils/Wait';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';
import { MESSAGES } from '../../data/constants/messages';

export class DashboardPage extends BasePage {
  private readonly startGroupLink: Locator;
  private readonly findSupportGroupButton: Locator;
  private readonly searchSupportGroupsInput: Locator;
  private readonly noGroupsMessage: Locator;
  private readonly groupSidePanel: Locator;

    constructor(page: Page) {
    super(page);
    this.startGroupLink = page.getByRole('button', { name: UI_CONSTANTS.DASHBOARD.START_GROUP_LINK });
    // In the new DOM, Explore Groups is a link in the sidebar, not a standalone button
    this.findSupportGroupButton = page.getByRole('link', { name: UI_CONSTANTS.DASHBOARD.FIND_SUPPORT_GROUP_BUTTON });
    this.searchSupportGroupsInput = page.getByPlaceholder(UI_CONSTANTS.DASHBOARD.SEARCH_PLACEHOLDER);
    this.noGroupsMessage = page.getByText(MESSAGES.DASHBOARD.NO_GROUPS);
    this.groupSidePanel = page.locator('.chakra-slide[role="dialog"]');
  }

  async open(): Promise<void> {
    Logger.step('Opening dashboard');
    await this.page.goto(ROUTES.dashboard());
  }

  // DO NOT REMOVE — AUTH DEPENDENCY
  async verifyDashboardLoaded(): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(`${URLS.DASHBOARD}/?$`));
    await Wait.forVisible(this.findSupportGroupButton, 30_000);
    Logger.success('Login successful and dashboard loaded');
  }


  async clickStartGroup(): Promise<void> {
    Logger.step('Clicking on Start a Group');
    await Wait.forVisible(this.startGroupLink, 30_000);
    await this.startGroupLink.click();
  }

  async clickFindSupportGroup(): Promise<void> {
    Logger.step('Clicking on Find a support group');
    await Wait.forVisible(this.findSupportGroupButton, 30_000);
    await this.findSupportGroupButton.click();
  }

  async searchGroup(groupName: string): Promise<void> {
    Logger.step(`Searching for group: ${groupName}`);
    await this.stableFill(this.searchSupportGroupsInput, groupName);
    // Add a small pause for filter to apply
    await Wait.pause(this.page, 1000);
  }

  async verifyGroupFound(groupName: string): Promise<void> {
    Logger.step(`Verifying group "${groupName}" is visible in results`);
    const groupCard = this.page.getByTestId('group-card').filter({ hasText: groupName });
    await this.expectVisible(groupCard, `Group "${groupName}" should be visible`);
  }

  async verifyNoGroupsMessageHidden(): Promise<void> {
    Logger.step('Verifying empty state message is hidden');
    await expect(this.noGroupsMessage).not.toBeVisible();
  }

  async verifyGroupCardContent(groupName: string): Promise<void> {
    Logger.step(`Verifying group card content for: ${groupName}`);
    const groupCard = this.page.getByTestId('group-card').filter({ hasText: groupName }).first();
    await this.expectVisible(groupCard, `Group card "${groupName}" should be visible`);
    // Match the group-name <p> by text, not by position. The card now renders
    // a "Free to Follow" CTA badge as the first <p>, so .locator('p').first()
    // is no longer the group-name node.
    await this.expectVisible(
      groupCard.getByText(groupName, { exact: true }).first(),
      `Group name "${groupName}" should appear inside the card`
    );
    Logger.success(`Group card content verified: ${groupName}`);
  }

  async clickGroupCard(groupName: string): Promise<void> {
    Logger.step(`Clicking group card: ${groupName}`);
    const groupCard = this.page.getByTestId('group-card').filter({ hasText: groupName }).first();
    await groupCard.click();
    Logger.success(`Group card clicked: ${groupName}`);
  }

  async verifyGroupSidePanelVisible(groupName?: string, timeout = 20_000): Promise<void> {
    Logger.step('Verifying group side panel is visible');
    // When a groupName is supplied, open the panel through the resilient path so a
    // first click that lands before the Explore card has hydrated (a silent no-op)
    // is retried until the drawer actually mounts.
    if (groupName) {
      await this.ensureSidePanelOpen(groupName, timeout);
    } else {
      await this.expectVisible(this.groupSidePanel, 'Group side panel should be open and stable', timeout);
    }
    Logger.success('Group side panel opened');
  }

  async verifyGroupSidePanelContent(groupName: string, timeout = 20_000): Promise<void> {
    Logger.step(`Verifying side panel content for: ${groupName}`);

    // The Chakra drawer can auto-dismiss mid-verification — a late Explore-listing
    // re-render closes it after it has opened. So the open and the content assertions
    // must be retried atomically: if the drawer vanishes between opening and reading
    // its content, re-open and re-check rather than failing the whole test.
    await expect(async () => {
      await this.ensureSidePanelOpen(groupName, 5_000);

      // Group name — scoped inside the panel to avoid false matches on the rest of the page
      await expect(
        this.groupSidePanel.getByText(groupName).first(),
        `Group name "${groupName}" not found in side panel`
      ).toBeVisible({ timeout: 3_000 });

      // Metadata section — accepts either "Description" or "About" depending on group type
      await expect(
        this.groupSidePanel.getByText(/Description|About/i).first(),
        'Side panel metadata section (Description / About) not found'
      ).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout, intervals: [500, 1000, 2000] });

    Logger.success(`Side panel content verified for: ${groupName}`);
  }

  async verifyJoinButtonVisible(groupName?: string, timeout = 20_000): Promise<void> {
    Logger.step('Verifying join CTA is visible and enabled');

    // The Chakra drawer can auto-dismiss during an idle wait, so open + CTA
    // assertions are retried atomically through the shared resilient open path.
    // If the drawer vanishes, ensureSidePanelOpen re-clicks the card and the
    // assertions re-run, instead of failing on a single lost-race click.
    await expect(async () => {
      await this.ensureSidePanelOpen(groupName, 5_000);

      const joinButton = this.groupSidePanel
        .locator('button, a, [role="button"]')
        .filter({ hasText: /Join|Interested|Get|Subscribe|Pay|Activate/i })
        .first();

      await expect(joinButton, 'Join CTA should be visible in side panel').toBeVisible({ timeout: 3_000 });
      await expect(joinButton).toBeEnabled({ timeout: 3_000 });
    }).toPass({ timeout, intervals: [500, 1000, 2000] });
    Logger.success('Join CTA verified');
  }

  async clickJoinAndWaitForPayment(groupName?: string): Promise<void> {
    Logger.step('Clicking join and waiting for payment redirect');

    await this.ensureSidePanelOpen(groupName, 10_000);

    const joinButton = this.groupSidePanel.locator('button, a').filter({ hasText: /Join|Interested|Get|Subscribe|Pay|Activate/i }).first();
    await expect(joinButton).toBeVisible({ timeout: 10_000 });
    // force: true — panel content re-renders async (pricing/membership state) causing DOM detachment during click
    await joinButton.click({ force: true });
    await this.page.waitForURL(/.*subscribe/, { timeout: 30_000 });
    Logger.success('Redirected to payment page');
  }

  // Debounced check: if the panel is visible AND still visible after a short
  // settle, trust it. Otherwise click the card to (re)open. This handles all
  // three states the serial suite produces: panel fully closed, panel
  // mid-close-animation (isVisible() can lie here), and panel stably open
  // (where clicking would be blocked by the Chakra modal backdrop).
  private async ensureSidePanelOpen(groupName: string | undefined, timeout: number): Promise<void> {
    // Retry the card click until the drawer mounts. The Explore listing finishes
    // hydrating after the card is already visible+stable, so the first click can
    // land before React wires the open handler and silently do nothing. A single
    // click (the previous behaviour) loses that race on fresh-member runs; polling
    // re-clicks until the panel is genuinely open.
    await expect(async () => {
      if (!(await this.groupSidePanel.isVisible().catch(() => false))) {
        if (groupName) {
          Logger.info(`Side panel not open — clicking card to open: ${groupName}`);
          await this.clickGroupCard(groupName);
        }
      }
      await expect(this.groupSidePanel).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout, intervals: [500, 1000, 2000] });
  }

}
