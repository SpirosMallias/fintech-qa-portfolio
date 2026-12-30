// Unit tests: the contract validator must catch every kind of schema drift it promises to catch.
const { test, expect } = require('@playwright/test');
const { validateContract } = require('../../src/utils/contract');
const schemas = require('../../src/api/schemas');

test.describe('Contract validator', () => {
  test('UT-05 accepts an object that matches the Account schema', () => {
    const account = { id: 13344, customerId: 12212, type: 'SAVINGS', balance: 100.5 };
    expect(validateContract(account, schemas.Account)).toEqual([]);
  });

  test('UT-06 reports missing, mistyped, out-of-enum and unexpected fields', () => {
    const broken = { id: '13344', type: 'CRYPTO', balance: 1, extra: true };
    expect(validateContract(broken, schemas.Account)).toEqual([
      '$.id: expected integer, got "13344"',
      '$.customerId: missing',
      '$.type: "CRYPTO" is not one of CHECKING|SAVINGS|LOAN',
      '$.extra: unexpected field',
    ]);
    expect(validateContract({ id: 1, firstName: 'a', lastName: 'b', address: {}, phoneNumber: '', ssn: '' }, schemas.Customer))
      .toContain('$.address.street: missing');
  });
});
