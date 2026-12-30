'use strict';
/**
 * In-memory data store for the local test bank.
 *
 * - No database: state lives in memory and disappears when the server stops.
 *   This keeps every test run reproducible.
 * - No seeded users and no hardcoded passwords: tests create their own customers.
 * - All balance changes go through `transfer`, `deposit`, `withdraw`, `billPay`,
 *   which always write a matching transaction record (audit trail).
 */
const crypto = require('node:crypto');
const rules = require('./rules');

const INITIAL_BALANCE_CENTS = 100_000; // $1,000.00 opening balance for a newly registered customer
const MIN_OPENING_DEPOSIT_CENTS = 10_000; // $100.00 moved into a newly opened account

let state;

function reset() {
  state = {
    nextCustomerId: 20001,
    nextAccountId: 30001,
    nextTransactionId: 40001,
    customers: new Map(), // id -> customer
    accounts: new Map(), // id -> account
    transactions: [], // append-only
    idempotency: new Map(), // key -> { fingerprint, result }
  };
}
reset();

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const candidate = hashPassword(password, salt).split(':')[1];
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(candidate, 'hex'));
}

// ---------- customers ----------

function findCustomerByUsername(username) {
  for (const c of state.customers.values()) if (c.username === username) return c;
  return undefined;
}

function createCustomer(data) {
  const customer = {
    id: state.nextCustomerId++,
    firstName: data.firstName,
    lastName: data.lastName,
    address: {
      street: data.street,
      city: data.city,
      state: data.state,
      zipCode: data.zipCode,
    },
    phoneNumber: data.phoneNumber,
    ssn: data.ssn,
    username: data.username,
    passwordHash: hashPassword(data.password),
  };
  state.customers.set(customer.id, customer);
  const account = openAccount(customer.id, 'CHECKING');
  account.balanceCents = INITIAL_BALANCE_CENTS;
  addTransaction(account.id, 'Credit', INITIAL_BALANCE_CENTS, 'Initial deposit');
  return customer;
}

function authenticate(username, password) {
  const customer = findCustomerByUsername(username);
  if (!customer) return undefined;
  return verifyPassword(password, customer.passwordHash) ? customer : undefined;
}

function getCustomer(id) {
  return state.customers.get(Number(id));
}

// ---------- accounts ----------

function openAccount(customerId, type) {
  const account = { id: state.nextAccountId++, customerId, type, balanceCents: 0 };
  state.accounts.set(account.id, account);
  return account;
}

function getAccount(id) {
  return state.accounts.get(Number(id));
}

function getAccountsForCustomer(customerId) {
  return [...state.accounts.values()].filter((a) => a.customerId === Number(customerId));
}

/** ParaBank-style "open new account": funded by moving $100.00 from an existing account. */
function createAccount(customerId, typeCode, fromAccountId) {
  const from = getAccount(fromAccountId);
  if (!from || from.customerId !== Number(customerId)) {
    return { ok: false, status: 400, error: `Could not find account #${fromAccountId}` };
  }
  if (!rules.hasSufficientFunds(from.balanceCents, MIN_OPENING_DEPOSIT_CENTS)) {
    return { ok: false, status: 422, error: 'Insufficient funds.' };
  }
  const type = String(typeCode) === '1' ? 'SAVINGS' : 'CHECKING';
  const account = openAccount(Number(customerId), type);
  moveMoney(from, account, MIN_OPENING_DEPOSIT_CENTS, 'Funds Transfer Sent', 'Funds Transfer Received');
  return { ok: true, account };
}

// ---------- transactions ----------

function addTransaction(accountId, type, cents, description) {
  const tx = {
    id: state.nextTransactionId++,
    accountId,
    type, // 'Credit' | 'Debit'
    date: new Date().toISOString(),
    amountCents: cents,
    description,
  };
  state.transactions.push(tx);
  return tx;
}

function getTransactions(accountId) {
  return state.transactions.filter((t) => t.accountId === Number(accountId));
}

