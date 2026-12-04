import { Page, Route } from '@playwright/test';

export type ApiStub = {
  method: string;
  path: string | RegExp;
  status?: number;
  body?: unknown;
  handler?: (route: Route) => Promise<void>;
};

export default class BasePage {
  constructor(protected readonly page: Page) {}

  async open(path: string) {
    await this.page.goto(path);
  }

  async mockApi(stubs: ApiStub[]) {
    await this.page.route('**/api/**', async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname.replace(/^\/api/, '');
      const stub = stubs.find((candidate) =>
        request.method() === candidate.method &&
        (typeof candidate.path === 'string'
          ? candidate.path === path
          : candidate.path.test(path))
      );

      if (!stub) {
        await route.fulfill({
          status: 501,
          contentType: 'application/json',
          body: JSON.stringify({ message: `No API mock for ${request.method()} ${path}` }),
        });
        return;
      }

      if (stub.handler) {
        await stub.handler(route);
        return;
      }

      await route.fulfill({
        status: stub.status ?? 200,
        contentType: 'application/json',
        body: JSON.stringify(stub.body ?? {}),
      });
    });
  }

  async setBusinessSession() {
    await this.page.addInitScript(() => {
      window.localStorage.setItem('token', 'playwright-business-token');
    });
  }
}
