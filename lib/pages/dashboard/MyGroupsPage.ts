// src/pages/dashboard/MyGroupsPage.ts
import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { Logger } from '../../utils/Logger';
import { ROUTES } from '../../../config/urls';
import { ChatPage } from '../chat/ChatPage';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';

/**
 * Result returned when searching for an inactive group
 */
export type InactiveGroupResult =
  | { status: 'FOUND'; groupName: string }
  | { status: 'NOT_FOUND' };

export class MyGroupsPage extends BasePage {
  private readonly groupCards: Locator;

  constructor(page: Page) {
    super(page);
    // Cards render with role="group" — data-testid="group-card" was removed by dev
    this.groupCards = page.getByRole('group');
  }

  /**
   * Opens a specific group and determines whether Create Session is supported.
   */
  async openSavedGroupSupportingCreateSession(targetGroupName: string): Promise<boolean> {
    Logger.step(
      `Searching for group to create session: ${targetGroupName}`
    );

    await this.openMyGroups(true);

    const count = await this.groupCards.count();
    Logger.info(`Total groups detected: ${count}`);

    for (let i = 0; i < count; i++) {
      const card = this.groupCards.nth(i);

      if (!(await card.isVisible().catch(() => false))) continue;

      const snapshot = (await card.innerText().catch(() => '')).trim();

      // Continue until the saved group is found
      if (!snapshot.includes(targetGroupName)) continue;

      Logger.success(`Group matched: ${targetGroupName}`);

      // Inactive groups cannot create sessions
      if (
        await card
          .getByText(new RegExp(UI_CONSTANTS.GROUPS.STATUS.ACTIVATE, 'i'))
          .isVisible()
          .catch(() => false)
      ) {
        Logger.warn(
          'Group is inactive and does not support Create Session'
        );
        return false;
      }

      // Interest-only groups cannot create sessions
      if (
        await card
          .getByText(new RegExp(UI_CONSTANTS.GROUPS.STATUS.INTERESTED, 'i'))
          .isVisible()
          .catch(() => false)
      ) {
        Logger.warn(
          'Group is interest-only and does not support Create Session'
        );
        return false;
      }

      // Paid groups cannot create sessions
      const isPaidGroup = await card
        .locator('svg circle + line + line')
        .isVisible()
        .catch(() => false);

      if (isPaidGroup) {
        Logger.warn('Target group is paid and does not support Create Session');
        return false;
      }

      Logger.step('Opening target group chat');
      const chatPage = new ChatPage(this.page);

      await card.scrollIntoViewIfNeeded();
      await card.click();

      const opened = await chatPage.openCreateSessionFromChatMenu(targetGroupName);

      if (opened) {
        Logger.success(
          'Create Session modal successfully opened for target group'
        );
        return true;
      }

      Logger.warn('Target group does not expose Create Session action');
      return false;
    }

    Logger.warn('Target group was not found in My Groups listing');
    return false;
  }

  /**
   * Navigates to My Groups page and waits for group cards to load.
   */
  async openMyGroups(initial = false): Promise<void> {
    Logger.step('Navigating to My Groups page');

    await this.page.goto(ROUTES.myGroup(), {
      waitUntil: 'domcontentloaded',
    });

    if (initial) {
      Logger.step('Waiting for My Groups page content');
      // Filter bar is now a tablist — elements have role="tab", not role="button"
      const allGroupsFilter = this.page.getByRole('tab', {
        name: UI_CONSTANTS.GROUPS.FILTERS.ALL_GROUPS,
        exact: true,
      });

      await allGroupsFilter.waitFor({ state: 'visible', timeout: 30_000 });
    }

    await this.page.waitForTimeout(500);
  }

  /**
   * Clicks on the Joined Groups tab.
   */
  async clickFilter(filterName: string): Promise<void> {
    Logger.step(`Clicking filter: ${filterName}`);
    const tab = this.page.getByRole('tab', { name: filterName, exact: true });
    await this.click(tab);
    Logger.success(`Filter "${filterName}" clicked`);
  }

  async verifyAllFiltersVisible(): Promise<void> {
    Logger.step('Verifying all filter tabs are visible');
    const filters = Object.values(UI_CONSTANTS.GROUPS.FILTERS);
    for (const label of filters) {
      await this.page
        .getByRole('tab', { name: label, exact: true })
        .waitFor({ state: 'visible', timeout: 10_000 });
    }
    Logger.success('All filter tabs confirmed visible');
  }

  async verifyConnectStripeBannerVisible(): Promise<void> {
    Logger.step('Verifying Connect Stripe banner is visible');
    await expect(
      this.page.getByText(UI_CONSTANTS.GROUPS.EMPTY_STATES.ALL_GROUPS.CONNECT_STRIPE)
    ).toBeVisible({ timeout: 15_000 });
    Logger.success('Connect Stripe banner confirmed');
  }

