// API tests: money transfer - happy path, boundaries, insufficient funds and consistency.
const { test, expect } = require('../../src/fixtures/test-fixtures');
const { toCents, totalBalanceCents } = require('../../src/utils/money');

test.describe('Transfer API', () => {
  test('API-05 successful transfer moves the exact amount and records both legs', async ({ api, customerWithTwoAccounts: c }) => {
    const fromBefore = await api.getBalanceCents(c.fromAccountId);
    const toBefore = await api.getBalanceCents(c.toAccountId);

    const res = await api.transfer(c.fromAccountId, c.toAccountId, '123.45');

    expect(res.status()).toBe(200);
    expect(await res.text()).toBe(`Successfully transferred $123.45 from account #${c.fromAccountId} to account #${c.toAccountId}`);
    expect(await api.getBalanceCents(c.fromAccountId)).toBe(fromBefore - 12345);
    expect(await api.getBalanceCents(c.toAccountId)).toBe(toBefore + 12345);

    const debit = (await (await api.getTransactions(c.fromAccountId)).json()).at(-1);
    const credit = (await (await api.getTransactions(c.toAccountId)).json()).at(-1);
    expect(debit).toMatchObject({ type: 'Debit', amount: 123.45, description: 'Funds Transfer Sent' });
    expect(credit).toMatchObject({ type: 'Credit', amount: 123.45, description: 'Funds Transfer Received' });
  });

  test('API-06 transfer amount boundary values (BVA)', { tag: '@local-only' }, async ({ api, customerWithTwoAccounts: c }) => {
    // Fund the account well above the $10,000 limit so only the LIMIT rule is being tested.
    for (let i = 0; i < 2; i++) expect((await api.deposit(c.fromAccountId, '10000.00')).status()).toBe(200);

    const cases = [
      { amount: '-0.01', status: 400, why: 'negative' },
      { amount: '0.00', status: 400, why: 'zero (below minimum)' },
      { amount: '0.01', status: 200, why: 'minimum' },
      { amount: '10000.00', status: 200, why: 'maximum' },
      { amount: '10000.01', status: 400, why: 'just above maximum' },
      { amount: '1.001', status: 400, why: 'three decimals' },
      { amount: 'abc', status: 400, why: 'not a number' },
    ];
    for (const { amount, status, why } of cases) {
      await test.step(`${amount} -> ${status} (${why})`, async () => {
        const before = await api.getBalanceCents(c.fromAccountId);
        const res = await api.transfer(c.fromAccountId, c.toAccountId, amount);
        expect(res.status(), await res.text()).toBe(status);
        const expectedChange = status === 200 ? toCents(amount) : 0;
        expect(await api.getBalanceCents(c.fromAccountId)).toBe(before - expectedChange);
      });
    }
  });

  test('API-07 insufficient funds is rejected and balances stay unchanged', { tag: '@local-only' }, async ({ api, customerWithTwoAccounts: c }) => {
    const balance = await api.getBalanceCents(c.fromAccountId);
    const amountOverBalance = ((balance + 1) / 100).toFixed(2); // balance + $0.01

    const rejected = await api.transfer(c.fromAccountId, c.toAccountId, amountOverBalance);
    expect(rejected.status()).toBe(422);
    expect(await rejected.text()).toBe('Insufficient funds.');
    expect(await api.getBalanceCents(c.fromAccountId)).toBe(balance);

    // Boundary: transferring exactly the full balance is allowed and leaves $0.00.
    const exact = await api.transfer(c.fromAccountId, c.toAccountId, (balance / 100).toFixed(2));
    expect(exact.status()).toBe(200);
    expect(await api.getBalanceCents(c.fromAccountId)).toBe(0);

    // Transfer to the same account is also rejected.
    const same = await api.transfer(c.toAccountId, c.toAccountId, '1.00');
    expect(same.status()).toBe(400);
  });

  test('API-08 concurrent transfers keep balances consistent (no overdraft, no money created)', { tag: '@local-only' }, async ({ api, customerWithTwoAccounts: c }) => {
    const before = await api.getAccountsJson(c.id);
    const fromStart = toCents(before.find((a) => a.id === c.fromAccountId).balance);
    const amountCents = 30_000; // $300.00
    const attempts = 6;
    const canAfford = Math.floor(fromStart / amountCents);

    // Fire all transfers at the same time.
    const results = await Promise.all(
      Array.from({ length: attempts }, () => api.transfer(c.fromAccountId, c.toAccountId, (amountCents / 100).toFixed(2)))
    );
    const succeeded = results.filter((r) => r.status() === 200).length;

    expect(succeeded).toBe(Math.min(canAfford, attempts));
    expect(results.filter((r) => r.status() === 422)).toHaveLength(attempts - succeeded);

    const after = await api.getAccountsJson(c.id);
    // 1. Money is conserved across the customer's accounts.
    expect(totalBalanceCents(after)).toBe(totalBalanceCents(before));
    // 2. No account went negative.
    for (const account of after) expect(account.balance).toBeGreaterThanOrEqual(0);
    // 3. Each balance equals the sum of its transaction history (ledger reconciliation).
    for (const account of after) {
      const history = await (await api.getTransactions(account.id)).json();
      const ledger = history.reduce((sum, t) => sum + (t.type === 'Credit' ? 1 : -1) * toCents(t.amount), 0);
      expect(ledger, `ledger of account ${account.id}`).toBe(toCents(account.balance));
    }
  });
});
