'use strict';
const { expect } = require('@playwright/test');
const { BasePage } = require('./BasePage');

class TransferPage extends BasePage {
  constructor(page) {
    super(page);
    this.amountInput = page.locator('#amount');
    this.fromAccount = page.locator('#fromAccountId');
    this.toAccount = page.locator('#toAccountId');
    this.submitButton = page.locator('#transferForm input[type="submit"]');
    this.amountError = page.locator('[id="amount.errors"]'); // id contains a dot
    this.resultPanel = page.locator('#showResult');
    this.amountResult = page.locator('#amountResult');
    this.fromResult = page.locator('#fromAccountIdResult');
    this.toResult = page.locator('#toAccountIdResult');
    this.errorPanel = page.locator('#showError');
  }

  async open() {
    await this.goto('transfer.htm');
    // Account dropdowns are filled by an AJAX call - wait for them instead of sleeping.
    await expect(this.fromAccount.locator('option').first()).toBeAttached();
  }

  async transfer({ amount, fromAccountId, toAccountId }) {
    await this.amountInput.fill(String(amount));
    await this.fromAccount.selectOption(String(fromAccountId));
    await this.toAccount.selectOption(String(toAccountId));
    await this.submitButton.click();
  }
}

module.exports = { TransferPage };
