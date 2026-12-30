// UI tests: Bill Pay page, including double-submit (duplicate payment) protection.
const { test, expect } = require('../../src/fixtures/test-fixtures');
const { buildPayee } = require('../../src/data/testDataFactory');

test.describe('Bill pay (UI)', () => {
  test('UI-14 successful bill payment shows confirmation and debits the account', async ({ loggedInPage, billPayPage, api, customerWithTwoAccounts: c }) => {
    const payee = buildPayee();
    const before = await api.getBalanceCents(c.fromAccountId);

    await billPayPage.open();
    await billPayPage.fillPayment({ payee, amount: '64.99', fromAccountId: c.fromAccountId });
    await billPayPage.send();

    await expect(billPayPage.resultPanel).toBeVisible();
    await expect(billPayPage.resultPanel.locator('h1')).toHaveText('Bill Payment Complete');
    await expect(billPayPage.payeeNameResult).toHaveText(payee.name);
    await expect(billPayPage.amountResult).toHaveText('$64.99');
    await expect(billPayPage.fromAccountResult).toHaveText(String(c.fromAccountId));
    expect(await api.getBalanceCents(c.fromAccountId)).toBe(before - 6499);
  });

  test('UI-15 double-clicking "Send Payment" charges the customer only once', { tag: '@local-only' }, async ({ loggedInPage, billPayPage, api, customerWithTwoAccounts: c }) => {
    const payee = buildPayee();
    const before = await api.getBalanceCents(c.fromAccountId);

    await billPayPage.open();
    await billPayPage.fillPayment({ payee, amount: '30.00', fromAccountId: c.fromAccountId });
    await billPayPage.sendButton.dblclick();

    await expect(billPayPage.resultPanel).toBeVisible();
    expect(await api.getBalanceCents(c.fromAccountId)).toBe(before - 3000);
    const payments = (await (await api.getTransactions(c.fromAccountId)).json()).filter(
      (t) => t.description === `Bill Payment to ${payee.name}`
    );
    expect(payments).toHaveLength(1);
  });
});
