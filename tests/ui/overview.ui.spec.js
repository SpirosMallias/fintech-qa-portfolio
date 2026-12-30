// UI test: the accounts overview shows the same numbers as the API (UI <-> backend consistency).
const { test, expect } = require('../../src/fixtures/test-fixtures');
const { toCents } = require('../../src/utils/money');

test.describe('Accounts overview (UI)', () => {
  test('UI-08 overview balances and total match the API', async ({ loggedInPage, overviewPage, api, customerWithTwoAccounts: c }) => {
    await overviewPage.open();

    const uiBalances = await overviewPage.getBalances();
    const apiAccounts = await api.getAccountsJson(c.id);

    expect([...uiBalances.keys()].sort()).toEqual(apiAccounts.map((a) => a.id).sort());
    for (const account of apiAccounts) {
      expect(uiBalances.get(account.id), `balance of ${account.id}`).toBe(toCents(account.balance));
    }
    const sum = [...uiBalances.values()].reduce((a, b) => a + b, 0);
    expect(await overviewPage.getTotalCents()).toBe(sum);
  });
});
