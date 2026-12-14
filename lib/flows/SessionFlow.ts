import { Page } from '@playwright/test';
import { GroupDetailsPage } from '../pages/group/GroupDetailsPage';
import { CreateSessionModal } from '../pages/session/CreateSessionModal';
import { Logger } from '../utils/Logger';
import { DataGenerator } from '../utils/DataGenerator';
import { MESSAGES } from '../data/constants/messages';

/**
 * SessionFlow
 * -----------
 * Atomic orchestration for Session Creation within a group.
 *
 * Positive (happy-path) and negative (validation) flows are fully independent:
 * createSession() never triggers negative scenarios as a side effect, and each
 * negative scenario opens/closes its own modal instance.
 */
export class SessionFlow {

    /**
     * Navigates to the Sessions tab from Group Details.
     */
    static async navigateToSessionsTab(page: Page) {
        Logger.step('Navigating to Sessions from Group Details');
        const groupDetails = new GroupDetailsPage(page);
        await groupDetails.clickSessionsTab();
    }

    /**
     * Orchestrates Session Creation through the modal. Happy-path only.
     */
    static async createSession(page: Page, sessionTitle?: string) {
        const groupDetails = new GroupDetailsPage(page);
        const sessionModal = new CreateSessionModal(page);

        const title = sessionTitle || `Session: ${DataGenerator.firstName()}`;
        const description = DataGenerator.description();

        Logger.step(`Starting Session Creation flow for: ${title}`);

        await groupDetails.clickScheduleSession();

        await sessionModal.waitForVisible();
        await sessionModal.fillRequiredFields({
            title: title,
            description: description
        });

        await sessionModal.submit();

        // Final Assertion: Modal should close
        await sessionModal.expectSessionCreated();
        Logger.success(`Session "${title}" submitted.`);

        return title;
    }

    /**
     * Checks if the session is present in the Sessions List.
     */
    static async verifySessionListed(page: Page, sessionTitle: string) {
        Logger.assertion(`Verifying session in list: ${sessionTitle}`);
        const groupDetails = new GroupDetailsPage(page);
        await groupDetails.verifySessionExists(sessionTitle);
        Logger.success('Session verified in listing');
    }

    // --------------------------------------------------
    // NEGATIVE SCENARIOS
    // Each method is fully self-contained: it opens its own modal instance
    // and closes it on completion, so no scenario depends on state left
    // behind by createSession() or by another negative scenario.
    // --------------------------------------------------

    private static async openScheduleSessionModal(page: Page): Promise<CreateSessionModal> {
        const groupDetails = new GroupDetailsPage(page);
        const sessionModal = new CreateSessionModal(page);

        await groupDetails.clickScheduleSession();
        await sessionModal.waitForVisible();

        return sessionModal;
    }

    private static async runNegativeScenario(
        sessionModal: CreateSessionModal,
        options: {
            setup?: () => Promise<void>;
            clear?: () => Promise<void>;
            assertion?: () => Promise<void>;
            successMessage: string;
        }
    ): Promise<void> {

        // Always ensure base valid state first
        await sessionModal.fillRequiredFields({
            title: DataGenerator.generateSessionName(),
            description: DataGenerator.description(),
        });

        // Optional custom setup (time rules, invalid combinations, etc.)
        if (options.setup) {
            await options.setup();
        }

        // Optional field clearing (for required field validations)
        if (options.clear) {
            await options.clear();
        }

        // Validate submission is blocked and modal stays open
        await sessionModal.verifySubmitButtonDisabled();
        await sessionModal.expectModalStillOpen();

        if (options.assertion) {
            await options.assertion();
        }

        Logger.success(options.successMessage);
    }

    /**
     * Negative: an empty title must block submission via native validation.
     */
    static async verifyMissingTitleValidation(page: Page): Promise<void> {
        const sessionModal = await this.openScheduleSessionModal(page);

        await this.runNegativeScenario(sessionModal, {
            clear: () => sessionModal.clearTitle(),
            assertion: () => sessionModal.expectTitleValidationError(),
            successMessage: 'Title required validation displayed',
        });

        await sessionModal.close();
    }

    /**
     * Negative: a start time after the end time must be rejected.
     */
    static async verifyStartTimeAfterEndTimeValidation(page: Page): Promise<void> {
        const sessionModal = await this.openScheduleSessionModal(page);

        await this.runNegativeScenario(sessionModal, {
            setup: async () => {
                await sessionModal.setStartTime('11:00 AM');
                await sessionModal.setEndTime('10:00 AM');
            },
            assertion: async () => {
                await sessionModal.expectValidationErrorMessage(MESSAGES.SESSION.START_BEFORE_END);
                await sessionModal.expectValidationErrorMessage(MESSAGES.SESSION.END_AFTER_START);
            },
            successMessage: 'Time range validation displayed',
        });

        await sessionModal.close();
    }

    /**
     * Negative: equal start and end times must be rejected.
     */
    static async verifyEqualStartEndTimeValidation(page: Page): Promise<void> {
        const sessionModal = await this.openScheduleSessionModal(page);

        await this.runNegativeScenario(sessionModal, {
            setup: async () => {
                await sessionModal.setStartTime('10:00 AM');
                await sessionModal.setEndTime('10:00 AM');
            },
            assertion: async () => {
                await sessionModal.expectValidationErrorMessage(MESSAGES.SESSION.START_BEFORE_END);
                await sessionModal.expectValidationErrorMessage(MESSAGES.SESSION.END_AFTER_START);
            },
            successMessage: 'Equal start/end time validation displayed',
        });

        await sessionModal.close();
    }

    static async verifyInvalidDateValidation(page: Page): Promise<void> {
        const sessionModal = await this.openScheduleSessionModal(page);

        await this.runNegativeScenario(sessionModal, {
            clear: () => sessionModal.clearDate(),
            successMessage: 'Invalid date disables session submission',
        });

        await sessionModal.close();
    }
}