  async verifyMostRequestedVisible(): Promise<void> {
    Logger.step('Verifying Most Requested Groups section is visible');
    await expect(
      this.page.getByText(UI_CONSTANTS.GROUPS.EMPTY_STATES.ALL_GROUPS.MOST_REQUESTED)
    ).toBeVisible({ timeout: 15_000 });
    Logger.success('Most Requested Groups section confirmed');
  }

  async verifySubmitRequestButtonVisible(): Promise<void> {
    Logger.step('Verifying Submit your request button is visible');
    await expect(
      this.page.getByRole('button', { name: UI_CONSTANTS.GROUPS.EMPTY_STATES.ALL_GROUPS.SUBMIT_REQUEST })
    ).toBeVisible({ timeout: 15_000 });
    Logger.success('Submit your request button confirmed');
  }

  async verifyEmptyStateVisible(): Promise<void> {
    Logger.step('Verifying empty state content');
    const { CONNECT_STRIPE, MOST_REQUESTED, SUBMIT_REQUEST } =
      UI_CONSTANTS.GROUPS.EMPTY_STATES.ALL_GROUPS;

    await this.page
      .getByText(CONNECT_STRIPE)
      .waitFor({ state: 'visible', timeout: 15_000 });

    await this.page
      .getByText(MOST_REQUESTED)
      .waitFor({ state: 'visible', timeout: 15_000 });

    await this.page
      .getByRole('button', { name: SUBMIT_REQUEST })
      .waitFor({ state: 'visible', timeout: 15_000 });

    Logger.success('Empty state verified: Connect Stripe + Most Requested Groups + Submit request button');
  }

  async verifyJoinedTabLoaded(): Promise<void> {
    Logger.step('Verifying member Joined tab loaded');
    await expect(
      this.page.getByText(UI_CONSTANTS.GROUPS.EMPTY_STATE).or(this.groupCards.first())
    ).toBeVisible({ timeout: 15_000 });
    Logger.success('Member Joined tab confirmed loaded');
  }

  async verifyGroupCardsVisible(): Promise<void> {
    Logger.step('Verifying at least one group card is visible');
    // After a tab switch the list re-renders through three phases: the previous
    // tab's stale card, an empty remount window, then the new tab's real cards.
    // A single waitFor+count can land in the empty window and read 0, so poll the
    // count until it settles above zero instead of sampling once.
    await expect.poll(() => this.groupCards.count(), { timeout: 15_000 }).toBeGreaterThan(0);
    const count = await this.groupCards.count();
    Logger.success(`${count} group card(s) confirmed visible`);
  }

  async verifyEachCardHasNameAndImage(): Promise<void> {
    Logger.step('Verifying each group card has a name and cover image');
    const count = await this.groupCards.count();
    for (let i = 0; i < count; i++) {
      const card = this.groupCards.nth(i);
      await expect(card.locator('img').first()).toBeVisible();
      const name = card.locator('p').first();
      const text = await name.textContent();
      expect(text?.trim().length).toBeGreaterThan(0);
    }
    Logger.success(`All ${count} card(s) have name and cover image`);
  }

  async verifyFollowingCardsHaveRemoveInterest(): Promise<void> {
    Logger.step('Verifying Following cards have Remove interest action');
    await this.groupCards.first().waitFor({ state: 'visible', timeout: 15_000 });
    await expect(
      this.page.locator('[aria-label="Remove interest"]').first()
    ).toBeVisible({ timeout: 10_000 });
    Logger.success('Remove interest action confirmed in Following cards');
  }

  async clickJoinedGroupsTab(): Promise<void> {
    Logger.step('Clicking Joined filter');
    const tab = this.page.getByRole('tab', {
      name: UI_CONSTANTS.GROUPS.FILTERS.JOINED,
      exact: true,
    });

    if (await tab.isVisible()) {
      await this.click(tab);
      Logger.success('Joined filter clicked');
    } else {
      Logger.info('Joined filter not found. Skipping.');
    }
  }

  /**
   * Verifies that none of the given group names appear in the My Groups listing.
   * Used after a destructive flow (e.g. plan downgrade that deletes groups) to
   * confirm removal. Reuses openMyGroups() for navigation + content wait.
   */
  async verifyGroupsAbsent(groupNames: string[]): Promise<void> {
    Logger.step(`Verifying ${groupNames.length} group(s) are absent from My Groups`);
    await this.openMyGroups(true);
    for (const name of groupNames) {
      await expect(
        this.page.getByText(name, { exact: true }),
        `Deleted group "${name}" should no longer appear in My Groups`
      ).not.toBeVisible({ timeout: 10_000 });
    }
    Logger.success('Confirmed: selected group(s) removed from My Groups');
  }

