import { test, expect } from '../../../lib/fixtures/index';
import { MyGroupsPage } from '../../../lib/pages/dashboard/MyGroupsPage';
import { UI_CONSTANTS } from '../../../lib/data/constants/ui-constants';
import { Logger } from '../../../lib/utils/Logger';
import { ROUTE_PATHS } from '../../../config/urls';

/**
 * My Groups Page — Filter Tab Navigation & Content
 * -------------------------------------------------
 * Validates all four filter tabs (All Groups / My Groups / Joined / Following)
 * for both empty state and actual group card content.
 *
 * DOM-verified 2026-05-14 via automated capture script.
 * Cards use [data-testid="group-card"] inside .group-scroll.
 * Empty state is identical across all tabs.
 *
 * EXECUTION: fully parallel — each test gets its own page via fixture.
 * Video / screenshot / trace auto-retained on failure by global config.
 *
 * AUTH STRATEGY
 *   leader.json           → has cards on All Groups / My Groups / Joined / Following
 *   leader_functional.json → shows empty state on all four tabs (no Stripe connected)
 */

// ─────────────────────────────────────────────────────────────────────────────
// FILTER BAR
// ─────────────────────────────────────────────────────────────────────────────

test.describe('My Groups — Filter Bar', { tag: ['@smoke', '@leader', '@mygroups'] }, () => {
    test.use({ storageState: 'storage/auth/leader.json' });

    test('MGT-01: All four filter buttons are visible on the My Groups page', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.verifyAllFiltersVisible();
        Logger.success('All four filter buttons confirmed: All Groups | My Groups | Joined | Following');
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// ALL GROUPS TAB — EMPTY STATE
// ─────────────────────────────────────────────────────────────────────────────

test.describe('My Groups — All Groups Tab — Empty State', { tag: ['@smoke', '@leader', '@mygroups'] }, () => {
    test.use({ storageState: 'storage/auth/leader_functional.json' });

    test('MGT-02: All Groups empty state — Connect Stripe banner is visible', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.verifyConnectStripeBannerVisible();
    });

    test('MGT-03: All Groups empty state — Most Requested Groups section is visible', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.verifyMostRequestedVisible();
    });

    test('MGT-04: All Groups empty state — Submit your request button is visible', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.verifySubmitRequestButtonVisible();
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// ALL GROUPS TAB — GROUP CARDS
// ─────────────────────────────────────────────────────────────────────────────

test.describe('My Groups — All Groups Tab — Group Cards', { tag: ['@smoke', '@leader', '@mygroups'] }, () => {
    test.use({ storageState: 'storage/auth/leader.json' });

    test('MGT-05: All Groups — at least one group card is visible', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.verifyGroupCardsVisible();
    });

    test('MGT-06: All Groups — each visible card has a name and cover image', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.verifyGroupCardsVisible();
        await myGroupsPage.verifyEachCardHasNameAndImage();
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// MY GROUPS TAB — EMPTY STATE
// ─────────────────────────────────────────────────────────────────────────────

test.describe('My Groups — My Groups Tab — Empty State', { tag: ['@smoke', '@leader', '@mygroups'] }, () => {
    test.use({ storageState: 'storage/auth/leader_functional.json' });

    test('MGT-07: My Groups tab — click filter then empty state is visible', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.clickFilter(UI_CONSTANTS.GROUPS.FILTERS.MY_GROUPS);
        await expect(page).toHaveURL(new RegExp(ROUTE_PATHS.MYGROUP));
        await myGroupsPage.verifyEmptyStateVisible();
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// MY GROUPS TAB — GROUP CARDS
// ─────────────────────────────────────────────────────────────────────────────

test.describe('My Groups — My Groups Tab — Group Cards', { tag: ['@smoke', '@leader', '@mygroups'] }, () => {
    test.use({ storageState: 'storage/auth/leader.json' });

    test('MGT-08: My Groups tab — click filter then group cards are visible', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.clickFilter(UI_CONSTANTS.GROUPS.FILTERS.MY_GROUPS);
        await expect(page).toHaveURL(new RegExp(ROUTE_PATHS.MYGROUP));
        await myGroupsPage.verifyGroupCardsVisible();
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// JOINED TAB — EMPTY STATE
// ─────────────────────────────────────────────────────────────────────────────

test.describe('My Groups — Joined Tab — Empty State', { tag: ['@smoke', '@leader', '@mygroups'] }, () => {
    test.use({ storageState: 'storage/auth/leader_functional.json' });

    test('MGT-09: Joined tab — click filter then empty state is visible', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.clickFilter(UI_CONSTANTS.GROUPS.FILTERS.JOINED);
        await expect(page).toHaveURL(new RegExp(ROUTE_PATHS.MYGROUP));
        await myGroupsPage.verifyEmptyStateVisible();
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// JOINED TAB — GROUP CARDS
// ─────────────────────────────────────────────────────────────────────────────

test.describe('My Groups — Joined Tab — Group Cards', { tag: ['@smoke', '@leader', '@mygroups'] }, () => {
    test.use({ storageState: 'storage/auth/leader.json' });

    test('MGT-10: Joined tab — click filter then group cards are visible', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.clickFilter(UI_CONSTANTS.GROUPS.FILTERS.JOINED);
        await expect(page).toHaveURL(new RegExp(ROUTE_PATHS.MYGROUP));
        await myGroupsPage.verifyGroupCardsVisible();
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// FOLLOWING TAB — EMPTY STATE
// ─────────────────────────────────────────────────────────────────────────────

test.describe('My Groups — Following Tab — Empty State', { tag: ['@smoke', '@leader', '@mygroups'] }, () => {
    test.use({ storageState: 'storage/auth/leader_functional.json' });

    test('MGT-11: Following tab — click filter then empty state is visible', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.clickFilter(UI_CONSTANTS.GROUPS.FILTERS.FOLLOWING);
        await expect(page).toHaveURL(new RegExp(ROUTE_PATHS.MYGROUP));
        await myGroupsPage.verifyEmptyStateVisible();
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// FOLLOWING TAB — GROUP CARDS
// ─────────────────────────────────────────────────────────────────────────────

test.describe('My Groups — Following Tab — Group Cards', { tag: ['@smoke', '@leader', '@mygroups'] }, () => {
    test.use({ storageState: 'storage/auth/leader.json' });

    test('MGT-12: Following tab — click filter then group cards are visible', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.clickFilter(UI_CONSTANTS.GROUPS.FILTERS.FOLLOWING);
        await expect(page).toHaveURL(new RegExp(ROUTE_PATHS.MYGROUP));
        await myGroupsPage.verifyGroupCardsVisible();
    });

    test('MGT-13: Following tab — each card has a Remove interest action', async ({ page }) => {
        const myGroupsPage = new MyGroupsPage(page);
        await myGroupsPage.openMyGroups(true);
        await myGroupsPage.clickFilter(UI_CONSTANTS.GROUPS.FILTERS.FOLLOWING);
        await myGroupsPage.verifyGroupCardsVisible();
        await myGroupsPage.verifyFollowingCardsHaveRemoveInterest();
    });
});
