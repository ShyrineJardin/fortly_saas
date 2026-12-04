import { expect, test } from '@playwright/test';
import ApiPage, { getTestBusinessSlug } from '../../pages/api.page';

test.describe('API-05 business profile', () => {
  test('public business profile includes related content without password', async ({ request }) => {
    const api = new ApiPage(request);
    const slug = getTestBusinessSlug();
    const response = await api.get(`business/${encodeURIComponent(slug)}`);
    const body = await response.json() as {
      business: {
        slug: string;
        password?: string;
        services?: unknown[];
        gallery?: unknown[];
        schedules?: unknown[];
        reviews?: unknown[];
      };
    };

    expect(response.status()).toBe(200);
    expect(body.business.slug).toBe(slug);
    expect(body.business).not.toHaveProperty('password');
    expect(body.business.services).toBeDefined();
    expect(body.business.gallery).toBeDefined();
    expect(body.business.schedules).toBeDefined();
    expect(body.business.reviews).toBeDefined();
  });

  test('returns not found for an unknown business slug', async ({ request }) => {
    const api = new ApiPage(request);
    const response = await api.get(`business/no-such-business-${Date.now()}`);
    const body = await response.json() as { message: string };

    expect(response.status()).toBe(404);
    expect(body.message).toBe('Business not found');
  });

  test('requires authentication for onboarding, profile, and policy updates', async ({ request }) => {
    const api = new ApiPage(request);
    const onboarding = await api.put('business/onboarding', {});
    const profile = await api.put('business/profile', {});
    const policy = await api.put('business/booking-policy', {});

    expect(onboarding.status()).toBe(401);
    expect(profile.status()).toBe(401);
    expect(policy.status()).toBe(401);
  });
});
