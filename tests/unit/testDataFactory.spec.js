// Unit test: the data factory must produce unique, clearly fake data (no real PII, no fixed passwords).
const { test, expect } = require('@playwright/test');
const { buildCustomer } = require('../../src/data/testDataFactory');

test.describe('Test data factory', () => {
  test('UT-10 generates unique customers with obviously fake personal data', () => {
    const customers = Array.from({ length: 50 }, () => buildCustomer());
    expect(new Set(customers.map((c) => c.username)).size).toBe(50);
    expect(new Set(customers.map((c) => c.password)).size).toBe(50);
    for (const c of customers) {
      expect(c.ssn).toMatch(/^000-00-\d{4}$/); // SSN area 000 is never issued
      expect(c.phoneNumber).toMatch(/^555-01\d{2}$/); // reserved fictional range
      expect(c.password.length).toBeGreaterThanOrEqual(12);
    }
    expect(buildCustomer({ city: 'Override' }).city).toBe('Override');
  });
});
