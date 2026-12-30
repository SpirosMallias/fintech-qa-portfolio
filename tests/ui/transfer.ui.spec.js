// UI tests: Transfer Funds page.
const { test, expect } = require('../../src/fixtures/test-fixtures');

test.describe('Transfer funds (UI)', () => {
  test('UI-09 successful transfer shows confirmation and updates both balances', async ({ loggedInPage, transferPage, overviewPage, customerWithTwoAccounts: c }) => {
    await overviewPage.open();
    const before = await overviewPage.getBalances();

    await transferPage.open();
    await transferPage.transfer({ amount: '75.50', fromAccountId: c.fromAccountId, toAccountId: c.toAccountId });

    await expect(transferPage.resultPanel).toBeVisible();
    await expect(transferPage.resultPanel.locator('h1')).toHaveText('Transfer Complete!');
    await expect(transferPage.amountResult).toHaveText('$75.50');
    await expect(transferPage.fromResult).toHaveText(String(c.fromAccountId));
    await expect(transferPage.toResult).toHaveText(String(c.toAccountId));

    await overviewPage.open();
    const after = await overviewPage.getBalances();
    expect(after.get(c.fromAccountId)).toBe(before.get(c.fromAccountId) - 7550);
    expect(after.get(c.toAccountId)).toBe(before.get(c.toAccountId) + 7550);
  });

  test('UI-10 transfer above the available balance is refused', { tag: '@local-only' }, async ({ loggedInPage, transferPage, api, customerWithTwoAccounts: c }) => {
    const balance = await api.getBalanceCents(c.fromAccountId);

    await transferPage.open();
    await transferPage.transfer({ amount: ((balance + 1) / 100).toFixed(2), fromAccountId: c.fromAccountId, toAccountId: c.toAccountId });

    await expect(transferPage.errorPanel).toBeVisible();
    await expect(transferPage.errorPanel.locator('.error')).toHaveText('Insufficient funds.');
    await expect(transferPage.resultPanel).toBeHidden();
    expect(await api.getBalanceCents(c.fromAccountId)).toBe(balance); // nothing moved
  });

  test('UI-11 empty amount shows a validation message', { tag: '@local-only' }, async ({ loggedInPage, transferPage, customerWithTwoAccounts: c }) => {
    await transferPage.open();
    await transferPage.transfer({ amount: '', fromAccountId: c.fromAccountId, toAccountId: c.toAccountId });

    await expect(transferPage.amountError).toHaveText('The amount cannot be empty.');
    await expect(transferPage.resultPanel).toBeHidden();
  });

  test('UI-12 zero amount is rejected (lower boundary)', { tag: '@local-only' }, async ({ loggedInPage, transferPage, api, customerWithTwoAccounts: c }) => {
    const balance = await api.getBalanceCents(c.fromAccountId);
    await transferPage.open();
    await transferPage.transfer({ amount: '0.00', fromAccountId: c.fromAccountId, toAccountId: c.toAccountId });

    await expect(transferPage.errorPanel.locator('.error')).toHaveText('The amount must be at least $0.01.');
    expect(await api.getBalanceCents(c.fromAccountId)).toBe(balance);
  });

  test('UI-13 completed transfer appears in the account activity of both accounts', async ({ loggedInPage, transferPage, activityPage, customerWithTwoAccounts: c }) => {
    await transferPage.open();
    await transferPage.transfer({ amount: '12.34', fromAccountId: c.fromAccountId, toAccountId: c.toAccountId });
    await expect(transferPage.resultPanel).toBeVisible();

    await activityPage.open(c.fromAccountId);
    await expect(activityPage.transactionRow('Funds Transfer Sent').last()).toContainText('$12.34');

    await activityPage.open(c.toAccountId);
    await expect(activityPage.transactionRow('Funds Transfer Received').last()).toContainText('$12.34');
  });
});
