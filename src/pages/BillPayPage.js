'use strict';
const { BasePage } = require('./BasePage');

/**
 * ParaBank's bill pay inputs have no ids (the phone field even gets a random id on purpose),
 * so we locate them by their stable "name" attribute.
 */
class BillPayPage extends BasePage {
  constructor(page) {
    super(page);
    this.form = page.locator('#billpayForm');
    this.sendButton = this.form.locator('input[type="button"][value="Send Payment"]');
    this.resultPanel = page.locator('#billpayResult');
    this.payeeNameResult = this.resultPanel.locator('#payeeName');
    this.amountResult = this.resultPanel.locator('#amount');
    this.fromAccountResult = this.resultPanel.locator('#fromAccountId');
    this.errorPanel = page.locator('#billpayError');
  }

  input(name) {
    return this.form.locator(`[name="${name}"]`);
  }

  validationMessage(id) {
    return this.page.locator(`[id="validationModel-${id}"]`);
  }

  async open() {
    await this.goto('billpay.htm');
  }

  async fillPayment({ payee, amount, fromAccountId, verifyAccount }) {
    await this.input('payee.name').fill(payee.name);
    await this.input('payee.address.street').fill(payee.address.street);
    await this.input('payee.address.city').fill(payee.address.city);
    await this.input('payee.address.state').fill(payee.address.state);
    await this.input('payee.address.zipCode').fill(payee.address.zipCode);
    await this.input('payee.phoneNumber').fill(payee.phoneNumber);
    await this.input('payee.accountNumber').fill(String(payee.accountNumber));
    await this.input('verifyAccount').fill(String(verifyAccount ?? payee.accountNumber));
    await this.input('amount').fill(String(amount));
    await this.input('fromAccountId').selectOption(String(fromAccountId));
  }

  async send() {
    await this.sendButton.click();
  }
}

module.exports = { BillPayPage };
