import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base/BasePage';
import { UI_CONSTANTS } from '../../data/constants/ui-constants';
import { Logger } from '../../utils/Logger';

/**
 * GroupCancelDeleteModal
 * ----------------------
 * Covers BOTH variants of the "Cancel Subscription & delete this Group
 * Permanently?" flow surfaced by the Plan & Billing 3-dot Subscription
 * Options menu when the user clicks "Cancel & Delete Group":
 *
 *   1. OUTER modal (only when group is Active): two-button choice
 *        - [Downgrade to Listing] — safer path
 *        - [Delete Group]         — opens the inner Reason modal
 *      DOM: aria-label="Delete Active Group"
 *      DOM Files/group-cancel-delete-active-modal.html
 *
 *   2. REASON modal (inner step from outer, OR direct entry when group is
 *      already in Listing/Paused state)
 *        - "Why Are You Leaving?" — 6 reason checkboxes (selection required)
 *        - Optional textarea
 *        - [Continue to Delete] (disabled until a reason is checked)
 *        - [Keep My Group]
 *      DOM: aria-label="Delete Group Feedback"
 *      DOM Files/group-delete-reason-modal.html
 *      DOM Files/group-cancel-delete-listing-modal.html
 */
export class GroupCancelDeleteModal extends BasePage {

    private readonly outerModal: Locator;
    private readonly outerHeading: Locator;
    private readonly outerDowngradeButton: Locator;
    private readonly outerDeleteButton: Locator;

    private readonly reasonModal: Locator;
    private readonly reasonHeading: Locator;
    private readonly whyLeavingHeading: Locator;
    private readonly reasonCheckboxes: Locator;
    private readonly continueToDeleteButton: Locator;
    private readonly keepMyGroupButton: Locator;

    private readonly deleteSuccessToast: Locator;

    constructor(page: Page) {
        super(page);

        // ── OUTER modal (active-state, 2-button choice) ────────────────────
        this.outerModal = page.locator('[role="dialog"][aria-label="Delete Active Group"]');
        // Heading wording depends on context: deleting the ONLY group cancels the
        // subscription ("Cancel Subscription & delete this Group Permanently?"), while
        // deleting one group of several on a Multi-Group plan keeps the sub
        // ("Delete this Group Permanently?"). Match the shared portion so both pass.
        // (See UI_CONSTANTS.PLAN_BILLING.CANCEL_DELETE_MODAL_HEADING for the single-group text.)
        this.outerHeading = this.outerModal.getByText(/this Group Permanently/i);
        this.outerDowngradeButton = this.outerModal.getByRole('button', {
            name: UI_CONSTANTS.PLAN_BILLING.DOWNGRADE_TO_LISTING,
            exact: true,
        });
        this.outerDeleteButton = this.outerModal.getByRole('button', {
            name: UI_CONSTANTS.PLAN_BILLING.DELETE_GROUP_BUTTON,
            exact: true,
        });

        // ── REASON modal (inner from outer, or direct in listing-state) ────
        // Identify by its "Why Are You Leaving?" content rather than aria-label: the
        // single-group modal is aria-label="Delete Group Feedback", but the Multi-Group
        // variant exposes a different accessible name. Content-scoping covers both.
        this.reasonModal = page.locator('[role="dialog"]').filter({
            has: page.getByText(UI_CONSTANTS.PLAN_BILLING.WHY_LEAVING_HEADING, { exact: true }),
        });
        // Heading wording varies (with/without "Cancel Subscription &") — match shared portion.
        this.reasonHeading = this.reasonModal.getByText(/this Group Permanently/i);
        this.whyLeavingHeading = this.reasonModal.getByText(
            UI_CONSTANTS.PLAN_BILLING.WHY_LEAVING_HEADING,
            { exact: true }
        );
        this.reasonCheckboxes = this.reasonModal.locator('input.chakra-checkbox__input[type="checkbox"]');
        this.continueToDeleteButton = this.reasonModal.getByRole('button', {
            name: UI_CONSTANTS.PLAN_BILLING.CONTINUE_TO_DELETE_BUTTON,
            exact: true,
        });
        this.keepMyGroupButton = this.reasonModal.getByRole('button', {
            name: UI_CONSTANTS.PLAN_BILLING.KEEP_MY_GROUP_BUTTON,
            exact: true,
        });

        // Toast — Chakra portal. Single-group delete cancels the subscription
        // ("Subscription canceled and Group Deleted Successfully"); deleting one group of
        // several on a Multi-Group plan keeps the sub, so the toast omits the "Subscription
        // canceled" part. Match the shared "Group Deleted" portion so both are covered.
        // (See MESSAGES.PLAN_BILLING.GROUP_DELETED_SUCCESS for the single-group text.)
        this.deleteSuccessToast = page.getByText(/Group Deleted/i);
    }

