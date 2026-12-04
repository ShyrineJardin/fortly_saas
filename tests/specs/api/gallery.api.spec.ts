import { expect, test } from '@playwright/test';
import ApiPage, { getTestBusinessSlug } from '../../pages/api.page';

test.describe('API-07 gallery', () => {
  test('public gallery returns a gallery array', async ({ request }) => {
    const api = new ApiPage(request);
    const response = await api.get(`gallery/business/${encodeURIComponent(getTestBusinessSlug())}`);
    const body = await response.json() as { gallery: unknown[] };

    expect(response.status()).toBe(200);
    expect(Array.isArray(body.gallery)).toBe(true);
  });

  test('authenticated owner can read gallery; anonymous access is rejected', async ({ request }) => {
    const api = new ApiPage(request);
    const session = await api.loginBusiness();
    const response = await api.get('gallery/my-gallery', session.token);
    const body = await response.json() as { gallery: unknown[] };
    const anonymousResponse = await api.get('gallery/my-gallery');

    expect(response.status()).toBe(200);
    expect(Array.isArray(body.gallery)).toBe(true);
    expect(anonymousResponse.status()).toBe(401);
  });

  test('gallery mutations require authentication and reject missing media', async ({ request }) => {
    const api = new ApiPage(request);
    const session = await api.loginBusiness();
    const uploadWithoutToken = await api.post('gallery', {});
    const uploadWithoutFile = await api.post('gallery', {}, session.token);
    const updateWithoutToken = await api.put('gallery/00000000-0000-4000-8000-000000000001', {});
    const deleteWithoutToken = await api.delete('gallery/00000000-0000-4000-8000-000000000001');

    expect(uploadWithoutToken.status()).toBe(401);
    expect(uploadWithoutFile.status()).toBe(400);
    expect(updateWithoutToken.status()).toBe(401);
    expect(deleteWithoutToken.status()).toBe(401);
  });
});
