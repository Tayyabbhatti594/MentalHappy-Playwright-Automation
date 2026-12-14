import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';
import { Logger } from '../../utils/Logger';

/**
 * GroupDetailsPage
 * ----------------
 * Represents the main dashboard/view of a specific group.
 * Accessible after group creation or selection from My Groups.
 */
export class GroupDetailsPage extends BasePage {
    private readonly sessionsTab: Locator;
    private readonly conversationsTab: Locator;
    private readonly membersTab: Locator;
    private readonly settingsTab: Locator;
    
    // Sessions View
    private readonly scheduleSessionBtn: Locator;
    private readonly sessionCards: Locator;

    // Chat / Conversation View
    private readonly chatActionMenuBtn: Locator;
    private readonly scheduleSessionMenuItem: Locator;

    // Session Interaction
    private readonly joinGroupCTA: Locator;

    // Listing-group reactivation (Multi-Group plan)
    private readonly upgradeToActiveGroupBtn: Locator;

    constructor(page: Page) {
        super(page);

        // Main Tabs — group nav uses role="tab" inside a tablist, not role="button"
        this.sessionsTab = page.getByRole('tab', { name: /Sessions/i });
        this.conversationsTab = page.getByRole('tab', { name: /Conversations/i });
        this.membersTab = page.getByRole('tab', { name: /Members/i });
        this.settingsTab = page.getByRole('tab', { name: /Settings/i });

        // Sessions Tab Content
        this.scheduleSessionBtn = page.getByRole('button', { name: /Schedule a Session/i });
        this.sessionCards = page.locator('div.css-e4xv3s'); // Based on provided DOM snippet

        // Chat View
        this.chatActionMenuBtn = page.getByLabel(/Chat box action menu/i);
        this.scheduleSessionMenuItem = page.getByRole('menuitem', { name: /Schedule a session/i });

        // Session & Joining
        this.joinGroupCTA = page.getByRole('button', { name: /Join Group/i });

        // A downgraded (Listing) group's leader-space page shows this CTA to reactivate it.
        // DOM-verified 2026-06-11 (DOM Files/_explore-listing-group.html capture).
        this.upgradeToActiveGroupBtn = page.getByRole('button', {
            name: UI_CONSTANTS.PLAN_BILLING.UPGRADE_TO_ACTIVE_GROUP,
            exact: true,
        });
    }

    async clickSessionsTab() {
        Logger.step('Navigating to Sessions tab');
        await this.click(this.sessionsTab);
        await expect(this.scheduleSessionBtn).toBeVisible({ timeout: 10_000 });
        Logger.success('Sessions tab active');
    }

