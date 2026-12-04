import { expect, test } from '@playwright/test';
import ApiPage, { getTestBusinessSlug } from '../../pages/api.page';

test.describe('API-06 services', () => {
  test('public services contain only active services', async ({ request }) => {
    const api = new ApiPage(request);
    const response = await api.get(`services/business/${encodeURIComponent(getTestBusinessSlug())}`);
    const body = await response.json() as { services: Array<{ isActive?: boolean }> };

    expect(response.status()).toBe(200);
    expect(Array.isArray(body.services)).toBe(true);
    expect(body.services.every((service) => service.isActive !== false)).toBe(true);
  });

  test('authenticated owner can read services; anonymous access is rejected', async ({ request }) => {
    const api = new ApiPage(request);
    const session = await api.loginBusiness();
    const response = await api.get('services/my-services', session.token);
    const body = await response.json() as { services: unknown[] };
    const anonymousResponse = await api.get('services/my-services');

    expect(response.status()).toBe(200);
    expect(Array.isArray(body.services)).toBe(true);
    expect(anonymousResponse.status()).toBe(401);
  });

  test('service writes require business authentication', async ({ request }) => {
    const api = new ApiPage(request);
    const post = await api.post('services', {});
    const put = await api.put('services/00000000-0000-4000-8000-000000000001', {});
    const del = await api.delete('services/00000000-0000-4000-8000-000000000001');

    expect(post.status()).toBe(401);
    expect(put.status()).toBe(401);
    expect(del.status()).toBe(401);
  });
});
