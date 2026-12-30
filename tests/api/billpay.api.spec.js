// API tests: bill payment contract and duplicate-payment prevention.
const { test, expect } = require('../../src/fixtures/test-fixtures');
const { validateContract } = require('../../src/utils/contract');
const schemas = require('../../src/api/schemas');
const { buildPayee, idempotencyKey } = require('../../src/data/testDataFactory');

test.describe('Bill Pay API', () => {
  test('API-09 bill payment returns the contract, debits the account and records the payee', async ({ api, bankCustomer }) => {
    const payee = buildPayee();
    const before = await api.getBalanceCents(bankCustomer.checkingAccountId);

    const res = await api.billPay(bankCustomer.checkingAccountId, '42.10', payee);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(validateContract(body, schemas.BillPayResult)).toEqual([]);
    expect(body).toEqual({ payeeName: payee.name, amount: 42.1, accountId: bankCustomer.checkingAccountId });
    expect(await api.getBalanceCents(bankCustomer.checkingAccountId)).toBe(before - 4210);
    const last = (await (await api.getTransactions(bankCustomer.checkingAccountId)).json()).at(-1);
    expect(last).toMatchObject({ type: 'Debit', amount: 42.1, description: `Bill Payment to ${payee.name}` });
  });

  test('API-10 replaying a payment with the same Idempotency-Key does not charge twice', { tag: '@local-only' }, async ({ api, bankCustomer }) => {
    const payee = buildPayee();
    const key = idempotencyKey();
    const before = await api.getBalanceCents(bankCustomer.checkingAccountId);

    const first = await api.billPay(bankCustomer.checkingAccountId, '25.00', payee, { idempotencyKey: key });
    const replay = await api.billPay(bankCustomer.checkingAccountId, '25.00', payee, { idempotencyKey: key });

    expect(first.status()).toBe(200);
    expect(replay.status()).toBe(409);
    expect(await replay.text()).toContain('Duplicate payment detected');
    expect(await api.getBalanceCents(bankCustomer.checkingAccountId)).toBe(before - 2500); // charged ONCE

    // Same key, different payment -> rejected, not silently processed.
    const misuse = await api.billPay(bankCustomer.checkingAccountId, '99.00', payee, { idempotencyKey: key });
    expect(misuse.status()).toBe(422);

    // A genuinely new payment (new key) to the same payee is allowed.
    const second = await api.billPay(bankCustomer.checkingAccountId, '25.00', payee, { idempotencyKey: idempotencyKey() });
    expect(second.status()).toBe(200);
    expect(await api.getBalanceCents(bankCustomer.checkingAccountId)).toBe(before - 5000);
  });
});
