'use strict';
/**
 * Common parts of every ParaBank page: navigation menu, title, error area, logout.
 * Selectors use ids/names verified against ParaBank's JSP sources.
 */
class BasePage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.title = page.locator('#rightPanel h1.title').first();
    this.errorMessage = page.locator('#rightPanel p.error');
    this.welcomeText = page.locator('#leftPanel p.smallText');
    this.logoutLink = page.getByRole('link', { name: 'Log Out' });
  }

  /** Paths are relative to baseURL (".../parabank/"), so no leading slash. */
  async goto(path) {
    await this.page.goto(path);
  }

  async logout() {
    await this.logoutLink.click();
  }
}

module.exports = { BasePage };
