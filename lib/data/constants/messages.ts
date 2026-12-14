/**
 * Centralized Enterprise Message Repository
 * ----------------------------------------
 * User-facing dynamic messages ONLY:
 * Success toasts, error notifications, validation, and confirmations.
 */

export const MESSAGES = {
    AUTH: {
        LOGIN: {
            INVALID_CREDENTIALS: "The username/email or password you've entered is incorrect.",
        },
        REGISTRATION: {
            EMAIL_CONFIRMED: 'Email Verified Successfully',
            PASSWORD_VISIBILITY_ERROR: 'Password visibility mismatch: expected type',
            EMAIL_UNAVAILABLE: 'An account with this email already exists.',


            OTP_RESENT: 'email sent',
            FIRST_NAME_INVALID: 'Only letters and underscores are allowed.',
            LAST_NAME_INVALID: 'Only letters and underscores are allowed.',
            FIRST_NAME_REQUIRED: 'First name is required.',
            LAST_NAME_REQUIRED: 'Last name is required.',
            EMAIL_REQUIRED: 'Email is required.',
            PASSWORD_REQUIRED: 'Password is required.',
        },

        FORGOT_PASSWORD: {
            SUCCESS: 'Password reset sent successfully',
        },
        RESET_PASSWORD: {
            SUCCESS: 'Success: Password Changed Successfully',
        }
    },

    GROUPS: {
        CREATED_SUCCESS: 'Group created successfully!',
        ACTIVE_LIMIT_HEADING: "You've reached your active group limit",
        ACTIVE_LIMIT_ACTIVE_PLAN: "Your current plan allows 1 active group only.\nTo create another group, you'll need to upgrade your plan.",
        ACTIVE_LIMIT_MULTI_PLAN: 'Your current plan allows 3 active groups only.',
    },

    DASHBOARD: {
        NO_GROUPS: "We're sorry — this group doesn't exist yet.",
    },

    PAYMENT: {
        TYPE_SET_SUCCESS: 'payment type set successfully',
        SUCCESS: 'payment was successful!',
    },

    CHAT: {
        NEW_MESSAGE: 'New Message',
    },

    SESSION: {
        START_BEFORE_END: 'Start time must be before end time',
        END_AFTER_START: 'End time must be after start time',
    },

    PLAN_BILLING: {
        DOWNGRADE_SUCCESS: 'moved to listing',
        // Group Transition (3-dot Subscription Options menu) toasts
        GROUP_DOWNGRADED_SUCCESS: 'Group Downgraded to Listing Successfully',
        GROUP_DELETED_SUCCESS: 'Subscription canceled and Group Deleted Successfully',
        // Multi-Group ($49) → Active Group ($19) downgrade success.
        // ⚠️ DOM-unverified (from screenshots 2026-06-09) — best-effort toast match; refine to the real text.
        MULTI_GROUP_DOWNGRADE_SUCCESS: /downgrad|deleted/i,
    },
} as const;
