// UI tests: login, logout and access control.
const { test, expect } = require('../../src/fixtures/test-fixtures');

test.describe('Login & session (UI)', () => {
  test('UI-01 customer can log in with valid credentials', async ({ page, loginPage, overviewPage, bankCustomer }) => {
    await loginPage.open();
    await loginPage.login(bankCustomer.username, bankCustomer.password);

    await expect(page).toHaveURL(/overview\.htm/);
    await expect(overviewPage.title).toHaveText('Accounts Overview');
    await expect(overviewPage.welcomeText).toContainText(`${bankCustomer.firstName} ${bankCustomer.lastName}`);
  });

  test('UI-02 wrong password shows an error and does not log in', async ({ page, loginPage, bankCustomer }) => {
    await loginPage.open();
    await loginPage.login(bankCustomer.username, 'definitely-wrong-password');

    await expect(loginPage.errorMessage).toHaveText('The username and password could not be verified.');
    await expect(page).not.toHaveURL(/overview\.htm/);
    await expect(loginPage.logoutLink).toHaveCount(0);
  });

  test('UI-03 empty username and password are rejected', async ({ loginPage }) => {
    await loginPage.open();
    await loginPage.login('', '');

    await expect(loginPage.errorMessage).toHaveText('Please enter a username and password.');
  });

  test('UI-04 after logout, protected pages are no longer accessible', async ({ page, loginPage, bankCustomer }) => {
    await loginPage.open();
    await loginPage.login(bankCustomer.username, bankCustomer.password);
    await expect(page).toHaveURL(/overview\.htm/);

    await loginPage.logout();
    await expect(loginPage.usernameInput).toBeVisible();

    // Browser "back"/direct URL must not show account data any more.
    // (We assert on content, not on the URL, so the check is valid whether the app redirects or shows an error page.)
    await page.goto('overview.htm');
    await expect(page.locator('#accountTable')).toHaveCount(0);
    await expect(loginPage.usernameInput).toBeVisible();
  });
});
