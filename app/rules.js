'use strict';
/**
 * Business rules of the local test bank.
 *
 * These are PURE functions (no I/O, no state) so they can be unit tested in isolation.
 * Money is always handled as integer cents to avoid floating-point errors
 * (0.1 + 0.2 !== 0.3 in JavaScript).
 *
 * NOTE: Upstream ParaBank does NOT enforce most of these rules (see docs/defects-and-findings.md).
 * They are the documented requirements this project tests against (docs/test-plan.md, section 4).
 */

const LIMITS = Object.freeze({
  MIN_AMOUNT_CENTS: 1, // $0.01
  MAX_TRANSFER_CENTS: 1_000_000, // $10,000.00 per single transaction
});

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/; // digits, optional 1-2 decimals, no sign, no exponent

/**
 * Parse a user-supplied amount string into integer cents.
 * Returns { ok: true, cents } or { ok: false, error }.
 */
function parseAmount(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { ok: false, error: 'The amount cannot be empty.' };
  }
  const text = String(raw).trim();
  if (!AMOUNT_PATTERN.test(text)) {
    return { ok: false, error: 'Please enter a valid amount.' };
  }
  const [whole, fraction = ''] = text.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents)) {
    return { ok: false, error: 'Please enter a valid amount.' };
  }
  return { ok: true, cents };
}

/** Validate an amount against the min / max transaction limits. */
function validateAmount(raw) {
  const parsed = parseAmount(raw);
  if (!parsed.ok) return parsed;
  if (parsed.cents < LIMITS.MIN_AMOUNT_CENTS) {
    return { ok: false, error: 'The amount must be at least $0.01.' };
  }
  if (parsed.cents > LIMITS.MAX_TRANSFER_CENTS) {
    return { ok: false, error: 'The amount exceeds the $10,000.00 transaction limit.' };
  }
  return parsed;
}

/** CHECKING and SAVINGS accounts may not go below zero (no overdraft). */
function hasSufficientFunds(balanceCents, amountCents) {
  return balanceCents - amountCents >= 0;
}

/** Full validation for a transfer request. Accounts are plain objects { id, customerId, balanceCents }. */
function validateTransfer({ fromAccount, toAccount, amount }) {
  if (!fromAccount || !toAccount) {
    return { ok: false, status: 400, error: 'Could not find account number(s).' };
  }
  if (fromAccount.id === toAccount.id) {
    return { ok: false, status: 400, error: 'Source and destination accounts must be different.' };
  }
  const amountCheck = validateAmount(amount);
  if (!amountCheck.ok) return { ok: false, status: 400, error: amountCheck.error };
  if (!hasSufficientFunds(fromAccount.balanceCents, amountCheck.cents)) {
    return { ok: false, status: 422, error: 'Insufficient funds.' };
  }
  return { ok: true, cents: amountCheck.cents };
}

/** Convert cents to the JSON number format ParaBank uses (e.g. 51550 -> 515.5). */
function centsToNumber(cents) {
  return Math.round(cents) / 100;
}

/** Format cents for display: 123456 -> "$1,234.56", -500 -> "-$5.00". */
function formatCents(cents) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toLocaleString('en-US');
  const rest = String(abs % 100).padStart(2, '0');
  return `${sign}$${dollars}.${rest}`;
}

module.exports = {
  LIMITS,
  parseAmount,
  validateAmount,
  hasSufficientFunds,
  validateTransfer,
  centsToNumber,
  formatCents,
};
