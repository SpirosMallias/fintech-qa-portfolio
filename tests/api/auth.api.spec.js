// API tests: authentication and authorization.
const { test, expect } = require('../../src/fixtures/test-fixtures');
const { validateContract } = require('../../src/utils/contract');
const schemas = require('../../src/api/schemas');
const { buildCustomer } = require('../../src/data/testDataFactory');
const { BankApiClient } = require('../../src/api/BankApiClient');

test.describe('Authentication API', () => {
  test('API-01 valid credentials return the customer profile matching the contract', async ({ api, bankCustomer }) => {
    const res = await api.login(bankCustomer.username, bankCustomer.password);

    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/json');
    const body = await res.json();
    expect(validateContract(body, schemas.Customer)).toEqual([]);
    expect(body).toMatchObject({ id: bankCustomer.id, firstName: bankCustomer.firstName, lastName: bankCustomer.lastName });
    expect(JSON.stringify(body)).not.toContain(bankCustomer.password); // password never echoed back
  });

  test('API-02 wrong password and unknown user are rejected with HTTP 400', async ({ api, bankCustomer }) => {
    const wrongPassword = await api.login(bankCustomer.username, `${bankCustomer.password}x`);
    expect(wrongPassword.status()).toBe(400);
    expect(await wrongPassword.text()).toBe('Invalid username and/or password');

    const unknownUser = await api.login(buildCustomer().username, 'irrelevant');
    expect(unknownUser.status()).toBe(400);
    // Same message for both cases -> does not reveal which usernames exist (no user enumeration)
    expect(await unknownUser.text()).toBe('Invalid username and/or password');
  });

  test(
    'API-03 session-protected API requires login and blocks access to other customers',
    { tag: '@local-only' },
    async ({ api, bankCustomer, playwright, baseURL }) => {
      const proxy = api.asSessionProxy();

      // 1. No session -> 401. Uses a brand-new context: the fixture's context already holds
      //    a session cookie, because registering a customer also logs them in.
      const anonymousContext = await playwright.request.newContext({ baseURL });
      try {
        const anonymous = await new BankApiClient(anonymousContext).asSessionProxy().getAccounts(bankCustomer.id);
        expect(anonymous.status()).toBe(401);
      } finally {
        await anonymousContext.dispose();
      }

      // 2. Logged in as customer A -> own accounts OK
      await api.loginSession(bankCustomer.username, bankCustomer.password);
      expect((await proxy.getAccounts(bankCustomer.id)).status()).toBe(200);

      // 3. Customer A tries to read and move customer B's money -> 403 (IDOR protection)
      const otherContext = await playwright.request.newContext({ baseURL });
      try {
        const other = await new BankApiClient(otherContext).registerCustomer(buildCustomer());
        const [otherAccount] = await new BankApiClient(otherContext).getAccountsJson(other.id);

        expect((await proxy.getAccounts(other.id)).status()).toBe(403);
        const steal = await proxy.transfer(otherAccount.id, bankCustomer.checkingAccountId, '1.00');
        expect(steal.status()).toBe(403);
      } finally {
        await otherContext.dispose();
      }
    }
  );
});
