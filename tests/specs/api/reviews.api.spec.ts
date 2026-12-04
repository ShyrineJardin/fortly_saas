import { expect, test } from '@playwright/test';
import ApiPage, { getTestBusinessSlug } from '../../pages/api.page';

test.describe('API-08 reviews', () => {
  test('public reviews include business identity and rating statistics', async ({ request }) => {
    const api = new ApiPage(request);
    const response = await api.get(`reviews/business/${encodeURIComponent(getTestBusinessSlug())}`);
    const body = await response.json() as {
      reviews: unknown[];
      businessName: string;
      stats: { totalReviews: number; averageRating: string };
    };

    expect(response.status()).toBe(200);
    expect(Array.isArray(body.reviews)).toBe(true);
    expect(body.businessName).toBeTruthy();
    expect(body.stats.totalReviews).toBe(body.reviews.length);
    expect(Number.isNaN(Number(body.stats.averageRating))).toBe(false);
  });

  test('authenticated owner can read review statistics', async ({ request }) => {
    const api = new ApiPage(request);
    const session = await api.loginBusiness();
    const response = await api.get('reviews/my-reviews', session.token);
    const body = await response.json() as {
      reviews: unknown[];
      stats: { totalReviews: number; repliedCount: number };
    };

    expect(response.status()).toBe(200);
    expect(Array.isArray(body.reviews)).toBe(true);
    expect(body.stats.totalReviews).toBe(body.reviews.length);
    expect(body.stats.repliedCount).toBeGreaterThanOrEqual(0);
    expect((await api.get('reviews/my-reviews')).status()).toBe(401);
  });

  test('review creation rejects an unknown business and replies require owner authentication', async ({ request }) => {
    const api = new ApiPage(request);
    const session = await api.loginBusiness();
    const unknownBusiness = await api.post('reviews', {
      businessSlug: `no-such-business-${Date.now()}`,
      clientName: 'API Test Client',
      clientEmail: 'api-test-client@example.invalid',
      rating: 5,
      comment: 'Disposable API test review.',
    });
    const anonymousReply = await api.put('reviews/00000000-0000-4000-8000-000000000001/reply', {
      businessReply: 'Test reply',
    });
    const missingReview = await api.put(
      'reviews/00000000-0000-4000-8000-000000000001/reply',
      { businessReply: 'Test reply' },
      session.token
    );

    expect(unknownBusiness.status()).toBe(404);
    expect(anonymousReply.status()).toBe(401);
    expect(missingReview.status()).toBe(404);
  });
});
