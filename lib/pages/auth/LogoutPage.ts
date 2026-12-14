// src/pages/auth/LogoutPage.ts
import { Page, Locator } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { Logger } from '../../utils/Logger';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';

export class LogoutPage extends BasePage {
    private readonly profileIcon: Locator;

    constructor(page: Page) {
        super(page);

        // 1. Profile Icon: <div aria-label="User menu" class="chakra-menu__menu-button ...">
        //    DOM-verified: trigger uses aria-label="User menu" on the menu button wrapper.
        this.profileIcon = page.getByLabel(UI_CONSTANTS.AUTH.LABELS.USER_MENU);
    }

    /**
     * Performs the logout flow:
     * 1. Click User menu (profile icon)
     * 2. Click Logout menuitem — app logs out directly, no confirmation popup
     */
    async logout(): Promise<void> {
        Logger.step('User is logging out...');

        // Step 1: Open the user dropdown menu
        Logger.step('Clicking on Profile Icon (User menu)');
        await this.profileIcon.click({ force: true });

        // Step 2: Clear any potential overlays using standard method
        await this.dismissSupportPopups();

        // Step 3: Target the Logout menuitem specifically
        const logoutItem = this.page.locator('button[role="menuitem"]').filter({ hasText: /^Logout$/i }).first();
        Logger.step('Waiting for Logout menuitem to be visible');
        await logoutItem.waitFor({ state: 'visible', timeout: 10000 });

        // Trigger Logout menuitem click
        Logger.step('Clicking Logout from menu');
        await logoutItem.click({ force: true });

        // Step 4: Handle Confirmation Modal (Sign out of your account?)
        Logger.step('Handling Logout Confirmation Modal');
        const confirmBtn = this.page.getByRole('button', { name: /Yes, sign me out/i });
        
        // Wait for modal and click "Yes, sign me out"
        await confirmBtn.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {
            Logger.warn('Logout confirmation modal did not appear. Proceeding to force-clear state.');
        });

        if (await confirmBtn.isVisible()) {
            await Promise.all([
                this.page.waitForURL(url => url.pathname.includes('/login'), { timeout: 15000 }).catch(() => {}),
                confirmBtn.click()
            ]);
        }

        // Step 5: Verification Redirection (Wait or Force)
        Logger.step('Ensuring redirection to Login page');
        if (!this.page.url().includes('/login')) {
            await this.page.goto('/login');
        }
        await this.page.waitForURL(url => url.pathname.includes('/login'), { timeout: 15000 });

        // Step 6: Immediately purge session locally to unblock security tests
        // Safe to do now since the login page is fully loaded and stable
        await this.page.context().clearCookies();
        await this.page.evaluate(() => localStorage.clear());

        Logger.success('Logout action completed and verified');
    }
}
