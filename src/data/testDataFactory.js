'use strict';
/**
 * Test data factory: every call returns NEW, UNIQUE, OBVIOUSLY FAKE data.
 *
 * - No hardcoded credentials: passwords are random per run.
 * - No real personal data: SSNs use area 000 (never issued in the US),
 *   phone numbers use the 555-01xx range reserved for fiction.
 * - Unique usernames let tests run in parallel without touching each other's accounts.
 */
const crypto = require('node:crypto');

const FIRST_NAMES = ['Alex', 'Sam', 'Jordan', 'Taylor', 'Morgan', 'Casey'];
const LAST_NAMES = ['Tester', 'Quality', 'Sample', 'Fixture', 'Mockson'];
const pick = (list) => list[crypto.randomInt(list.length)];

function uniqueSuffix() {
  return `${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;
}

function randomPassword() {
  return `Pw-${crypto.randomBytes(9).toString('base64url')}`;
}

function buildCustomer(overrides = {}) {
  return {
    firstName: pick(FIRST_NAMES),
    lastName: pick(LAST_NAMES),
    street: `${crypto.randomInt(1, 999)} Test Street`,
    city: 'Testville',
    state: 'TS',
    zipCode: '00000',
    phoneNumber: `555-01${String(crypto.randomInt(0, 100)).padStart(2, '0')}`,
    ssn: `000-00-${String(crypto.randomInt(0, 10000)).padStart(4, '0')}`,
    username: `qa_${uniqueSuffix()}`,
    password: randomPassword(),
    ...overrides,
  };
}

function buildPayee(overrides = {}) {
  return {
    name: `Utility ${uniqueSuffix()}`,
    address: { street: '1 Payee Road', city: 'Billtown', state: 'TS', zipCode: '00000' },
    phoneNumber: '555-0100',
    accountNumber: crypto.randomInt(10000, 99999),
    ...overrides,
  };
}

function idempotencyKey() {
  return crypto.randomUUID();
}

module.exports = { buildCustomer, buildPayee, idempotencyKey, randomPassword, uniqueSuffix };
