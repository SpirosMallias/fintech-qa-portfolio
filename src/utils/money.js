'use strict';
/**
 * Money helpers used by the tests.
 * Rule of thumb: compare money as integer CENTS, never as floating-point dollars.
 */

/** "$1,234.56" -> 123456, "-$5.00" -> -500, "($5.00)" -> -500 */
function parseCurrency(text) {
  const raw = String(text).trim();
  const negative = raw.startsWith('-') || (raw.startsWith('(') && raw.endsWith(')'));
  const digits = raw.replace(/[^0-9.]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(digits)) {
    throw new Error(`Not a currency value: "${text}"`);
  }
  const [whole, fraction = ''] = digits.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return negative ? -cents : cents;
}

/** API number (dollars) -> cents. 515.5 -> 51550, 0.1 + 0.2 -> 30 */
function toCents(amount) {
  return Math.round(Number(amount) * 100);
}

/** 123456 -> "$1,234.56" */
function formatCents(cents) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100).toLocaleString('en-US')}.${String(abs % 100).padStart(2, '0')}`;
}

/** 1050 -> "10.50" (the format the transfer/billpay query parameter expects) */
function centsToAmountParam(cents) {
  return (cents / 100).toFixed(2);
}

/** Sum the balances of ParaBank account objects, in cents. */
function totalBalanceCents(accounts) {
  return accounts.reduce((sum, a) => sum + toCents(a.balance), 0);
}

module.exports = { parseCurrency, toCents, formatCents, centsToAmountParam, totalBalanceCents };
