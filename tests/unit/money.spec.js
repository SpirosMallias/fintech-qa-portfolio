// Unit tests: money helpers used by the framework to read balances from the UI and API.
const { test, expect } = require('@playwright/test');
const { parseCurrency, toCents, formatCents, totalBalanceCents } = require('../../src/utils/money');

test.describe('Money utilities', () => {
  test('UT-01 parseCurrency converts display strings to integer cents', () => {
    expect(parseCurrency('$1,234.56')).toBe(123456);
    expect(parseCurrency('$0.01')).toBe(1);
    expect(parseCurrency('$5')).toBe(500);
    expect(parseCurrency('-$5.00')).toBe(-500);
    expect(parseCurrency('($12.30)')).toBe(-1230);
  });

  test('UT-02 parseCurrency rejects values that are not money', () => {
    expect(() => parseCurrency('abc')).toThrow('Not a currency value');
    expect(() => parseCurrency('$1.234')).toThrow(); // three decimals
    expect(() => parseCurrency('')).toThrow();
  });

  test('UT-03 toCents avoids floating point errors', () => {
    expect(0.1 + 0.2).not.toBe(0.3); // the classic JS problem this helper exists for
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(toCents(515.5)).toBe(51550);
    expect(toCents(1.005 * 1000)).toBe(100500);
  });

  test('UT-04 formatCents and totalBalanceCents round-trip correctly', () => {
    expect(formatCents(123456)).toBe('$1,234.56');
    expect(formatCents(-500)).toBe('-$5.00');
    expect(formatCents(0)).toBe('$0.00');
    expect(totalBalanceCents([{ balance: 849.75 }, { balance: 150.25 }])).toBe(100000);
  });
});
