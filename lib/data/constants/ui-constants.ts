/**
 * UI Structural Text Repository
 * ----------------------------
 * Headers, labels, buttons, placeholders, and static structural text.
 */

export const UI_CONSTANTS = {
    AUTH: {
        LOGIN: {
            HEADING: 'Welcome Back!',
            BUTTON: 'Log in',
            EMAIL_LABEL: 'Email or Username',
            PASSWORD_LABEL: 'Password',
            SIGN_UP_LINK: 'Sign Up',
            FORGOT_PASSWORD_LINK: 'Forgot Password?',
        },
        REGISTRATION: {
            HEADING: 'Create an Account',
            FIRST_NAME_LABEL: 'First Name',
            LAST_NAME_LABEL: 'Last Name',
            EMAIL_LABEL: 'Email',
            PASSWORD_LABEL: 'Password',
            CREATE_ACCOUNT_BUTTON: 'Create Account',
            VERIFY_EMAIL_BUTTON: 'verify email',
            RESEND_OTP_BUTTON: 'resend code',
        },
        FORGOT_PASSWORD: {
            HEADING: 'Forgot password',
            EMAIL_LABEL: 'Email',
            RESET_BUTTON: 'Send Reset Link',
            BACK_TO_LOGIN_LINK: 'Back To Log In',
            CHECK_INBOX_HEADING: 'Check your inbox',
            RESEND_TEXT: "Didn't receive an email?",
            RESEND_TIMER_PREFIX: 'Resend in',
        },
        RESET_PASSWORD: {
            HEADING: 'Create a new password',
            PASSWORD_NAME: 'password',
            CONFIRM_PASSWORD_NAME: 'password-confirm',
            CONFIRM_BUTTON: 'Reset Password',
        },
        ONBOARDING: {
            CONTINUE_AS_LEADER: 'Continue as a Group Leader',
            EXPLORE_GROUPS: 'Explore support groups',
            CONTINUE: 'Continue',
            SKIP: 'Skip',
            LEADER_INTRO: 'Tell us a bit about your background',
            MEMBER_INTRO: 'What kind of support are you looking for',
        },
        MAILINATOR_RESET_LINK: 'reset password',
        LABELS: {
            USER_MENU: 'User menu',
            LOGOUT: 'Logout',
        },
    },
    DASHBOARD: {
        // Robust Regex handles "Create Your Support Group", "+ Create Group", and icon-only states:
        START_GROUP_LINK: /Create.*Group/i,
        FIND_SUPPORT_GROUP_BUTTON: /Explore|Find.*Group/i,
        SEARCH_PLACEHOLDER: 'Search for groups names or leaders',
    },
    CHAT: {
        BUTTONS: {
            CLOSE: 'close',
            ACTION_MENU: 'chat box action menu',
            SEND_MESSAGE: 'Send message'
        },
        MENU_ITEMS: {
            SCHEDULE_SESSION: 'schedule a session'
        },
        HEADINGS: {
            SCHEDULE_SESSION: 'schedule a session'
        }
    },
    GROUPS: {
        FILTERS: {
            ALL_GROUPS: 'All Groups',
            MY_GROUPS: 'My Groups',
            JOINED: 'Joined',
            FOLLOWING: 'Following',
        },
        EMPTY_STATES: {
            ALL_GROUPS: {
                CONNECT_STRIPE: 'Connect Your Stripe Account',
                MOST_REQUESTED: 'Most Requested Groups',
                SUBMIT_REQUEST: 'Submit your request',
            },
            // MY_GROUPS, JOINED, FOLLOWING: populated as HTML is provided
        },
        STATUS: {
            ACTIVATE: 'activate your group',
            INTERESTED: "i'm interested"
        },
        HOSTING: {
            // ⚠️ DOM-verified labels (2026-02-24):
            FREE_CTA: 'Get Group Listing',   // was 'Go to Group' — corrected from capture
            ACTIVE_CTA: 'Upgrade to Active Group',
            MULTI_CTA: 'Upgrade to Multi-Group',
            ACTIVE_PLAN_PRICE: '$19',
            MULTI_GROUP_PLAN_PRICE: '$49',
            PAY_NOW: 'Pay Now',
            DO_THIS_LATER: 'Do this Later',
            // Payment success popup buttons:
            SET_UP_GROUP: 'Set Up Group',    // exact case from DOM
            DO_THIS_LATER_POPUP: 'Do this later', // lowercase 'l' confirmed from popup DOM
            DOWNGRADE_CTA: 'Downgrade',            // label on Free plan card when user already has Active/Multi plan
            CURRENT_PLAN_LABEL: 'Current Plan',    // disabled state label on the user's current plan card
        },
        TABS: {
            JOINED: 'joined groups'
        },
        EMPTY_STATE: /haven't joined any groups yet/i,
        BUTTONS: {
            PAY_AND_ACTIVATE: 'pay and activate group'
        },
        MEMBERS_REGEX: 'Members?',
        LIMIT_MODAL: {
            OK_BUTTON: 'OK',
            CANCEL_BUTTON: 'Cancel',
            UPGRADE_BUTTON: 'Upgrade to Multi',
        },
        CREATE: {
            INPUTS: {
                NAME: 'Group name',
                SCHEDULE: 'Group Schedule',            // retained — not in updated flow
                DISPLAY_NAME: 'displayName',           // name attr — Professional Background tab (DOM-verified)
                PROFESSIONAL_ROLE: 'professionalRole', // name attr — Professional Background tab (DOM-verified)
            },
            BUTTONS: {
                SUBMIT_GROUP: 'Submit Group',          // retained for compatibility
                SELECT_TAGS: 'Select Tags',            // retained for compatibility
                DONE: 'Done',                          // retained for compatibility
                CONTINUE: 'Continue',                  // Tab 1 & Tab 2 navigation button (DOM-verified)
                LAUNCH_GROUP: 'Launch Group',          // Tab 3 final submit button (DOM-verified)
                UPLOAD_PHOTO: 'Upload Photo',          // Profile photo trigger button (DOM-verified)
            },
            TEXT: {
                DESCRIPTION_LABEL: 'Group Description',       // updated to match actual DOM label
                COVER_IMAGE_LABEL: 'Cover Image',             // Tab 1 cover image field label (DOM-verified)
                PHOTO_PROFILE_LABEL: 'Photo Profile',         // Tab 2 profile photo field label (DOM-verified)
                PROFESSIONAL_BIO_LABEL: 'Professional Bio',   // Tab 2 bio field label (DOM-verified)
            }
        }
    },
    SESSION: {
        SCHEDULE_SESSION: 'schedule a session',
        DATE_INPUT: 'input[name="date"]',
        TITLE_INPUT: 'input[name="title"]',
        START_TIME_INPUT: 'input[name="startDate"]',
        END_TIME_INPUT: 'input[name="endDate"]',
        VALIDATION_ERROR_SELECTOR:
            '.chakra-form__error-message',
        DESCRIPTION_EDITOR: '[data-lexical-editor="true"]',
    },
    PAYMENT: {
        SETTINGS: {
            BUTTONS: {
                SAVE: 'Save Payment Settings'
            },
            DROPDOWN: {
                TYPE: 'paymentType'
            }
        }
    },
    COMMON: {
        CLOSE: 'close',
    },
    PLAN_BILLING: {
        SECTION_HEADING: 'My Subscriptions',
        CHANGE_PLAN_BUTTON: 'Change Plan',
        SUBSCRIPTION_OPTIONS_ARIA: 'Subscription options',
        GROUP_OPTIONS_ARIA: 'Group options',
        // Plan-level "Cancel Subscription" (Multi-Group): cancels the whole $49 plan and moves
        // ALL active groups to Listing. The menu item, modal aria-label, and confirm button
        // all share this accessible name. DOM-verified 2026-06-11.
        CANCEL_SUBSCRIPTION_ARIA: 'Cancel Subscription',
        CANCEL_SUBSCRIPTION_MODAL_HEADING: 'Cancel Subscription?',
        KEEP_MY_PLAN_BUTTON: 'Keep My Plan',
        // After cancelling the subscription, the plan card relabels to "Listing Group" and its
        // groups stay listed in Listing status (they are NOT removed, unlike a per-group downgrade).
        LISTING_GROUP_PLAN_LABEL: 'Listing Group',
        DOWNGRADE_TO_LISTING: 'Downgrade to Listing',
        DOWNGRADE_PAGE_HEADING: 'Downgrade to 1 Listing Group Plan (Free)',
        DOWNGRADE_BUTTON: 'Downgrade',
        MOVE_TO_LISTING_HEADING: 'Move this Group to Listing',
        POLICY_TEXT: 'By continuing, you agree to the Mental Happy policy',
        DELETE_AND_DOWNGRADE: 'Delete and Downgrade',
        CANCEL_BUTTON: 'Cancel',
        // Group Transition (3-dot Subscription Options menu) — DOM-verified 2026-05-24
        CANCEL_AND_DELETE_GROUP: 'Cancel & Delete Group',  // visible text (used for assertions)
        CANCEL_AND_DELETE_GROUP_ARIA: 'Cancel and delete group',  // aria-label (used by getByRole; differs from visible text)
        REACTIVATE_SUBSCRIPTION: 'Reactivate Subscription',
        UPGRADE_TO_ACTIVE_GROUP: 'Upgrade to Active Group',
        MOVE_TO_LISTING_MODAL_HEADING: 'Move Group to Listing Mode?',
        CANCEL_DELETE_MODAL_HEADING: 'Cancel Subscription & delete this Group Permanently?',
        DELETE_GROUP_BUTTON: 'Delete Group',
        KEEP_MY_GROUP_BUTTON: 'Keep My Group',
        CONTINUE_TO_DELETE_BUTTON: 'Continue to Delete',
        WHY_LEAVING_HEADING: 'Why Are You Leaving?',
        GROUP_STATUS_LISTING: 'Listing',
        GROUP_STATUS_ACTIVE: 'Active',
        GROUP_STATUS_PAUSED: 'Paused',
        // Multi-Group ($49) → Active Group ($19) downgrade — group-selection flow.
        // DOM-verified 2026-06-11 against DOM Files/downgrade-multi-group-selection-page.html
        // + multi-group-downgrade-confirmation-modal.html.
        MULTI_DOWNGRADE: {
            ACTIVE_PLAN_HEADING: 'Downgrade to 1 Active Group Plan',   // left-panel heading (price suffix omitted)
            SELECT_GROUPS_SUFFIX: 'Groups to Delete',                  // right-panel heading: "Select N Groups to Delete"
            ACTION_BUTTON_PREFIX: 'Delete & Downgrade',                // selection-page CTA aria-label: "Delete & Downgrade N Groups"
            CONFIRM_MODAL_SUFFIX: 'Permanently',                       // modal title: "Delete this N Groups Permanently?"
            // Modal confirm button accessible name comes from its aria-label="Delete and Downgrade"
            // (NOTE: "and", not "&" — the selection-page CTA above uses "&"). Verified in the modal DOM.
            CONFIRM_BUTTON: 'Delete and Downgrade',
        },
    },
} as const;
