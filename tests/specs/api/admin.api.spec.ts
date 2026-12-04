import { expect, test } from '@playwright/test';
import ApiPage from '../../pages/api.page';

const unknownBusinessId = '00000000-0000-4000-8000-000000000001';

test.describe('API-14/15 admin', () => {
  test('rejects invalid admin credentials', async ({ request }) => {
    const api = new ApiPage(request);
    const response = await api.post('admin/login', {
      email: `api-admin-${Date.now()}@example.invalid`,
      password: `invalid-${Date.now()}`,
    });
    const body = await response.json() as { message: string };

    expect(response.status()).toBe(401);
    expect(body.message).toBe('Invalid credentials');
  });

  test('admin read endpoints require an admin token', async ({ request }) => {
    const api = new ApiPage(request);
    const stats = await api.get('admin/stats');
    const businesses = await api.get('admin/businesses');
    const detail = await api.get(`admin/businesses/${unknownBusinessId}`);

    expect(stats.status()).toBe(401);
    expect(businesses.status()).toBe(401);
    expect(detail.status()).toBe(401);
  });

  test('admin mutation endpoints require an admin token', async ({ request }) => {
    const api = new ApiPage(request);
    const subscription = await api.put(`admin/businesses/${unknownBusinessId}/subscription`, {});
    const pause = await api.put(`admin/businesses/${unknownBusinessId}/pause`, {});
    const extendTrial = await api.put(`admin/businesses/${unknownBusinessId}/extend-trial`, {});
    const settings = await api.put('admin/settings', {});
    const deletion = await api.delete(`admin/businesses/${unknownBusinessId}`);

    expect(subscription.status()).toBe(401);
    expect(pause.status()).toBe(401);
    expect(extendTrial.status()).toBe(401);
    expect(settings.status()).toBe(401);
    expect(deletion.status()).toBe(401);
  });
});
