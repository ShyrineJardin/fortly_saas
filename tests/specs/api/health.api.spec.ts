import { expect, test } from '@playwright/test';

test.describe('API-01 health', () => {
  test('returns a healthy JSON response without authentication', async ({ request }) => {
    const response = await request.get('health');
    const body = await response.json() as { status: string; message: string };

    expect(response.status()).toBe(200);
    await expect(response).toBeOK();
    expect(body).toEqual({
      status: 'ok',
      message: 'Server is running',
    });
  });
});
