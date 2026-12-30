'use strict';
/**
 * Thin wrapper around Playwright's APIRequestContext for the ParaBank REST API.
 *
 * Design choice: methods return the raw Playwright APIResponse, so tests decide what to assert
 * (status, body, headers). Only a few "setup" helpers (registerCustomer, getAccountsJson)
 * assert internally, because tests use them to ARRANGE data, not to verify behaviour.
 */
const { expect } = require('@playwright/test');

const BANK = 'services/bank';
const JSON_HEADERS = { Accept: 'application/json' }; // ParaBank returns XML unless JSON is requested

class BankApiClient {
  /** @param {import('@playwright/test').APIRequestContext} request */
  constructor(request, { basePath = BANK } = {}) {
    this.request = request;
    this.basePath = basePath;
  }

  /** Same client, but calling the session-protected services_proxy used by the UI. */
  asSessionProxy() {
    return new BankApiClient(this.request, { basePath: 'services_proxy/bank' });
  }

  url(path) {
    return `${this.basePath}/${path}`;
  }

  // ---------- auth ----------
  login(username, password) {
    return this.request.get(this.url(`login/${encodeURIComponent(username)}/${encodeURIComponent(password)}`), {
      headers: JSON_HEADERS,
    });
  }

  /** Browser-style login (form POST) - gives this request context a session cookie. */
  async loginSession(username, password) {
    const res = await this.request.post('login.htm', { form: { username, password } });
    expect(res.ok(), 'login.htm should respond').toBeTruthy();
    return res;
  }

  // ---------- customers & accounts ----------
  getCustomer(customerId) {
    return this.request.get(this.url(`customers/${customerId}`), { headers: JSON_HEADERS });
  }

  getAccounts(customerId) {
    return this.request.get(this.url(`customers/${customerId}/accounts`), { headers: JSON_HEADERS });
  }

  async getAccountsJson(customerId) {
    const res = await this.getAccounts(customerId);
    expect(res.status(), await res.text()).toBe(200);
    return res.json();
  }

  getAccount(accountId) {
    return this.request.get(this.url(`accounts/${accountId}`), { headers: JSON_HEADERS });
  }

  async getBalanceCents(accountId) {
    const res = await this.getAccount(accountId);
    expect(res.status(), await res.text()).toBe(200);
    return Math.round((await res.json()).balance * 100);
  }

  getTransactions(accountId) {
    return this.request.get(this.url(`accounts/${accountId}/transactions`), { headers: JSON_HEADERS });
  }

  /** newAccountType: 0 = CHECKING, 1 = SAVINGS (ParaBank convention) */
  createAccount(customerId, newAccountType, fromAccountId) {
    return this.request.post(this.url('createAccount'), {
      params: { customerId, newAccountType, fromAccountId },
      headers: JSON_HEADERS,
    });
  }

  // ---------- money movement ----------
  transfer(fromAccountId, toAccountId, amount) {
    return this.request.post(this.url('transfer'), {
      params: { fromAccountId, toAccountId, amount: String(amount) },
      headers: JSON_HEADERS,
    });
  }

  deposit(accountId, amount) {
    return this.request.post(this.url('deposit'), { params: { accountId, amount: String(amount) }, headers: JSON_HEADERS });
  }

  billPay(accountId, amount, payee, { idempotencyKey } = {}) {
    return this.request.post(this.url('billpay'), {
      params: { accountId, amount: String(amount) },
      data: payee,
      headers: idempotencyKey ? { ...JSON_HEADERS, 'Idempotency-Key': idempotencyKey } : JSON_HEADERS,
    });
  }

  // ---------- setup helpers ----------
  /**
   * Registers a customer through the public registration form (works on ParaBank too)
   * and returns the Customer JSON from the login endpoint.
   */
  async registerCustomer(c) {
    const res = await this.request.post('register.htm', {
      form: {
        'customer.firstName': c.firstName,
        'customer.lastName': c.lastName,
        'customer.address.street': c.street,
        'customer.address.city': c.city,
        'customer.address.state': c.state,
        'customer.address.zipCode': c.zipCode,
        'customer.phoneNumber': c.phoneNumber,
        'customer.ssn': c.ssn,
        'customer.username': c.username,
        'customer.password': c.password,
        repeatedPassword: c.password,
      },
    });
    expect(await res.text(), 'registration should succeed').toContain('Your account was created successfully');
    const login = await this.login(c.username, c.password);
    expect(login.status()).toBe(200);
    return login.json();
  }
}

module.exports = { BankApiClient };
