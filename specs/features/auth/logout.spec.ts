import { test } from '../../../lib/fixtures/index';
import { AuthHelper } from '../../../lib/helpers/AuthHelper';
import { AssertionHelper } from '../../../lib/helpers/AssertionHelper';
import { NavigationHelper } from '../../../lib/helpers/NavigationHelper';
import { LoginPage } from '../../../lib/pages/auth/LoginPage';
import { Logger } from '../../../lib/utils/Logger';

test.describe('Logout – User can log out and access is revoked', { tag: ['@auth'] }, () => {

    test(
        'Member can log out and is redirected to login',
        { tag: ['@smoke', '@member'] },
        async ({ memberPage }) => {
            // 1. Ensure on Dashboard
            await NavigationHelper.gotoDashboard(memberPage);
            await AssertionHelper.verifyDashboardLoaded(memberPage);

            // 2. Perform Logout
            await AuthHelper.logout(memberPage);

            // 3. Verify redirection to Login page
            await new LoginPage(memberPage).verifyLoginPageVisible();

            Logger.success('Logout test case passed: User successfully logged out');
        }
    );
});
