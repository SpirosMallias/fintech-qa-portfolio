'use strict';
const { expect } = require('@playwright/test');
const { BasePage } = require('./BasePage');
const { parseCurrency } = require('../utils/money');

class OverviewPage extends BasePage {
  constructor(page) {
    super(page);
    this.accountTable = page.locator('#accountTable');
    // Account rows are the rows that contain a link to account activity (the "Total" row does not).
    this.accountRows = this.accountTable.locator('tbody tr').filter({ has: page.locator('a[href*="activity.htm"]') });
    this.totalRow = this.accountTable.locator('tbody tr').filter({ hasText: 'Total' });
  }

  async open() {
    await this.goto('overview.htm');
    await expect(this.accountRows.first()).toBeVisible();
  }

  /** @returns {Promise<Map<number, number>>} accountId -> balance in cents */
  async getBalances() {
    const balances = new Map();
    for (const row of await this.accountRows.all()) {
      const id = Number(await row.locator('td').nth(0).innerText());
      balances.set(id, parseCurrency(await row.locator('td').nth(1).innerText()));
    }
    return balances;
  }

  async getTotalCents() {
    return parseCurrency(await this.totalRow.locator('td').nth(1).innerText());
  }

  async openAccount(accountId) {
    await this.accountTable.getByRole('link', { name: String(accountId), exact: true }).click();
  }
}

module.exports = { OverviewPage };
