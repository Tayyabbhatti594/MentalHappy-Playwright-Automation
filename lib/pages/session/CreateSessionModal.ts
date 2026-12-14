import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { Logger } from '../../utils/Logger';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';

export class CreateSessionModal extends BasePage {
  private readonly modalRoot: Locator;
  private readonly modalHeading: Locator;
  private readonly dateInput: Locator;
  private readonly titleInput: Locator;
  private readonly descriptionEditor: Locator;
  private readonly selectTagsButton: Locator;
  private readonly submitButton: Locator;
  private readonly timezoneControl: Locator;
  private readonly selectedTimezoneLabel: Locator;
  private readonly timezoneOptions: Locator;
  private readonly startTimeInput: Locator;
  private readonly endTimeInput: Locator;
  private readonly validationErrors: Locator;
  private readonly closeButton: Locator;

  constructor(page: Page) {
    super(page);

    this.modalHeading = page.locator('.chakra-modal__header, [role="heading"], h2, p')
      .filter({ hasText: new RegExp(UI_CONSTANTS.SESSION.SCHEDULE_SESSION, 'i') })
      .first();

    this.modalRoot = page.locator('.chakra-modal__content, [role="dialog"]').filter({
      hasText: new RegExp(UI_CONSTANTS.SESSION.SCHEDULE_SESSION, 'i'),
    }).last();

    this.dateInput =
      this.modalRoot.locator(UI_CONSTANTS.SESSION.DATE_INPUT);

    this.titleInput =
      this.modalRoot.locator(UI_CONSTANTS.SESSION.TITLE_INPUT);

    this.descriptionEditor =
      this.modalRoot.locator(UI_CONSTANTS.SESSION.DESCRIPTION_EDITOR).first();

    this.selectTagsButton = this.modalRoot.locator('button').filter({ hasText: /^Select Tags$/i });

    // Accessible name is "Schedule session now" (visual text "Schedule Now")
    this.submitButton = this.modalRoot.getByRole('button', {
      name: /Schedule.*(Now|Session)/i
    });

    this.timezoneControl = this.modalRoot.locator('.react-select__control').first();
    this.selectedTimezoneLabel = this.modalRoot.locator('.react-select__single-value');
    this.timezoneOptions = page.locator('.react-select__menu .react-select__option');
    this.startTimeInput = this.modalRoot.locator(UI_CONSTANTS.SESSION.START_TIME_INPUT);
    this.endTimeInput = this.modalRoot.locator(UI_CONSTANTS.SESSION.END_TIME_INPUT);

    this.validationErrors = this.modalRoot.locator(
      UI_CONSTANTS.SESSION.VALIDATION_ERROR_SELECTOR
    );

    this.closeButton = this.modalRoot.getByRole('button', {
      name: new RegExp(UI_CONSTANTS.COMMON.CLOSE, 'i')
    }).first();
  }

  // --------------------------------------------------
  // PUBLIC API
  // --------------------------------------------------

  async waitForVisible(): Promise<void> {
    Logger.step('Waiting for Create Session modal');
    
    // Step 1: Wait for modal root to be VISIBLE
    await this.modalRoot.waitFor({ state: 'visible', timeout: 20_000 });
    
    // Step 2: Final visibility check on heading
    await this.modalHeading.waitFor({ state: 'visible', timeout: 5_000 }).catch(() => {
      Logger.warn('Modal heading check timed out, but root is visible. Proceeding...');
    });
    
    Logger.success('Create Session modal visible');
  }

  async fillRequiredFields(data: {
    title: string;
    description: string;
  }): Promise<void> {
    Logger.step('Filling Create Session form');

    await this.setDateToNextDay();

    await this.ensureTimezoneSelected();

    // Pin an explicit daytime slot. The modal defaults start/end time to "now";
    // when the suite runs late at night the end time wraps past midnight and the
    // API rejects with 400 "End date cannot be before start date".
    await this.setSafeSessionTime();

    // Title
    await this.titleInput.fill(data.title);

    // Description - Highly robust Lexical interaction
    Logger.info('Filling description editor');
    await this.descriptionEditor.click({ delay: 100 });
    await this.descriptionEditor.focus();
    await this.page.waitForTimeout(200);

    // Clear and type
    await this.page.keyboard.press('Control+A');
    await this.page.keyboard.press('Backspace');
    await this.page.keyboard.type(data.description, { delay: 10 });
    await this.page.waitForTimeout(500);

    // New required step: Tags
    await this.ensureTagSelected();

    Logger.success('Form filling completed');
  }

  async submit(): Promise<void> {
    Logger.step('Submitting session');
    // Ensure button is visible before scrolling
    await this.submitButton.waitFor({ state: 'visible', timeout: 30000 });
    await this.submitButton.scrollIntoViewIfNeeded();
    await this.submitButton.click();
  }
  async verifySubmitButtonDisabled(): Promise<void> {
    Logger.step('Verifying Schedule Now button is disabled');
    await expect(this.submitButton).toBeDisabled();
  }
  async expectSessionCreated(): Promise<void> {
    Logger.step('Verifying session creation (modal closed)');
    await expect(this.modalHeading).toBeHidden({ timeout: 15_000 });
  }
  async expectModalStillOpen(): Promise<void> {
    Logger.assertion('Verifying Create Session modal remains open');
    await expect(this.modalRoot).toBeVisible();
  }
  async expectTitleValidationError(): Promise<void> {
    await this.expectFieldValidationError(
      this.titleInput,
      'title'
    );
  }
  async expectValidationErrorMessage(
    expectedMessage: string
  ): Promise<void> {
    await expect(
      this.validationErrors.filter({ hasText: expectedMessage }).first()
    ).toBeVisible();
  }

