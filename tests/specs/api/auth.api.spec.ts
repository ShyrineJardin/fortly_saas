import { expect, test } from '@playwright/test';
import ApiPage, { requiredTestEnv } from '../../pages/api.page';

test.describe('API-02/03/04/13 authentication', () => {
  test('business login returns a token and /auth/me excludes password', async ({ request }) => {
    const api = new ApiPage(request);
    const session = await api.loginBusiness();
    const response = await api.get('auth/me', session.token);
    const body = await response.json() as {
      business: { email: string; password?: string; slug: string };
    };

    expect(response.status()).toBe(200);
    expect(body.business.slug).toBe(session.business.slug);
    expect(body.business.email).toBe(session.business.email);
    expect(body.business).not.toHaveProperty('password');
  });

  test('rejects invalid business credentials', async ({ request }) => {
    const api = new ApiPage(request);
    const response = await api.post('auth/login', {
      email: requiredTestEnv('TEST_BUSINESS_EXISTING_ACCOUNT'),
      password: `invalid-${Date.now()}`,
    });
    const body = await response.json() as { message: string };

    expect(response.status()).toBe(400);
    expect(body.message).toBe('Invalid credentials');
  });

  test('rejects signup when the existing account email is reused', async ({ request }) => {
    const api = new ApiPage(request);
    const session = await api.loginBusiness();
    const response = await api.post('auth/signup', {
      businessName: `Duplicate API Test ${Date.now()}`,
      email: session.business.email,
      password: 'valid-api-test-password',
    });
    const body = await response.json() as { message: string };

    expect(response.status()).toBe(400);
    expect(body.message).toBe('Email already registered');
  });

  test('requires a valid token for /auth/me', async ({ request }) => {
    const api = new ApiPage(request);
    const missingToken = await api.get('auth/me');
    const invalidToken = await api.get('auth/me', 'invalid-test-token');

    expect(missingToken.status()).toBe(401);
    expect(invalidToken.status()).toBe(401);
  });

  test('forgot-password does not disclose an unknown email', async ({ request }) => {
    const api = new ApiPage(request);
    const response = await api.post('auth/forgot-password', {
      email: `api-unknown-${Date.now()}@example.invalid`,
    });
    const body = await response.json() as { message: string };

    expect(response.status()).toBe(200);
    expect(body.message).toBe('If an account exists with this email, a password reset link has been sent.');
  });

  test('rejects an invalid reset token without changing an account', async ({ request }) => {
    const api = new ApiPage(request);
    const response = await api.post('auth/reset-password', {
      token: `invalid-api-token-${Date.now()}`,
      password: 'valid-api-test-password',
    });
    const body = await response.json() as { message: string };

    expect(response.status()).toBe(400);
    expect(body.message).toBe('Invalid or expired reset token. Please request a new password reset.');
  });

  test('requires authentication to delete an account', async ({ request }) => {
    const api = new ApiPage(request);
    const response = await api.delete('auth/account');

    expect(response.status()).toBe(401);
  });

  test('Google OAuth start responds with a provider redirect', async ({ request }) => {
    const response = await request.get('auth/google', { maxRedirects: 0 });

    expect(response.status()).toBe(302);
    expect(response.headers().location).toMatch(/^https:\/\/accounts\.google\.com\//);
  });
});
