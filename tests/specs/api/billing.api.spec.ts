import { expect, test } from '@playwright/test';
import ApiPage from '../../pages/api.page';

test.describe('API-16 billing', () => {
  test('checkout rejects a request missing required customer details', async ({ request }) => {
    const api = new ApiPage(request);
    const response = await api.post('lemonsqueezy/create-checkout', {});
    const body = await response.json() as { message: string };

    expect(response.status()).toBe(400);
    expect(body.message).toBe('email, name and billingPeriod are required');
  });

  test('webhook rejects an invalid signature for an unrecognized no-op event', async ({ request }) => {
    const response = await request.post('lemonsqueezy/webhook', {
      data: { meta: { event_name: 'playwright_noop' }, data: {} },
      headers: { 'x-signature': 'invalid-test-signature' },
    });

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ message: 'Invalid signature' });
  });
});
