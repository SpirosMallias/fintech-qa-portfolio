// UI tests: customer registration (positive + negative).
const { test, expect } = require('../../src/fixtures/test-fixtures');
const { buildCustomer } = require('../../src/data/testDataFactory');

test.describe('Registration (UI)', () => {
  test('UI-05 new customer can register and is logged in automatically', async ({ registerPage, overviewPage }) => {
    const customer = buildCustomer();
    await registerPage.open();
    await registerPage.register(customer);

    await expect(registerPage.title).toHaveText(`Welcome ${customer.username}`);
    await expect(registerPage.page.locator('#rightPanel')).toContainText('Your account was created successfully. You are now logged in.');

    // New customer gets exactly one account.
    await overviewPage.open();
    await expect(overviewPage.accountRows).toHaveCount(1);
  });

  test('UI-06 registering an existing username is rejected', async ({ registerPage, bankCustomer }) => {
    await registerPage.open();
    await registerPage.register(buildCustomer({ username: bankCustomer.username }));

    await expect(registerPage.fieldError('customer.username')).toHaveText('This username already exists.');
  });

  test('UI-07 password confirmation mismatch is rejected', async ({ registerPage }) => {
    const customer = buildCustomer();
    await registerPage.open();
    await registerPage.register({ ...customer, confirmPassword: `${customer.password}-typo` });

    await expect(registerPage.fieldError('repeatedPassword')).toHaveText('Passwords did not match.');
  });
});
