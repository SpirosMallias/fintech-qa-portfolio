// Unit tests: business rules of the local test bank (pure functions, no server needed).
// Boundary Value Analysis on the amount: below min / min / max / above max / precision.
const { test, expect } = require('@playwright/test');
const { validateAmount, validateTransfer, hasSufficientFunds, LIMITS } = require('../../app/rules');

test.describe('Banking rules', () => {
  test('UT-07 amount validation boundaries (BVA)', () => {
    const cases = [
      ['0', false], // below minimum
      ['0.00', false],
      ['0.01', true], // minimum
      ['0.02', true], // just above minimum
      ['9999.99', true], // just below maximum
      ['10000.00', true], // maximum
      ['10000.01', false], // just above maximum
      ['1.005', false], // more than 2 decimals
      ['-1', false], // negative
      ['1e3', false], // exponent notation
      ['', false], // empty
      [' 12.5 ', true], // surrounding spaces are trimmed
    ];
    for (const [input, valid] of cases) {
      expect(validateAmount(input).ok, `amount "${input}"`).toBe(valid);
    }
    expect(LIMITS.MAX_TRANSFER_CENTS).toBe(1_000_000);
  });

  test('UT-08 sufficient funds: balance may reach exactly zero but never below', () => {
    expect(hasSufficientFunds(10_000, 10_000)).toBe(true);
    expect(hasSufficientFunds(10_000, 10_001)).toBe(false);
    expect(hasSufficientFunds(0, 1)).toBe(false);
  });

  test('UT-09 transfer validation rejects same account, unknown account and overdraft', () => {
    const a = { id: 1, customerId: 9, balanceCents: 5_000 };
    const b = { id: 2, customerId: 9, balanceCents: 0 };
    expect(validateTransfer({ fromAccount: a, toAccount: b, amount: '50.00' })).toEqual({ ok: true, cents: 5_000 });
    expect(validateTransfer({ fromAccount: a, toAccount: a, amount: '1' }).ok).toBe(false);
    expect(validateTransfer({ fromAccount: a, toAccount: undefined, amount: '1' }).status).toBe(400);
    const overdraft = validateTransfer({ fromAccount: a, toAccount: b, amount: '50.01' });
    expect(overdraft).toMatchObject({ ok: false, status: 422, error: 'Insufficient funds.' });
  });
});
