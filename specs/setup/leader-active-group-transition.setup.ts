import { test } from '../../lib/fixtures/index';
import { Page } from '@playwright/test';
import { ProvisioningHelper } from '../../lib/helpers/ProvisioningHelper';
import { NavigationHelper } from '../../lib/helpers/NavigationHelper';
import { ProfilePlanBillingPage } from '../../lib/pages/profile/ProfilePlanBillingPage';
import { UI_CONSTANTS } from '../../lib/data/constants/ui-constants';
import { Logger } from '../../lib/utils/Logger';
import path from 'path';
import fs from 'fs';

/**
 * Active Group Transition Leader Setup
 * ------------------------------------
 * Provisions a fresh leader with Active Plan ($19) + 1 active group.
 * Consumed exclusively by transitions/active-group-transition.spec.ts.
 * Isolation rule: never share this file with another test project.
 *
 * DOM CAPTURE MODE
 * ----------------
 * When env CAPTURE_DOM=true is set, after provisioning this script walks the
 * Plan & Billing 3-dot menu through every Group Transition modal/toast and
 * writes their HTML to `DOM Files/`. The capture sequence is destructive (it
 * ends with the account in Listing/Paused state), so after a CAPTURE_DOM run
 * the saved JSON's server state is stale — re-run WITHOUT CAPTURE_DOM to
 * provision a fresh consumable `leader_active_group_transition.json`.
 */

const CAPTURE_DOM = process.env.CAPTURE_DOM === 'true';

test.describe('Setup - Active Group Transition Leader Provisioning', { tag: ['@setup', '@provisioner'] }, () => {

    test('Provision Active-Plan Leader with 1 Active Group for Group Transition Tests', async ({ page, context }) => {
        const statePath = path.resolve(process.cwd(), 'storage/auth/leader_active_group_transition.json');

        test.setTimeout(CAPTURE_DOM ? 600_000 : 300_000);
        if (CAPTURE_DOM) {
            Logger.info('[SETUP] CAPTURE_DOM=true — DOM Files/ will be written; the saved state reflects the pre-capture Active state.');
        }

        // Provision: register → pay $19 → create 1 group → save state (shared provisioner).
        await ProvisioningHelper.provisionPaidLeader(page, context, {
            plan: 'active',
            groups: 1,
            statePath,
        });

        // Capture mode: walk DOMs (destructive — leaves account in Listing state).
        if (CAPTURE_DOM) {
            await captureGroupTransitionDom(page);
            Logger.info('[SETUP] DOM capture complete. The saved JSON now has a stale server state (moved to Listing). Delete leader_active_group_transition.json and re-run WITHOUT CAPTURE_DOM to provision a fresh consumable.');
        }
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// DOM CAPTURE — one-time bootstrap utility
//
// Why inline locators here (not POMs): the POMs for these modals don't exist
// yet — the entire purpose of this capture is to discover the selectors that
// will go INTO those POMs. Inline locators here are an explicit, scoped
// exception to the layered-locator rule.
// ─────────────────────────────────────────────────────────────────────────────
async function captureGroupTransitionDom(page: Page): Promise<void> {
    Logger.info('[DOM CAPTURE] ===== Begin DOM capture phase =====');

    const planBilling = new ProfilePlanBillingPage(page);
    // Wait for Stripe webhook to populate the subscription card before touching
    // the 3-dot menu — the card (and its menu button) only render once billing
    // data is back from the API. waitForSubscriptionAfterPayment polls + reloads
    // until the price appears, then we know the menu trigger is in the DOM.
    await planBilling.waitForSubscriptionAfterPayment(UI_CONSTANTS.GROUPS.HOSTING.ACTIVE_PLAN_PRICE);
    await planBilling.verifyPageLoaded();

    // ── 1 — Plan & Billing 3-dot menu, Active state ──────────────────────────
    await planBilling.openSubscriptionMenu();
    await saveDom('plan-billing-active-state-menu.html', await capturePopover(page));
    await closePopover(page);

    // ── 2 — "Cancel & Delete Group" outer modal (two-button choice) ──────────
    await planBilling.openSubscriptionMenu();
    await clickByName(page, /Cancel.*Delete.*Group/i);
    await saveDom('group-cancel-delete-active-modal.html', await captureModal(page));
    await closeModal(page);

    // ── 3 — Reason-selection modal (after clicking inner "Delete Group") ─────
    await planBilling.openSubscriptionMenu();
    await clickByName(page, /Cancel.*Delete.*Group/i);
    const outerModal = page.locator('[role="dialog"][aria-modal="true"], .chakra-modal__content').first();
    await outerModal.waitFor({ state: 'visible', timeout: 10_000 });
    await outerModal.getByRole('button', { name: /^Delete Group$/i }).click();
    await saveDom('group-delete-reason-modal.html', await captureModal(page));
    // Close via "Keep My Group" (per the flow you described); fallback to Escape
    const keepBtn = page.getByRole('button', { name: /Keep.*Group/i }).first();
    if (await keepBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
        await keepBtn.click();
    } else {
        await page.keyboard.press('Escape');
    }
    await waitForModalHidden(page);

    // ── 4 — "Move Group to Listing Mode?" confirm modal (NEXT CLICK DESTROYS STATE)
    await planBilling.openSubscriptionMenu();
    await page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_TO_LISTING, exact: true }).first().click();
    const downgradeModal = page.locator('[role="dialog"][aria-modal="true"], .chakra-modal__content').first();
    await downgradeModal.waitFor({ state: 'visible', timeout: 10_000 });
    await saveDom('group-move-to-listing-modal.html', await downgradeModal.evaluate(el => el.outerHTML));

    Logger.info('[DOM CAPTURE] Clicking modal confirm — account is about to transition to Listing/Paused');
    await downgradeModal.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_TO_LISTING, exact: true }).click();

    // ── 5 — Success toast (must capture before auto-dismiss) ─────────────────
    await saveDom('group-downgrade-success-toast.html', await captureToast(page));

    // ── 6 — Dashboard group card in Listing state ────────────────────────────
    await NavigationHelper.gotoDashboard(page);
    const groupCard = page.getByTestId('group-card').first();
    await groupCard.waitFor({ state: 'visible', timeout: 30_000 });
    await saveDom('group-card-listing-state.html', await groupCard.evaluate(el => el.outerHTML));

    // ── 7 — Plan & Billing 3-dot menu, Listing/Paused state ──────────────────
    await planBilling.goto();
    await planBilling.verifyPageLoaded();
    await page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.SUBSCRIPTION_OPTIONS_ARIA, exact: true }).click();
    await page.getByRole('button', { name: /Reactivate/i }).first().waitFor({ state: 'visible', timeout: 10_000 });
    await saveDom('plan-billing-paused-state-menu.html', await capturePopover(page));
    await closePopover(page);

    // ── 8 — Cancel & Delete in Listing state (jumps to reason-select per your flow)
    await page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.SUBSCRIPTION_OPTIONS_ARIA, exact: true }).click();
    await clickByName(page, /Cancel.*Delete.*Group/i);
    await saveDom('group-cancel-delete-listing-modal.html', await captureModal(page));
    await closeModal(page);

    // ── 9 — Reactivate Subscription redirect target (DO NOT PAY) ─────────────
    await page.getByRole('button', { name: UI_CONSTANTS.PLAN_BILLING.SUBSCRIPTION_OPTIONS_ARIA, exact: true }).click();
    await page.getByRole('button', { name: /Reactivate/i }).first().click();
    await page.waitForURL(url => !url.pathname.includes('plan-billing'), { timeout: 45_000 });
    Logger.info(`[DOM CAPTURE] Reactivate landed on: ${page.url()}`);
    await saveDom('group-reactivate-payment-page.html', await page.evaluate(() => document.documentElement.outerHTML));

    Logger.success('[DOM CAPTURE] ===== All 9 DOM files written to DOM Files/ =====');
}