    /* ─── OUTER modal (active state) ──────────────────────────────────── */

    async verifyOuterModalVisible(): Promise<void> {
        Logger.assertion('Outer Cancel & Delete modal (2-button) is visible');
        await this.expectVisible(this.outerHeading, 'Modal heading "Cancel Subscription & delete this Group Permanently?" expected');
        await this.expectVisible(this.outerDowngradeButton, '"Downgrade to Listing" button expected in outer modal');
        await this.expectVisible(this.outerDeleteButton, '"Delete Group" button expected in outer modal');
    }

    async clickOuterDeleteGroup(): Promise<void> {
        Logger.step('Outer modal: clicking "Delete Group" to open Reason modal');
        await this.click(this.outerDeleteButton);
    }

    async clickOuterDowngradeToListing(): Promise<void> {
        Logger.step('Outer modal: clicking "Downgrade to Listing" — diverting to downgrade flow');
        await this.click(this.outerDowngradeButton);
    }

    /* ─── REASON modal (inner / listing-state direct) ─────────────────── */

    async verifyReasonModalVisible(): Promise<void> {
        Logger.assertion('Reason-selection modal is visible');
        await this.expectVisible(this.reasonHeading, 'Modal heading expected on reason modal');
        await this.expectVisible(this.whyLeavingHeading, '"Why Are You Leaving?" heading expected');
        await this.expectVisible(this.continueToDeleteButton, '"Continue to Delete" button expected');
        await this.expectVisible(this.keepMyGroupButton, '"Keep My Group" button expected');
    }

    async verifyContinueToDeleteDisabled(): Promise<void> {
        Logger.assertion('"Continue to Delete" is disabled before a reason is selected');
        await this.expectDisabled(this.continueToDeleteButton, '"Continue to Delete" must start disabled');
    }

    async selectFirstReason(): Promise<void> {
        Logger.step('Selecting first reason checkbox to enable Continue to Delete');
        // Use .first() to pick the first checkbox; clicking the hidden input is
        // not reliable in Chakra, so click the label wrapper instead.
        const firstLabel = this.reasonModal.locator('label.chakra-checkbox').first();
        await this.click(firstLabel);
    }

    async verifyContinueToDeleteEnabled(): Promise<void> {
        Logger.assertion('"Continue to Delete" is enabled after a reason is selected');
        await expect(this.continueToDeleteButton).toBeEnabled({ timeout: 5_000 });
    }

    async clickContinueToDelete(): Promise<void> {
        Logger.step('Clicking "Continue to Delete" — confirming destructive delete');
        await this.click(this.continueToDeleteButton);
    }

    async clickKeepMyGroup(): Promise<void> {
        Logger.step('Clicking "Keep My Group" — dismissing reason modal');
        await this.click(this.keepMyGroupButton);
        await expect(this.reasonModal).not.toBeVisible({ timeout: 5_000 });
    }

    async verifyDeleteSuccessToast(): Promise<void> {
        Logger.assertion('Subscription canceled and Group Deleted success toast is visible');
        await this.expectVisible(
            this.deleteSuccessToast,
            'Success toast "Subscription canceled and Group Deleted Successfully" expected',
            15_000
        );
    }
}
