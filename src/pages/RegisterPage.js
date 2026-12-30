'use strict';
const { BasePage } = require('./BasePage');

/**
 * ParaBank ids contain dots (e.g. "customer.firstName"). In CSS "#customer.firstName" would mean
 * id="customer" AND class="firstName", so we use the attribute selector [id="..."] instead.
 */
const byId = (id) => `[id="${id}"]`;

class RegisterPage extends BasePage {
  constructor(page) {
    super(page);
    this.form = page.locator('#customerForm');
    this.submitButton = this.form.locator('input[type="submit"][value="Register"]');
  }

  async open() {
    await this.goto('register.htm');
  }

  field(id) {
    return this.page.locator(byId(id));
  }

  fieldError(id) {
    return this.page.locator(byId(`${id}.errors`));
  }

  /** @param {ReturnType<import('../data/testDataFactory').buildCustomer> & {confirmPassword?: string}} c */
  async register(c) {
    await this.field('customer.firstName').fill(c.firstName);
    await this.field('customer.lastName').fill(c.lastName);
    await this.field('customer.address.street').fill(c.street);
    await this.field('customer.address.city').fill(c.city);
    await this.field('customer.address.state').fill(c.state);
    await this.field('customer.address.zipCode').fill(c.zipCode);
    await this.field('customer.phoneNumber').fill(c.phoneNumber);
    await this.field('customer.ssn').fill(c.ssn);
    await this.field('customer.username').fill(c.username);
    await this.field('customer.password').fill(c.password);
    await this.field('repeatedPassword').fill(c.confirmPassword ?? c.password);
    await this.submitButton.click();
  }
}

module.exports = { RegisterPage };
