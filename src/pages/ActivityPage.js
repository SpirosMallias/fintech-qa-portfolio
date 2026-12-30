'use strict';
const { BasePage } = require('./BasePage');
const { parseCurrency } = require('../utils/money');

class ActivityPage extends BasePage {
  constructor(page) {
    super(page);
    this.accountId = page.locator('#accountId');
    this.accountType = page.locator('#accountType');
    this.balance = page.locator('#balance');
    this.transactionRows = page.locator('#transactionTable tbody tr');
  }

  async open(accountId) {
    await this.goto(`activity.htm?id=${accountId}`);
  }

  async getBalanceCents() {
    return parseCurrency(await this.balance.innerText());
  }

  /** Row whose description contains the given text, e.g. "Funds Transfer Sent". */
  transactionRow(description) {
    return this.transactionRows.filter({ hasText: description });
  }
}

module.exports = { ActivityPage };
