'use strict';
/**
 * Custom Playwright fixtures. A fixture = reusable setup that a test asks for by name.
 *
 *   test('...', async ({ bankCustomer, transferPage }) => { ... })
 *
 * Playwright creates only the fixtures a test uses, and creates them fresh for every test.
 * That gives us TEST ISOLATION: each test registers its own brand-new customer,
 * so tests never share balances and can run in parallel in any order.
 */
const base = require('@playwright/test');
const { BankApiClient } = require('../api/BankApiClient');
const { buildCustomer } = require('../data/testDataFactory');
const { LoginPage } = require('../pages/LoginPage');
const { RegisterPage } = require('../pages/RegisterPage');
const { OverviewPage } = require('../pages/OverviewPage');
const { ActivityPage } = require('../pages/ActivityPage');
const { TransferPage } = require('../pages/TransferPage');
const { BillPayPage } = require('../pages/BillPayPage');

const test = base.test.extend({
  /** REST client bound to Playwright's per-test request context. */
  api: async ({ request }, use) => {
    await use(new BankApiClient(request));
  },

  /** A freshly registered customer with ONE checking account. */
  bankCustomer: async ({ api }, use) => {
    const data = buildCustomer();
    const customer = await api.registerCustomer(data);
    const [checking] = await api.getAccountsJson(customer.id);
    await use({ ...data, id: customer.id, checkingAccountId: checking.id });
  },

  /** A fresh customer with TWO accounts (checking + savings), ready for transfers. */
  customerWithTwoAccounts: async ({ api, bankCustomer }, use) => {
    const res = await api.createAccount(bankCustomer.id, 1, bankCustomer.checkingAccountId);
    base.expect(res.status(), await res.text()).toBe(200);
    const savings = await res.json();
    await use({ ...bankCustomer, fromAccountId: bankCustomer.checkingAccountId, toAccountId: savings.id });
  },

  /**
   * Browser page that is already logged in as `customerWithTwoAccounts`.
   * Login happens through page.request (shares cookies with the page) - faster than typing
   * into the form, which is covered by its own dedicated login test.
   */
  loggedInPage: async ({ page, customerWithTwoAccounts }, use) => {
    const res = await page.request.post('login.htm', {
      form: { username: customerWithTwoAccounts.username, password: customerWithTwoAccounts.password },
    });
    base.expect(res.ok()).toBeTruthy();
    await use(page);
  },

  // Page Objects
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  registerPage: async ({ page }, use) => use(new RegisterPage(page)),
  overviewPage: async ({ page }, use) => use(new OverviewPage(page)),
  activityPage: async ({ page }, use) => use(new ActivityPage(page)),
  transferPage: async ({ page }, use) => use(new TransferPage(page)),
  billPayPage: async ({ page }, use) => use(new BillPayPage(page)),
});

module.exports = { test, expect: base.expect };
