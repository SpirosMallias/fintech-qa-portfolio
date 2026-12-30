'use strict';
/**
 * REST API that mirrors ParaBank's /services/bank contract
 * (verified against https://parabank.parasoft.com/parabank/services/bank/openapi.json).
 *
 *  - Same paths, same query parameters, same JSON field names.
 *  - Errors are returned as text/plain with HTTP 400, like ParaBank.
 *  - Additions (documented as local-only): 422 for business-rule failures
 *    (insufficient funds) and 409 for duplicate payments (Idempotency-Key header).
 *
 * The same router is mounted twice:
 *  - /parabank/services/bank        -> open, like ParaBank (see finding F-04 in docs)
 *  - /parabank/services_proxy/bank  -> requires a logged-in session, used by the UI
 */
const express = require('express');
const store = require('./store');
const session = require('./session');
const { centsToNumber } = require('./rules');

const toAccountJson = (a) => ({ id: a.id, customerId: a.customerId, type: a.type, balance: centsToNumber(a.balanceCents) });
const toCustomerJson = (c) => ({
  id: c.id,
  firstName: c.firstName,
  lastName: c.lastName,
  address: { ...c.address },
  phoneNumber: c.phoneNumber,
  ssn: c.ssn,
});
const toTransactionJson = (t) => ({
  id: t.id,
  accountId: t.accountId,
  type: t.type,
  date: t.date,
  amount: centsToNumber(t.amountCents),
  description: t.description,
});

const isId = (value) => /^\d+$/.test(String(value));
const sendError = (res, status, message) => res.status(status).type('text/plain').send(message);

function createApiRouter({ requireSession = false } = {}) {
  const router = express.Router();
  router.use(express.json());

  // Session + ownership checks (only on the services_proxy mount).
  const sessionCustomer = (req) => (requireSession ? session.getCustomerId(req) : undefined);
  router.use((req, res, next) => {
    if (requireSession && !session.getCustomerId(req)) return sendError(res, 401, 'Authentication required');
    next();
  });
  const ownsAccount = (req, accountId) => {
    if (!requireSession) return true;
    const account = store.getAccount(accountId);
    return !account || account.customerId === sessionCustomer(req);
  };

  // Numeric path params: non-numeric ids -> 404 (ParaBank behaviour).
  for (const param of ['customerId', 'accountId', 'transactionId']) {
    router.param(param, (req, res, next, value) => (isId(value) ? next() : res.status(404).end()));
  }

  router.get('/login/:username/:password', (req, res) => {
    const customer = store.authenticate(req.params.username, req.params.password);
    if (!customer) return sendError(res, 400, 'Invalid username and/or password');
    res.json(toCustomerJson(customer));
  });

  router.get('/customers/:customerId', (req, res) => {
    const customer = store.getCustomer(req.params.customerId);
    if (!customer) return sendError(res, 400, `Could not find customer #${req.params.customerId}`);
    if (requireSession && customer.id !== sessionCustomer(req)) return sendError(res, 403, 'Forbidden');
    res.json(toCustomerJson(customer));
  });

  router.get('/customers/:customerId/accounts', (req, res) => {
    const customer = store.getCustomer(req.params.customerId);
    if (!customer) return sendError(res, 400, `Could not find customer #${req.params.customerId}`);
    if (requireSession && customer.id !== sessionCustomer(req)) return sendError(res, 403, 'Forbidden');
    res.json(store.getAccountsForCustomer(customer.id).map(toAccountJson));
  });

  router.get('/accounts/:accountId', (req, res) => {
    const account = store.getAccount(req.params.accountId);
    if (!account) return sendError(res, 400, `Could not find account #${req.params.accountId}`);
    if (!ownsAccount(req, account.id)) return sendError(res, 403, 'Forbidden');
    res.json(toAccountJson(account));
  });

  router.get('/accounts/:accountId/transactions', (req, res) => {
    const account = store.getAccount(req.params.accountId);
    if (!account) return sendError(res, 400, `Could not find account #${req.params.accountId}`);
    if (!ownsAccount(req, account.id)) return sendError(res, 403, 'Forbidden');
    res.json(store.getTransactions(account.id).map(toTransactionJson));
  });

  router.get('/transactions/:transactionId', (req, res) => {
    const tx = store.getTransaction(req.params.transactionId);
    if (!tx) return sendError(res, 400, `Could not find transaction #${req.params.transactionId}`);
    if (!ownsAccount(req, tx.accountId)) return sendError(res, 403, 'Forbidden');
    res.json(toTransactionJson(tx));
  });

  router.post('/createAccount', (req, res) => {
    const { customerId, newAccountType, fromAccountId } = req.query;
    if (requireSession && Number(customerId) !== sessionCustomer(req)) return sendError(res, 403, 'Forbidden');
    const result = store.createAccount(customerId, newAccountType, fromAccountId);
    if (!result.ok) return sendError(res, result.status, result.error);
    res.json(toAccountJson(result.account));
  });

  router.post('/transfer', (req, res) => {
    const { fromAccountId, toAccountId, amount } = req.query;
    if (!ownsAccount(req, fromAccountId)) return sendError(res, 403, 'Forbidden');
    const result = store.transfer(fromAccountId, toAccountId, amount);
    if (!result.ok) return sendError(res, result.status, result.error);
    // Same sentence ParaBank returns (ParaBankServiceImpl.transfer)
    res.type('text/plain').send(
      `Successfully transferred $${(result.cents / 100).toFixed(2)} from account #${fromAccountId} to account #${toAccountId}`
    );
  });

  router.post('/deposit', (req, res) => {
    const result = store.deposit(req.query.accountId, req.query.amount);
    if (!result.ok) return sendError(res, result.status, result.error);
    res.type('text/plain').send(`Successfully deposited $${(result.cents / 100).toFixed(2)} to account #${req.query.accountId}`);
  });

  router.post('/withdraw', (req, res) => {
    if (!ownsAccount(req, req.query.accountId)) return sendError(res, 403, 'Forbidden');
    const result = store.withdraw(req.query.accountId, req.query.amount);
    if (!result.ok) return sendError(res, result.status, result.error);
    res.type('text/plain').send(`Successfully withdrew $${(result.cents / 100).toFixed(2)} from account #${req.query.accountId}`);
  });

  router.post('/billpay', (req, res) => {
    const { accountId, amount } = req.query;
    if (!ownsAccount(req, accountId)) return sendError(res, 403, 'Forbidden');
    const result = store.billPay(accountId, amount, req.body, req.get('Idempotency-Key'));
    if (!result.ok) return sendError(res, result.status, result.error);
    res.json(result.result);
  });

  // Test-environment helpers (ParaBank exposes the same two endpoints).
  const resetAll = (req, res) => {
    store.reset();
    session.clearAll();
    res.status(204).end();
  };
  if (!requireSession) {
    router.post('/cleanDB', resetAll);
    router.post('/initializeDB', resetAll);
  }

  return router;
}

module.exports = { createApiRouter };
