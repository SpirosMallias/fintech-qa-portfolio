'use strict';
/**
 * Response contracts, copied from ParaBank's published OpenAPI document:
 *   https://parabank.parasoft.com/parabank/services/bank/openapi.json  (checked 2026-11-30)
 */
const Address = { street: 'string', city: 'string', state: 'string', zipCode: 'string' };

module.exports = {
  Customer: {
    id: 'integer',
    firstName: 'string',
    lastName: 'string',
    address: Address,
    phoneNumber: 'string',
    ssn: 'string',
  },
  Account: {
    id: 'integer',
    customerId: 'integer',
    type: ['CHECKING', 'SAVINGS', 'LOAN'],
    balance: 'number',
  },
  Transaction: {
    id: 'integer',
    accountId: 'integer',
    type: ['Credit', 'Debit'],
    date: 'string',
    amount: 'number',
    description: 'string',
  },
  BillPayResult: { payeeName: 'string', amount: 'number', accountId: 'integer' },
};