  /**
   * Clicks on a group card identifying it by name.
   */
  async clickGroupName(groupName: string): Promise<void> {
    Logger.step(`Clicking on group: ${groupName}`);
    const targetGroup = this.groupCards.filter({ hasText: groupName }).first();
    await this.click(targetGroup);
    Logger.success(`Group "${groupName}" clicked`);
  }

  /**
   * Attempts to activate a priority inactive group first.
   * Falls back to scanning all inactive groups if needed.
   */
  async openPriorityInactiveGroupAndRedirectToPayment(
    priorityGroupName: string
  ): Promise<InactiveGroupResult> {
    await this.openMyGroups(true);

    const visitedGroups = new Set<string>();
    const MAX_ATTEMPTS = 15;
    let priorityGroupHandled = false;

    // --------------------------------------------------
    // Phase 1: Priority group scan (Optimized)
    // --------------------------------------------------
    Logger.step(`Priority scan initiated for group: ${priorityGroupName}`);

    const card = this.groupCards.filter({ hasText: priorityGroupName }).first();

    if (await card.isVisible({ timeout: 10_000 }).catch(() => false)) {
      const snapshot = (await card.innerText().catch(() => '')).trim();
      priorityGroupHandled = true;
      visitedGroups.add(snapshot);

      Logger.success(`Priority group found: ${snapshot}`);

      const isInactive = await card
        .getByText(new RegExp(UI_CONSTANTS.GROUPS.STATUS.ACTIVATE, 'i'))
        .isVisible()
        .catch(() => false);

      if (isInactive) {
        Logger.success('Priority group is inactive, opening activation flow');
        await card.scrollIntoViewIfNeeded();
        await card.click();

        const activated = await Promise.race([
          this.page
            .locator('#payment-element')
            .waitFor({ state: 'visible', timeout: 15_000 })
            .then(() => true)
            .catch(() => false),

          this.page
            .getByRole('button', { name: new RegExp(UI_CONSTANTS.GROUPS.BUTTONS.PAY_AND_ACTIVATE, 'i') })
            .waitFor({ state: 'visible', timeout: 15_000 })
            .then(() => true)
            .catch(() => false),

          this.page
            .waitForURL(/activate|subscription|payment/i, { timeout: 15_000 })
            .then(() => true)
            .catch(() => false),
        ]);

        if (activated) {
          Logger.success('Activation or payment page detected for priority group');
          return { status: 'FOUND', groupName: snapshot };
        }

        Logger.warn('Priority group selected but activation or payment UI was not detected');
        return { status: 'NOT_FOUND' };
      } else {
        Logger.info('Priority group is already active');
      }
    }

    if (!priorityGroupHandled) {
      Logger.info('Priority group not found, proceeding with fallback scan');
    }

    // --------------------------------------------------
    // Phase 2: Fallback scan using original logic
    // --------------------------------------------------
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const count = await this.groupCards.count();
      Logger.info(`Scan ${attempt + 1}: ${count} groups available`);

      let progressed = false;

      for (let i = 0; i < count; i++) {
        const card = this.groupCards.nth(i);

        if (!(await card.isVisible().catch(() => false))) continue;

        const snapshot = (await card.innerText().catch(() => '')).trim();
        if (!snapshot || visitedGroups.has(snapshot)) continue;

        visitedGroups.add(snapshot);
        progressed = true;

        const isInactive = await card
          .getByText(new RegExp(UI_CONSTANTS.GROUPS.STATUS.ACTIVATE, 'i'))
          .isVisible()
          .catch(() => false);

        if (!isInactive) {
          continue;
        }

        Logger.success(`Inactive group found during fallback scan: ${snapshot}`);

        await card.scrollIntoViewIfNeeded();
        await card.click();

        const activated = await Promise.race([
          this.page
            .locator('#payment-element')
            .waitFor({ state: 'visible', timeout: 15_000 })
            .then(() => true)
            .catch(() => false),

          this.page
            .getByRole('button', { name: new RegExp(UI_CONSTANTS.GROUPS.BUTTONS.PAY_AND_ACTIVATE, 'i') })
            .waitFor({ state: 'visible', timeout: 15_000 })
            .then(() => true)
            .catch(() => false),

          this.page
            .waitForURL(/activate|subscription|payment/i, { timeout: 15_000 })
            .then(() => true)
            .catch(() => false),
        ]);

        if (activated) {
          Logger.success('Activation or payment page detected');
          return { status: 'FOUND', groupName: snapshot };
        }

        Logger.warn(
          'Inactive group selected but activation or payment UI was not detected'
        );
        return { status: 'NOT_FOUND' };
      }

      if (!progressed) {
        Logger.warn('No additional inactive groups left to evaluate');
        break;
      }
    }

    Logger.warn('No inactive group found for activation');
    return { status: 'NOT_FOUND' };
  }
}
