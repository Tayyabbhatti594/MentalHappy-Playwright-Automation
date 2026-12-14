import { defineConfig } from '@playwright/test';
import { ENV } from './config/env';
import { DEFAULT_BROWSER } from './config/browser';

const isCI = ENV.IS_CI;

export default defineConfig({
  testDir: './specs',
  globalSetup: './lib/utils/global-setup.ts',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,

  forbidOnly: isCI,          // CI: block test.only  | Local: allow for debugging
  retries: isCI ? 1 : 0,    // CI: 1 retry for infrastructure variance | Local: zero tolerance for immediate feedback
  workers: isCI ? 3 : 2,    // CI: full parallelism | Local: lighter load

  outputDir: 'test-results',

  reporter: [
    ['list'],
    ['html', { open: isCI ? 'never' : 'always' }],  // CI: never | Local: auto-open after run
    ['allure-playwright', { outputFolder: 'allure-results' }],
    ['junit', { outputFile: 'test-results/results.xml' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],

  use: {
    ...DEFAULT_BROWSER,
    baseURL: ENV.BASE_URL,
    // Force Full HD Desktop view — prevents responsive UI changes (text shortening, menu collapsing)
    viewport: { width: 1920, height: 1080 },
    launchOptions: {
      args: ['--start-maximized']
    },
    headless: isCI,           // CI: headless | Local: headed (visible browser)
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 20_000,
    navigationTimeout: 40_000,
  },

  projects: [
    {
      name: 'setup-auth',
      testMatch: /.*\.setup\.ts/,
      testIgnore: [/.*leader-(functional|lifecycle|active-plan-transition|active-group-transition|multi-group-downgrade|multi-group-transition)\.setup\.ts/],
    },

    {
      name: 'setup-leader-functional',
      testMatch: /specs\/setup\/leader-functional\.setup\.ts/,
      dependencies: ['setup-auth'],
    },

    {
      name: 'setup-leader-lifecycle',
      testMatch: /specs\/setup\/leader-lifecycle\.setup\.ts/,
      dependencies: ['setup-auth'],
    },

    {
      name: 'setup-leader-active-plan-transition',
      testMatch: /specs\/setup\/leader-active-plan-transition\.setup\.ts/,
      dependencies: ['setup-auth'],
    },

    {
      name: 'setup-leader-active-group-transition',
      testMatch: /specs\/setup\/leader-active-group-transition\.setup\.ts/,
      dependencies: ['setup-auth'],
    },

    {
      name: 'setup-leader-multi-group-downgrade',
      testMatch: /specs\/setup\/leader-multi-group-downgrade\.setup\.ts/,
      dependencies: ['setup-auth'],
    },

    {
      name: 'setup-leader-multi-group-transition',
      testMatch: /specs\/setup\/leader-multi-group-transition\.setup\.ts/,
      dependencies: ['setup-auth'],
    },

    {
      name: 'setup-member-subscribed',
      testMatch: /specs\/features\/group\/group-join-flow\.spec\.ts/,
      dependencies: ['setup-auth'],
    },

    // Plan Transitions — all PLAN-level changes (Serial, consumed state).
    //   active-plan-transition.spec.ts     → $19 ↔ Listing ↔ $49 (reversible, own account)
    //   multi-group-plan-downgrade.spec.ts → $49 → $19 group-selection (destructive, own account)
    // Each spec uses its own dedicated account, so the two files are state-isolated.
    {
      name: 'plan-transition',
      use: { ...DEFAULT_BROWSER, video: 'retain-on-failure' },
      dependencies: ['setup-leader-active-plan-transition', 'setup-leader-multi-group-downgrade'],
      testMatch: /specs\/features\/transitions\/(active-plan-transition|multi-group-plan-downgrade)\.spec\.ts/,
      fullyParallel: false,
    },

    // Group Transitions — per-group state changes (Serial, consumed state).
    //   active-group-transition.spec.ts → single Active group (Downgrade · Reactivate · Cancel & Delete)
    //   multi-group-transition.spec.ts  → per-group menu on a Multi-Group account (own dedicated account)
    {
      name: 'group-transition',
      use: { ...DEFAULT_BROWSER, video: 'retain-on-failure' },
      dependencies: ['setup-leader-active-group-transition', 'setup-leader-multi-group-transition'],
      testMatch: /specs\/features\/transitions\/(active-group-transition|multi-group-transition)\.spec\.ts/,
      fullyParallel: false,
    },

    // Group Lifecycle (Serial)
    {
      name: 'group-lifecycle',
      use: { ...DEFAULT_BROWSER, video: 'retain-on-failure' },
      dependencies: ['setup-leader-lifecycle'],
      testMatch: /specs\/features\/group\/group-lifecycle\.spec\.ts/,
      fullyParallel: false, // Maintain serial execution within file as requested
    },

    // Auth & Onboarding suite — isolated from payment provisioning.
    // Depends only on setup-auth (member + leader sessions); never pulls in
    // setup-leader-functional, so no Stripe/payment runs in the Auth CI workflow.
    {
      name: 'auth',
      use: { ...DEFAULT_BROWSER, video: 'retain-on-failure' },
      dependencies: ['setup-auth'],
      testMatch: /specs\/features\/(auth|onboarding)\/.*/,
      fullyParallel: true,
    },

    // Parallel-safe isolated tests (existing + new onboarding/hosting/payment specs)
    {
      name: 'default',
      use: { ...DEFAULT_BROWSER, video: 'retain-on-failure' },
      dependencies: ['setup-auth', 'setup-leader-functional'],
      testIgnore: [
        /.*\.setup\.ts/,
        /specs\/features\/flows\/.*/,
        /specs\/features\/group\/group-lifecycle\.spec\.ts/,
        /specs\/features\/group\/group-join-flow\.spec\.ts/,
        /specs\/features\/chat\/.*/,
        /specs\/features\/session\/.*/,
        // Auth & onboarding specs run in the dedicated 'auth' project (setup-auth
        // only) — kept out of default so they never depend on payment provisioning.
        /specs\/features\/auth\/.*/,
        /specs\/features\/onboarding\/.*/,
        // All transition specs run in dedicated serial projects (own consumed accounts)
        // — never in the parallel default project.
        /specs\/features\/transitions\/.*/,
      ],
      fullyParallel: true,
    },

    // Chat flows — require subscribed member fixture (member_subscribed.json)
    {
      name: 'chat',
      use: { ...DEFAULT_BROWSER, video: 'retain-on-failure' },
      dependencies: ['setup-member-subscribed'],
      testMatch: /specs\/features\/chat\/.*/,
      fullyParallel: true,
    },

    // Full E2E Journey Flows — each file runs serial, files run in parallel
    {
      name: 'e2e-flows',
      use: { ...DEFAULT_BROWSER, video: 'retain-on-failure' },
      dependencies: ['setup-auth'],
      testMatch: /specs\/features\/flows\/.*/,
      fullyParallel: false,
      workers: 2,
    },

    // Session E2E flows — multi-user serial flows (leader + member), setup-auth only
    {
      name: 'session',
      use: { ...DEFAULT_BROWSER, video: 'retain-on-failure' },
      dependencies: ['setup-auth'],
      testMatch: /specs\/features\/session\/.*/,
      fullyParallel: false,
    },
  ],
});
