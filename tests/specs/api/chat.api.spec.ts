import { expect, test } from '@playwright/test';
import ApiPage, { getTestBusinessSlug } from '../../pages/api.page';

test.describe('API-12 chat', () => {
  test('public chat info resolves the configured business', async ({ request }) => {
    const api = new ApiPage(request);
    const slug = getTestBusinessSlug();
    const response = await api.get(`chat/public/${encodeURIComponent(slug)}`);
    const body = await response.json() as { name: string; slug: string };

    expect(response.status()).toBe(200);
    expect(body.slug).toBe(slug);
    expect(body.name).toBeTruthy();
  });

  test('business conversation list and unread count require authentication', async ({ request }) => {
    const api = new ApiPage(request);
    const session = await api.loginBusiness();
    const conversations = await api.get('chat/conversations', session.token);
    const conversationsBody = await conversations.json() as { conversations: unknown[] };
    const unread = await api.get('chat/unread-count', session.token);
    const unreadBody = await unread.json() as { unreadCount: number };

    expect(conversations.status()).toBe(200);
    expect(Array.isArray(conversationsBody.conversations)).toBe(true);
    expect(unread.status()).toBe(200);
    expect(unreadBody.unreadCount).toBeGreaterThanOrEqual(0);
    expect((await api.get('chat/conversations')).status()).toBe(401);
    expect((await api.get('chat/unread-count')).status()).toBe(401);
  });

  test('unknown public business and client message send do not create data', async ({ request }) => {
    const api = new ApiPage(request);
    const slug = `no-such-business-${Date.now()}`;
    const missingBusiness = await api.get(`chat/public/${slug}`);
    const send = await api.post('chat/send-client', {
      businessSlug: slug,
      clientEmail: 'api-test@example.invalid',
      clientName: 'API Test Client',
      message: 'This request must not be stored.',
    });

    expect(missingBusiness.status()).toBe(404);
    expect(send.status()).toBe(404);
  });
});
