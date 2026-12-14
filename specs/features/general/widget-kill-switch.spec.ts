import { test, expect } from '../../../lib/fixtures/index';
import { ThirdPartyChatWidget } from '../../../lib/pages/chat/ThirdPartyChatWidget';
import { ROUTES } from '../../../config/urls';
import { Logger } from '../../../lib/utils/Logger';

test.describe('Support Chat Blocking', { tag: ['@regression', '@core'] }, () => {

  test('Verify chat widget does not appear during regular test runs', async ({ page }) => {
    const chat = new ThirdPartyChatWidget(page);

    Logger.step('Opening the login page');
    await page.goto(ROUTES.login(), { waitUntil: 'domcontentloaded' });

    Logger.step('Checking the chat button is not visible');
    await expect(chat.launcher).toBeHidden();
    Logger.success('Chat button is correctly hidden on regular pages');
  });

});