// ─── Capture helpers ────────────────────────────────────────────────────────

async function captureModal(page: Page): Promise<string> {
    const modal = page.locator('[role="dialog"][aria-modal="true"], .chakra-modal__content').first();
    await modal.waitFor({ state: 'visible', timeout: 10_000 });
    return await modal.evaluate(el => el.outerHTML);
}

async function capturePopover(page: Page): Promise<string> {
    // Chakra Menu uses [role="menu"]; Popover uses [data-popper-placement]
    const popover = page.locator('[role="menu"], [data-popper-placement]').first();
    await popover.waitFor({ state: 'visible', timeout: 10_000 });
    return await popover.evaluate(el => el.outerHTML);
}

async function captureToast(page: Page): Promise<string> {
    const toast = page.locator('.chakra-alert, [role="status"], [role="alert"]').first();
    await toast.waitFor({ state: 'visible', timeout: 15_000 });
    return await toast.evaluate(el => el.outerHTML);
}

async function closeModal(page: Page): Promise<void> {
    const candidates = [
        page.getByRole('button', { name: /Keep.*Group/i }),
        page.getByRole('button', { name: /^Cancel$/i }),
        page.getByRole('button', { name: /^Close$/i }),
    ];
    for (const candidate of candidates) {
        const visible = await candidate.first().isVisible({ timeout: 1_000 }).catch(() => false);
        if (visible) {
            await candidate.first().click().catch(() => {});
            break;
        }
    }
    await page.keyboard.press('Escape').catch(() => {});
    await waitForModalHidden(page);
}

async function waitForModalHidden(page: Page): Promise<void> {
    await page.locator('[role="dialog"][aria-modal="true"]').first()
        .waitFor({ state: 'hidden', timeout: 5_000 })
        .catch(() => { /* modal may already be gone */ });
}

async function closePopover(page: Page): Promise<void> {
    await page.keyboard.press('Escape');
    await page.locator('[role="menu"]').first()
        .waitFor({ state: 'hidden', timeout: 5_000 })
        .catch(() => { /* popover may already be gone */ });
}

async function clickByName(page: Page, name: RegExp): Promise<void> {
    await page.getByRole('button', { name }).first().click();
}

async function saveDom(filename: string, html: string): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    const outPath = path.resolve(process.cwd(), 'DOM Files', filename);
    const content = `<!-- DOM-verified ${today} -->\n${html}\n`;
    fs.writeFileSync(outPath, content, 'utf-8');
    Logger.success(`[DOM CAPTURE] Saved ${filename} (${html.length} chars)`);
}