function getTransaction(id) {
  return state.transactions.find((t) => t.id === Number(id));
}

/** Debit + credit happen together, synchronously, so no partial transfer can be observed. */
function moveMoney(from, to, cents, debitText, creditText) {
  from.balanceCents -= cents;
  to.balanceCents += cents;
  addTransaction(from.id, 'Debit', cents, debitText);
  addTransaction(to.id, 'Credit', cents, creditText);
}

function transfer(fromAccountId, toAccountId, amount) {
  const fromAccount = getAccount(fromAccountId);
  const toAccount = getAccount(toAccountId);
  const check = rules.validateTransfer({ fromAccount, toAccount, amount });
  if (!check.ok) return check;
  moveMoney(fromAccount, toAccount, check.cents, 'Funds Transfer Sent', 'Funds Transfer Received');
  return { ok: true, cents: check.cents };
}

function deposit(accountId, amount) {
  const account = getAccount(accountId);
  if (!account) return { ok: false, status: 400, error: `Could not find account #${accountId}` };
  const check = rules.validateAmount(amount);
  if (!check.ok) return { ok: false, status: 400, error: check.error };
  account.balanceCents += check.cents;
  addTransaction(account.id, 'Credit', check.cents, 'Deposit via Web Service');
  return { ok: true, cents: check.cents };
}

function withdraw(accountId, amount) {
  const account = getAccount(accountId);
  if (!account) return { ok: false, status: 400, error: `Could not find account #${accountId}` };
  const check = rules.validateAmount(amount);
  if (!check.ok) return { ok: false, status: 400, error: check.error };
  if (!rules.hasSufficientFunds(account.balanceCents, check.cents)) {
    return { ok: false, status: 422, error: 'Insufficient funds.' };
  }
  account.balanceCents -= check.cents;
  addTransaction(account.id, 'Debit', check.cents, 'Withdraw via Web Service');
  return { ok: true, cents: check.cents };
}

/**
 * Bill payment with optional duplicate-payment protection.
 * If the client sends an Idempotency-Key, a second request with the same key is rejected
 * (HTTP 409) and the account is NOT debited again.
 */
function billPay(accountId, amount, payee, idempotencyKey) {
  const fingerprint = JSON.stringify([Number(accountId), String(amount), payee && payee.name, payee && payee.accountNumber]);
  if (idempotencyKey) {
    const seen = state.idempotency.get(idempotencyKey);
    if (seen && seen.fingerprint === fingerprint) {
      return { ok: false, status: 409, error: 'Duplicate payment detected. This payment was already processed.' };
    }
    if (seen) {
      return { ok: false, status: 422, error: 'Idempotency-Key was already used for a different payment.' };
    }
  }
  if (!payee || !String(payee.name || '').trim()) {
    return { ok: false, status: 400, error: 'Payee name is required.' };
  }
  const account = getAccount(accountId);
  if (!account) return { ok: false, status: 400, error: `Could not find account #${accountId}` };
  const check = rules.validateAmount(amount);
  if (!check.ok) return { ok: false, status: 400, error: check.error };
  if (!rules.hasSufficientFunds(account.balanceCents, check.cents)) {
    return { ok: false, status: 422, error: 'Insufficient funds.' };
  }
  account.balanceCents -= check.cents;
  addTransaction(account.id, 'Debit', check.cents, `Bill Payment to ${payee.name}`);
  const result = { payeeName: payee.name, amount: rules.centsToNumber(check.cents), accountId: account.id };
  if (idempotencyKey) state.idempotency.set(idempotencyKey, { fingerprint, result });
  return { ok: true, result };
}

module.exports = {
  reset,
  createCustomer,
  authenticate,
  getCustomer,
  findCustomerByUsername,
  getAccount,
  getAccountsForCustomer,
  createAccount,
  getTransactions,
  getTransaction,
  transfer,
  deposit,
  withdraw,
  billPay,
  INITIAL_BALANCE_CENTS,
};
