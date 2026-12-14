import { test, expect } from '../../../lib/fixtures/index';
import { ThirdPartyChatWidget } from '../../../lib/pages/chat/ThirdPartyChatWidget';
import { ROLES } from '../../../lib/data/constants/roles';
import { ROUTES } from '../../../config/urls';
import { Logger } from '../../../lib/utils/Logger';

test.describe.serial('Support Chat Widget', { tag: ['@regression', '@leader', '@member', '@third-party-chat-widget'] }, () => {

  test('Verify chat button is visible before login', async ({ page }) => {
    const chat = new ThirdPartyChatWidget(page);

    Logger.step('Opening the login page');
    await page.goto(ROUTES.login(), { waitUntil: 'domcontentloaded' });

    // Wait for the chat button to appear — Gleap loads asynchronously
    await expect.poll(() => chat.exists(), { timeout: 30_000 }).toBeTruthy();
    await expect(chat.launcher).toBeVisible();
    Logger.success('Chat button is visible to users who are not logged in');
  });

  test('Verify chat button is visible after login', async ({ page, loginAs }) => {
    const chat = new ThirdPartyChatWidget(page);

    Logger.step('Logging in as leader');
    await loginAs(ROLES.LEADER);

    Logger.step('Checking the chat button is still visible after login');
    await expect.poll(() => chat.exists(), { timeout: 30_000 }).toBeTruthy();
    await expect(chat.launcher).toBeVisible();
    Logger.success('Chat button is visible after logging in');
  });

  test('Verify chat panel opens when the button is clicked', async ({ page, loginAs }) => {
    const chat = new ThirdPartyChatWidget(page);

    Logger.step('Logging in as leader');
    await loginAs(ROLES.LEADER);

    Logger.step('Waiting for the chat button to appear');
    await expect.poll(() => chat.exists(), { timeout: 30_000 }).toBeTruthy();
    await expect(chat.launcher).toBeVisible();

    Logger.step('Clicking the chat button');
    await chat.open();

    Logger.step('Checking the chat panel is open');
    await expect(chat.panel).toBeVisible();
    Logger.success('Chat panel opens correctly when the button is clicked');
  });

});