    async clickScheduleSession() {
        Logger.step('Opening Schedule Session modal');
        
        // Wait for Loading spinner to disappear to avoid click interception
        await this.page.locator('span:has-text("Loading...")').waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});

        await this.robustClick(this.scheduleSessionBtn);

        // Wait and check if ANY modal is opening. If not, try again after a short delay
        // This solves issues where the SPA drops the first click during hydration/rendering
        const anyModal = this.page.locator('.chakra-modal__content, [role="dialog"]').last();
        try {
            await anyModal.waitFor({ state: 'visible', timeout: 5000 });
        } catch {
            Logger.warn('No modal visible after 5s, retrying Schedule a Session click...');
            // Force click as ultimate fallback
            await this.scheduleSessionBtn.click({ force: true });
        }
    }

    async openScheduleSessionFromChat() {
        Logger.step('Opening Schedule Session via Chat Menu');
        await this.click(this.conversationsTab);
        await this.click(this.chatActionMenuBtn);
        await this.click(this.scheduleSessionMenuItem);
    }

    async verifySessionExists(title: string) {
        Logger.assertion(`Verifying session exists: ${title}`);
        const sessionCard = this.sessionCards.filter({ hasText: title }).first();
        await expect(sessionCard).toBeVisible({ timeout: 15_000 });
        Logger.success('Session found in list');
    }

    async verifyPageLoaded(groupName: string) {
        Logger.step(`Verifying Group Details page loaded for: ${groupName}`);
        await expect(this.page.getByText(groupName).first()).toBeVisible({ timeout: 20_000 });
        await expect(this.page.locator('text=/Settings|Members|Conversation/i').first()).toBeVisible({ timeout: 15_000 });
        Logger.success('Group Details page verified');
    }

    async waitForGroupPageLoad(): Promise<void> {
        Logger.step('Waiting for group page to load after payment redirect');
        // Exclude subscribe — the checkout URL also contains /groups/ and would match prematurely
        await this.page.waitForURL(
            url => /\/groups\//.test(url.pathname) && !/subscribe/.test(url.pathname),
            { timeout: 60_000 }
        );
        Logger.success('Group page loaded');
    }

    async dismissSuccessModalIfVisible(): Promise<void> {
        Logger.step('Checking for post-join success modal');
        const modal = this.page.locator('dialog, .chakra-modal__content, section[role="dialog"]');
        if (await modal.isVisible({ timeout: 10_000 }).catch(() => false)) {
            const dismissBtn = this.page.getByRole('button', { name: /do this later|close|got it|continue|finish/i }).first();
            if (await dismissBtn.isVisible().catch(() => false)) {
                await dismissBtn.click({ force: true });
            }
        }
        Logger.success('Success modal handled');
    }

    async verifyConversationsTabVisible(): Promise<void> {
        Logger.step('Verifying Conversations tab is visible');
        await expect(this.conversationsTab).toBeVisible({ timeout: 20_000 });
        Logger.success('Conversations tab visible — membership access confirmed');
    }

    async clickConversationsTab(): Promise<void> {
        Logger.step('Clicking Conversations tab');
        await expect(this.conversationsTab).toBeVisible({ timeout: 20_000 });
        await this.click(this.conversationsTab);
        Logger.success('Conversations tab clicked');
    }

    async clickJoinGroupCTA(): Promise<void> {
        Logger.step('Clicking Join Group CTA');
        await this.robustClick(this.joinGroupCTA);
    }

    /**
     * Reactivates a downgraded (Listing) group from its leader-space page via the
     * "Upgrade to Active Group" CTA. On a Multi-Group ($49) plan this is in-place and
     * FREE — no Stripe checkout — because the plan already covers the active-group slot.
     * Reactivation is confirmed by the CTA disappearing once the group is Active again.
     */
    async reactivateListingGroup(): Promise<void> {
        Logger.step('Reactivating Listing group via "Upgrade to Active Group" (no payment on Multi-Group plan)');
        await this.click(this.upgradeToActiveGroupBtn);
        await expect(this.upgradeToActiveGroupBtn).toBeHidden({ timeout: 15_000 });
        Logger.success('Group reactivated — "Upgrade to Active Group" CTA no longer shown');
    }

    /**
     * A member sees a scheduled session as an announcement card in the
     * Conversations feed (heading = session title, with "Register for session"
     * and "View session details" CTAs) — not in the leader-only Sessions tab.
     */
    private sessionFeedCard(sessionTitle: string): Locator {
        return this.page
            .locator('div')
            .filter({ has: this.page.getByRole('heading', { name: sessionTitle }) })
            .filter({ has: this.page.getByRole('button', { name: /Register for session/i }) })
            .last();
    }

    async verifySessionInConversation(sessionTitle: string): Promise<void> {
        Logger.assertion(`Verifying session announcement in conversation: ${sessionTitle}`);
        await expect(this.page.getByRole('heading', { name: sessionTitle }))
            .toBeVisible({ timeout: 15_000 });
        Logger.success('Session announcement found in conversation');
    }

    async registerForSession(sessionTitle: string): Promise<void> {
        Logger.step(`Registering for session: ${sessionTitle}`);
        const registerBtn = this.sessionFeedCard(sessionTitle)
            .getByRole('button', { name: /Register for session/i });
        await expect(registerBtn).toBeVisible({ timeout: 15_000 });
        await this.robustClick(registerBtn);
        Logger.success('Register for session clicked');
    }

    async verifySessionRegistrationSucceeded(sessionTitle: string): Promise<void> {
        Logger.assertion(`Verifying session registration confirmed: ${sessionTitle}`);
        // After clicking "Register for session", the button transitions to a disabled/greyed state.
        // It stays visible in the DOM but becomes non-interactive — the app signals successful
        // registration by disabling the button, not removing it.
        // DOM-verified 2026-06-03: accessible name stays "Register for session" post-click.
        await expect(
            this.page.getByRole('button', { name: 'Register for session', exact: true })
        ).toBeDisabled({ timeout: 10_000 });
        Logger.success('Session registration confirmed — Register button is now disabled');
    }
}
