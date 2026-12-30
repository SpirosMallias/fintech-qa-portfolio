'use strict';
const { BasePage } = require('./BasePage');

class LoginPage extends BasePage {
  constructor(page) {
    super(page);
    const form = page.locator('form[name="login"]');
    this.usernameInput = form.locator('input[name="username"]');
    this.passwordInput = form.locator('input[name="password"]');
    this.submitButton = form.locator('input[type="submit"][value="Log In"]');
    this.registerLink = page.getByRole('link', { name: 'Register' });
  }

  async open() {
    await this.goto('index.htm');
  }

  async login(username, password) {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }
}

module.exports = { LoginPage };
