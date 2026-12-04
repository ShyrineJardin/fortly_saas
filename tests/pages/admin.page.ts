import { Page } from '@playwright/test';
import BasePage, { ApiStub } from './base.page';

export default class AdminPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  async mockAdmin(extraStubs: ApiStub[] = []) {
    await this.mockApi([
      {
        method: 'POST',
        path: '/admin/login',
        body: {
          token: 'playwright-admin-token',
          admin: { id: 'admin-1', email: 'admin@example.test', name: 'Test Admin', role: 'super_admin' },
        },
      },
      {
        method: 'GET',
        path: '/admin/stats',
        body: {
          businesses: { total: 1, active: 1, trial: 0, paused: 0 },
          bookings: { total: 2, pending: 1, confirmed: 1 },
          content: { services: 1, messages: 0 },
          revenue: { monthly: '9.99', yearly: '119.88' },
        },
      },
      {
        method: 'GET',
        path: '/admin/businesses',
        body: {
          businesses: [],
          pagination: { total: 0, page: 1, limit: 20, pages: 0 },
        },
      },
      ...extraStubs,
    ]);
  }

  async openLogin() {
    await this.open('/admin/login');
  }

  async login(email: string, password: string) {
    await this.page.locator('input[type="email"]').fill(email);
    await this.page.locator('input[type="password"]').fill(password);
    await this.page.getByRole('button', { name: 'Sign In', exact: true }).click();
  }
}
