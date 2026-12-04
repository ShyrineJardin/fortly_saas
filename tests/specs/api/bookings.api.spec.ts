import { expect, test } from '@playwright/test';
import ApiPage, { getTestBusinessSlug } from '../../pages/api.page';

const unknownBookingId = '00000000-0000-4000-8000-000000000001';

function futureDate(daysAhead = 14): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

async function getServiceId(api: ApiPage, slug: string): Promise<string> {
  const response = await api.get(`business/${encodeURIComponent(slug)}`);
  const body = await response.json() as {
    business?: { services?: Array<{ id: string }> };
  };

  expect(response.status()).toBe(200);
  const serviceId = body.business?.services?.[0]?.id;
  expect(serviceId, 'the test business must have at least one active service').toBeTruthy();
  return serviceId as string;
}

test.describe('API-09/10/11 bookings', () => {
  test('available-slots includes availability and booking policy metadata', async ({ request }) => {
    const api = new ApiPage(request);
    const slug = getTestBusinessSlug();
    const serviceId = await getServiceId(api, slug);
    const response = await api.get(
      `bookings/available-slots/${encodeURIComponent(slug)}/${futureDate()}`,
      undefined,
      { serviceId }
    );
    const body = await response.json() as {
      availableSlots: unknown[];
      takenSlots: unknown[];
      closedDay: boolean;
      blockedByOccupancy: boolean;
      timezone: string;
      minAdvanceDays: number;
    };

    expect(response.status()).toBe(200);
    expect(Array.isArray(body.availableSlots)).toBe(true);
    expect(Array.isArray(body.takenSlots)).toBe(true);
    expect(typeof body.closedDay).toBe('boolean');
    expect(typeof body.blockedByOccupancy).toBe('boolean');
    expect(body.timezone).toBeTruthy();
    expect(body.minAdvanceDays).toBeGreaterThanOrEqual(0);
  });

  test('check-availability returns a boolean for an available or unavailable slot', async ({ request }) => {
    const api = new ApiPage(request);
    const slug = getTestBusinessSlug();
    const serviceId = await getServiceId(api, slug);
    const bookingDate = futureDate();
    const slotsResponse = await api.get(
      `bookings/available-slots/${encodeURIComponent(slug)}/${bookingDate}`,
      undefined,
      { serviceId }
    );
    const slots = await slotsResponse.json() as { availableSlots: Array<{ time: string }> };
    const bookingTime = slots.availableSlots[0]?.time ?? '00:00';
    const response = await api.post('bookings/check-availability', {
      businessSlug: slug,
      serviceId,
      bookingDate,
      bookingTime,
    });
    const body = await response.json() as { available: boolean; message: string };

    expect(response.status()).toBe(200);
    expect(typeof body.available).toBe('boolean');
    expect(body.message).toMatch(/Time slot is (available|not available)/);
    if (slots.availableSlots.length > 0) {
      expect(body.available).toBe(true);
    }
  });

  test('unknown businesses and services return not found for slot lookup', async ({ request }) => {
    const api = new ApiPage(request);
    const unknownBusiness = await api.get(
      `bookings/available-slots/no-such-business-${Date.now()}/${futureDate()}`,
      undefined,
      { serviceId: '00000000-0000-4000-8000-000000000001' }
    );
    const unknownService = await api.get(
      `bookings/available-slots/${encodeURIComponent(getTestBusinessSlug())}/${futureDate()}`,
      undefined,
      { serviceId: '00000000-0000-4000-8000-000000000001' }
    );

    expect(unknownBusiness.status()).toBe(404);
    expect(unknownService.status()).toBe(404);
  });

  test('business owner can read bookings and filter by status', async ({ request }) => {
    const api = new ApiPage(request);
    const session = await api.loginBusiness();
    const allResponse = await api.get('bookings/my-bookings', session.token);
    const pendingResponse = await api.get('bookings/my-bookings', session.token, { status: 'pending' });
    const all = await allResponse.json() as { bookings: unknown[] };
    const pending = await pendingResponse.json() as { bookings: Array<{ status: string }> };

    expect(allResponse.status()).toBe(200);
    expect(pendingResponse.status()).toBe(200);
    expect(Array.isArray(all.bookings)).toBe(true);
    expect(pending.bookings.every((booking) => booking.status === 'pending')).toBe(true);
    expect((await api.get('bookings/my-bookings')).status()).toBe(401);
  });

  test('client lookup returns an empty list for an unknown test email', async ({ request }) => {
    const api = new ApiPage(request);
    const email = `api-no-bookings-${Date.now()}@example.invalid`;
    const response = await api.get(
      `bookings/client/${encodeURIComponent(email)}`,
      undefined,
      { businessSlug: getTestBusinessSlug() }
    );
    const body = await response.json() as { bookings: unknown[] };

    expect(response.status()).toBe(200);
    expect(body.bookings).toEqual([]);
  });

  test('booking detail requires authentication and unknown IDs return not found', async ({ request }) => {
    const api = new ApiPage(request);
    const session = await api.loginBusiness();
    const anonymous = await api.get(`bookings/${unknownBookingId}`);
    const missing = await api.get(`bookings/${unknownBookingId}`, session.token);

    expect(anonymous.status()).toBe(401);
    expect(missing.status()).toBe(404);
  });

  test('rejects invalid status and unknown booking mutations', async ({ request }) => {
    const api = new ApiPage(request);
    const session = await api.loginBusiness();
    const invalidStatus = await api.put(
      `bookings/${unknownBookingId}/status`,
      { status: 'not-a-booking-status' },
      session.token
    );
    const anonymousStatus = await api.put(`bookings/${unknownBookingId}/status`, { status: 'pending' });
    const reschedule = await api.put(`bookings/${unknownBookingId}/reschedule`, {
      bookingDate: futureDate(),
      bookingTime: '09:00',
      clientEmail: 'api-no-booking@example.invalid',
    });
    const cancel = await api.put(`bookings/${unknownBookingId}/cancel`, {
      clientEmail: 'api-no-booking@example.invalid',
      reason: 'Disposable API test',
    });

    expect(invalidStatus.status()).toBe(400);
    expect(anonymousStatus.status()).toBe(401);
    expect(reschedule.status()).toBe(404);
    expect(cancel.status()).toBe(404);
  });
});