  async close(): Promise<void> {
    Logger.step('Closing Create Session modal');
    await this.closeButton.click();
    await expect(this.modalRoot).toBeHidden({ timeout: 10_000 });
    Logger.success('Create Session modal closed');
  }


  private async clearField(field: Locator): Promise<void> {
    await field.click();
    await field.press('Control+A');
    await field.press('Backspace');
    await field.blur();
  }
  async clearTitle(): Promise<void> {
    Logger.info('Clearing title');
    await this.clearField(this.titleInput);
  }

  async clearDate(): Promise<void> {
    Logger.info('Clearing date');
    await this.clearField(this.dateInput);
  }
  private async expectFieldValidationError(
    field: Locator,
    fieldName: string
  ): Promise<void> {
    Logger.assertion(`Verifying ${fieldName} validation`);

    // Native HTML5 constraint validation — read `validationMessage` directly
    // rather than asserting on rendered text (no custom error text is shown
    // for this field).
    await expect(field).not.toHaveJSProperty('validationMessage', '');
  }
  // --------------------------------------------------
  // INTERNAL HELPERS
  // --------------------------------------------------

  private async setDateToNextDay(): Promise<void> {
    Logger.step('Setting session date to next day');
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const day = String(tomorrow.getDate()).padStart(2, '0');
    const month = tomorrow.toLocaleString('en-US', { month: 'long' });
    const year = tomorrow.getFullYear();
    const formatted = `${day} ${month}, ${year}`;

    await this.clearField(this.dateInput);
    await this.dateInput.type(formatted, { delay: 30 });
    await this.dateInput.press('Enter');

    await expect(this.dateInput).toHaveValue(formatted);
    Logger.info(`Session date set to ${formatted}`);
  }

  private async setSafeSessionTime(): Promise<void> {
    Logger.step('Setting session time');

    await this.typeTimeValue(this.startTimeInput, '10:00 AM');
    await this.typeTimeValue(this.endTimeInput, '11:00 AM');

    Logger.info('Session time set to 10:00 AM – 11:00 AM');
  }

  private async typeTimeValue(input: Locator, value: string): Promise<void> {
    await input.click();
    await input.press('Control+A');
    await input.press('Backspace');
    await input.type(value, { delay: 30 });
    await input.press('Enter');
    await input.blur();
  }
  async setStartTime(value: string): Promise<void> {
    Logger.info(`Setting start time: ${value}`);
    await this.typeTimeValue(this.startTimeInput, value);
  }
  async setEndTime(value: string): Promise<void> {
    Logger.info(`Setting end time: ${value}`);
    await this.typeTimeValue(this.endTimeInput, value);
  }


  private async ensureTimezoneSelected(): Promise<void> {
    Logger.step('Ensuring timezone is selected');

    // Keyboard-first approach for React-Select/Combobox
    await this.timezoneControl.click({ delay: 100 });
    await expect(this.timezoneOptions.first()).toBeVisible({ timeout: 5000 });

    // Search for a common timezone
    Logger.info('Searching for timezone "Pacific"');
    await this.page.keyboard.type('Pacific', { delay: 50 });
    await expect(this.timezoneOptions.filter({ hasText: /Pacific/i }).first()).toBeVisible({ timeout: 5000 }); // Wait for results
    await this.page.keyboard.press('Enter');

    await expect(this.page.locator('.react-select__menu')).toBeHidden({ timeout: 5000 });
    Logger.info('Timezone selection attempted via keyboard');
  }

  private async ensureTagSelected(): Promise<void> {
    Logger.step('Checking if tags are required');

    const btn = this.modalRoot.locator('button').filter({ hasText: /Select Tags/i }).first();

    if (!(await btn.isVisible())) {
      Logger.info('Select Tags button not visible');
      return;
    }

    await btn.click();
    Logger.info('Opened Tags drawer');

    const overlay = this.page.locator('.chakra-modal__content, .chakra-slide, [role="dialog"]').filter({
      hasNot: this.modalHeading
    }).last();

    try {
      await overlay.waitFor({ state: 'visible', timeout: 5000 });

      const tagItem = overlay.locator('input[type="checkbox"], label, button').filter({
        hasNot: this.page.locator('input[name="isPrivateSession"]')
      }).filter({
        hasNot: this.page.getByRole('button', { name: /close/i })
      }).first();

      await tagItem.click();
      Logger.info('Selected a tag');

      const doneBtn = overlay.getByRole('button', { name: /Done|Apply|Save|Add/i }).first();
      if (await doneBtn.isVisible()) {
        await doneBtn.click();
      }

      await overlay.waitFor({ state: 'hidden', timeout: 5000 });
      Logger.success('Tags drawer closed');
    } catch (err: any) {
      Logger.warn(`Tag selection flow issue: ${err.message}.`);
    }
  }
}
