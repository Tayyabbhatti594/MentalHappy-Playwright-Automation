import { Page, Locator, FrameLocator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { Logger } from '../../utils/Logger';
import { APP_CONSTANTS } from '../../data/constants/app-constants';

/**
 * StripePage (Phase 3-A)
 * ---------------------
 * Handles the updated Stripe payment UI.
 * This works alongside the legacy GroupActivationPaymentPage.
 */
export class StripePage extends BasePage {
    private readonly stripeFrame: FrameLocator;
    private readonly payNowButton: Locator;

    constructor(page: Page) {
        super(page);

        // Standard Stripe iframe
        this.stripeFrame = page.frameLocator('iframe[title="Secure payment input frame"]');

        // "Pay Now" button is typically outside the iframe in this version
        // Handles both "Pay Now" and Member-specific "Pay $XXX" labels
        this.payNowButton = page.getByRole('button', { name: /Pay (Now|\$)/i });
    }

    /**
     * Verifies the Stripe form is visible and ready for input.
     */
    async verifyStripeFormVisible() {
        Logger.step('Verifying Stripe form visibility');
        // Check for any common field inside the iframe
        const anyStripeField = this.stripeFrame.locator('#payment-numberInput, #Field-numberInput').first();
        await anyStripeField.waitFor({ state: 'visible', timeout: 30000 });
        await this.expectVisible(anyStripeField, 'Stripe card number field should be visible');
        await this.expectVisible(this.payNowButton, 'Pay Now button should be visible');
        Logger.success('Stripe form verified');
    }

    /**
     * Fills the payment details inside the Stripe iframe.
     */
    async fillPaymentDetails(options?: { cardNumber?: string; expiry?: string; cvc?: string; postalCode?: string, countryCode?: string }) {
        Logger.step('Filling Stripe payment details');

        const frame = this.stripeFrame;

        // Use Playwright's native resilient `.or()` logic to handle Stripe version mutations without race conditions
        const country = frame.locator('select[name="country"]').or(frame.locator('#payment-countryInput')).first();
        const postal = frame.locator('#payment-postalCodeInput').or(frame.locator('input[name="postal"]')).first();
        const number = frame.locator('[autocomplete="cc-number"]').or(frame.locator('input[name="cardnumber"]')).first();
        const expiry = frame.locator('[autocomplete="cc-exp"]').or(frame.locator('input[name="exp-date"]')).first();
        const cvc = frame.locator('[autocomplete="cc-csc"]').or(frame.locator('input[name="cvc"]')).first();

        const details = {
            cardNumber: options?.cardNumber || APP_CONSTANTS.TEST_DATA.PAYMENT.CARD_NUMBER,
            expiry: options?.expiry || APP_CONSTANTS.TEST_DATA.PAYMENT.EXPIRY,
            cvc: options?.cvc || APP_CONSTANTS.TEST_DATA.PAYMENT.CVC,
            postalCode: options?.postalCode || APP_CONSTANTS.TEST_DATA.PAYMENT.POSTAL_CODE,
            countryCode: options?.countryCode || APP_CONSTANTS.TEST_DATA.PAYMENT.COUNTRY_CODE,
        };

        // 1. COUNTRY (If available/required)
        // Stripe may auto-reset the country dropdown to the runner's IP-based default
        // after initial render. Select and verify — retry once if it reverts.
        if (await country.count() > 0) {
            Logger.step('Selecting country: ' + details.countryCode);
            await country.selectOption(details.countryCode);
            await this.page.waitForTimeout(500);
            const selected = await country.inputValue().catch(() => '');
            if (selected !== details.countryCode) {
                Logger.info(`Country reverted to "${selected}" — re-selecting ${details.countryCode}`);
                await country.selectOption(details.countryCode);
            }
        }

        // 2. POSTAL CODE 
        // Must be filled BEFORE the card data to prevent automatic API validation firing off prematurely.
        if (await postal.count() > 0) {
            await postal.click();
            await postal.fill(details.postalCode);
        }

        // 3. CARD NUMBER
        // Fill fields with minor delays for stability (Sequential typing prevents Stripe validation race conditions)
        await number.click();
        await number.clear();
        await number.pressSequentially(details.cardNumber, { delay: 40 });

        // 4. EXPIRY
        await expiry.click();
        await expiry.clear();
        await expiry.pressSequentially(details.expiry, { delay: 40 });

        // 5. CVC 
        // Kept last as typing the final digit often triggers Stripe's background submission hook
        await cvc.click();
        await cvc.clear();
        await cvc.pressSequentially(details.cvc, { delay: 40 });

        Logger.success('Stripe payment details filled');
    }

    /**
     * Submits the payment by clicking "Pay Now".
     *
     * Single, deterministic click — Playwright's default `.click()` auto-retries on
     * instability, which can fire two confirms against the same Stripe PaymentIntent
     * and trigger a 429 "another request is currently accessing it" lock error.
     */
    async submitPayment() {
        Logger.step('Submitting payment');

        await this.payNowButton.waitFor({ state: 'visible' });
        await expect(this.payNowButton).toBeEnabled({ timeout: 20_000 });

        // noWaitAfter avoids Playwright re-checking page state right after the click,
        // which can cause it to re-fire the click while Stripe is still processing.
        await this.payNowButton.click({ noWaitAfter: true });

        // Confirm the click registered: Stripe disables/spins the button during confirm.
        // Best-effort — some Stripe variants don't toggle the button.
        // await expect(this.payNowButton).toBeDisabled({ timeout: 5_000 }).catch(() => {});

        // Wait for the actual completion signal. Timeout raised to 60s — Stripe test-mode
        // processing on staging can exceed 30s under CI load or when country auto-reverts.
        // No silent catch — if neither fires, fail here with a clear stuck-payment message
        // rather than leaking broken state into downstream serial tests.
        await Promise.race([
            this.page.getByText(/Payment successful/i).waitFor({ state: 'visible', timeout: 60_000 }),
            this.page.waitForURL(url => !url.pathname.includes('/subscribe'), { timeout: 60_000 }),
        ]);

        Logger.success('Payment submitted');
    }

    async verifyCheckoutSummary(groupName: string): Promise<void> {
        Logger.step(`Verifying checkout summary for: ${groupName}`);
        await expect(this.page.getByText(groupName).first()).toBeVisible();
        await expect(this.page.getByText(/step away|Summary/i).first()).toBeVisible();
        Logger.success('Checkout summary verified');
    }

    async verifyStripeIframeVisible(): Promise<void> {
        Logger.step('Verifying Stripe iframe is visible');
        const stripeIframe = this.page.locator('iframe[title*="Secure payment"]').first();
        await expect(stripeIframe).toBeVisible({ timeout: 20_000 });
        Logger.success('Stripe iframe verified');
    }

    async verifyDeclinedCardError(): Promise<void> {
        Logger.step('Verifying declined card error');
        await expect(this.stripeFrame.locator('body').or(this.page.locator('body')))
            .toContainText(/declined|error|could not process/i, { timeout: 15_000 });
        Logger.success('Declined card error verified');
    }

    async verifyExpiredCardError(): Promise<void> {
        Logger.step('Verifying expired card error');
        await expect(this.stripeFrame.locator('body').or(this.page.locator('body')))
            .toContainText(/expired|error|invalid|past/i, { timeout: 15_000 });
        Logger.success('Expired card error verified');
    }

    async verifyInvalidCvcError(): Promise<void> {
        Logger.step('Verifying invalid CVC error');
        await expect(this.stripeFrame.locator('body').or(this.page.locator('body')))
            .toContainText(/incomplete|invalid/i, { timeout: 15_000 });
        Logger.success('Invalid CVC error verified');
    }

    /**
     * Factory/Static Detector to determine which Stripe UI is active.
     */
    static async detect(page: Page): Promise<'new' | 'legacy'> {
        const payNow = page.getByRole('button', { name: /Pay Now/i }).first();
        const payAndActivate = page.getByRole('button', { name: /Pay and Activate/i }).first();

        if (await payNow.isVisible()) return 'new';
        if (await payAndActivate.isVisible()) return 'legacy';

        // Fallback to iframe detection if buttons are ambiguous
        return 'new';
    }
}
