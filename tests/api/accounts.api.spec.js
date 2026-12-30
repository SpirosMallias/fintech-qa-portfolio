// API tests: account and transaction contracts + error handling for unknown ids.
const { test, expect } = require('../../src/fixtures/test-fixtures');
const { validateContract } = require('../../src/utils/contract');
const schemas = require('../../src/api/schemas');

test.describe('Accounts API', () => {
  test('API-04 account and transaction responses match the contract; bad ids are rejected', async ({ api, bankCustomer }) => {
    await test.step('GET /accounts/{id} matches the Account schema', async () => {
      const res = await api.getAccount(bankCustomer.checkingAccountId);
      expect(res.status()).toBe(200);
      const account = await res.json();
      expect(validateContract(account, schemas.Account)).toEqual([]);
      expect(account).toMatchObject({ id: bankCustomer.checkingAccountId, customerId: bankCustomer.id });
    });

    await test.step('GET /accounts/{id}/transactions returns Transaction objects', async () => {
      const res = await api.getTransactions(bankCustomer.checkingAccountId);
      expect(res.status()).toBe(200);
      const transactions = await res.json();
      expect(Array.isArray(transactions)).toBe(true);
      for (const tx of transactions) expect(validateContract(tx, schemas.Transaction)).toEqual([]);
    });

    await test.step('unknown numeric id -> 400 with a clear message (same as public ParaBank)', async () => {
      const res = await api.getAccount(99999999);
      expect(res.status()).toBe(400);
      expect(await res.text()).toBe('Could not find account #99999999');
    });

    await test.step('non-numeric id -> 404 (same as public ParaBank)', async () => {
      const res = await api.getAccount('abc');
      expect(res.status()).toBe(404);
    });
  });
});
