import { expect, test } from '@playwright/test';
import ClientPage from '../../pages/client.page';
import { ApiStub } from '../../pages/base.page';

const publicReviewStub: ApiStub = {
  method: 'GET',
  path: '/reviews/business/sweetora',
  body: {
    reviews: [],
    businessName: 'Sweetora',
    stats: { totalReviews: 0, averageRating: '0.0' },
  },
};

test('public services show the service and its details', async ({ page }) => {
  const client = new ClientPage(page);
  await client.mockBusiness('sweetora', {
    services: [
      {
        id: 'service-1',
        name: 'Test Consultation',
        duration: '30 minutes',
        price: '50',
        description: 'A sample appointment service.',
        serviceType: 'appointment',
      },
    ],
  });
  await client.openServices();

  await expect(page.getByRole('heading', { name: 'Test Consultation' })).toBeVisible();
  await page.getByRole('button', { name: 'More Details' }).click();
  await expect(page.getByText('A sample appointment service.')).toBeVisible();
});

test('public gallery shows an empty state', async ({ page }) => {
  const client = new ClientPage(page);
  await client.mockBusiness('sweetora', {}, [
    { method: 'GET', path: '/gallery/business/sweetora', body: { gallery: [] } },
  ]);
  await client.openGallery();

  await expect(page.getByText('No photos or videos yet')).toBeVisible();
});

test('public review form validates required fields and rating', async ({ page }) => {
  const client = new ClientPage(page);
  await client.mockBusiness('sweetora', {}, [publicReviewStub]);
  await client.openReviews();

  await client.writeReview('Test Client', 'client@example.test', 'Great service.');
  await client.submitReview();

  await expect(page.getByText('Please select a rating')).toBeVisible();
});

test('public review form submits a rated review', async ({ page }) => {
  const client = new ClientPage(page);
  await client.mockBusiness('sweetora', {}, [
    publicReviewStub,
    {
      method: 'POST',
      path: '/reviews',
      status: 201,
      body: { message: 'Review submitted successfully!' },
    },
  ]);
  await client.openReviews();

  await client.writeReview('Test Client', 'client@example.test', 'Great service.');
  await client.selectReviewRating(5);
  await client.submitReview();

  await expect(page.getByRole('heading', { name: 'Write a Review' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Write a Review' })).toBeVisible();
});

test('booking route without a selected service returns to services', async ({ page }) => {
  const client = new ClientPage(page);
  await client.mockBusiness();
  await client.openBookingWithoutService();

  await expect(page).toHaveURL(/\/sweetora\/services$/);
  await expect(page.getByRole('heading', { name: 'Test Consultation' })).toBeVisible();
});

test('client can complete an appointment booking with available mocked slots', async ({ page }) => {
  const client = new ClientPage(page);
  const bookingDate = new Date();
  bookingDate.setDate(bookingDate.getDate() + 1);
  const datePath = /^\/bookings\/available-slots\/sweetora\/\d{4}-\d{2}-\d{2}$/;
  const stubs: ApiStub[] = [
    {
      method: 'GET',
      path: datePath,
      body: {
        availableSlots: [{ time: '09:00', display: '9:00 AM' }],
        takenSlots: [],
        closedDay: false,
        blockedByOccupancy: false,
        minAdvanceDays: 0,
        timezone: 'Asia/Manila',
      },
    },
    {
      method: 'POST',
      path: '/bookings',
      status: 201,
      body: {
        booking: {
          id: 'booking-1',
          bookingDate: bookingDate.toISOString().slice(0, 10),
          bookingTime: '09:00',
          clientName: 'Test Client',
          clientEmail: 'client@example.test',
          status: 'pending',
        },
        hasChatHistory: false,
        chatMessageCount: 0,
      },
    },
  ];
  await client.mockBusiness('sweetora', {}, stubs);
  await client.openServices();
  await client.bookService('Test Consultation');

  await expect(page.getByText('Select your appointment date')).toBeVisible();
  await client.chooseFirstAvailableBookingDate();
  await client.selectBookingTime('9:00 AM');
  await client.fillBookingDetails('Test Client', 'client@example.test', '5550100');
  await client.confirmBooking();

  await expect(page).toHaveURL(/\/sweetora\/confirmation$/);
  await expect(page.getByRole('heading', { name: 'Booking Confirmed' })).toBeVisible();
  await expect(page.getByText('Test Consultation')).toBeVisible();
});

test('appointment lookup shows an empty result for an email without bookings', async ({ page }) => {
  const client = new ClientPage(page);
  await client.mockBusiness('sweetora', {}, [
    {
      method: 'GET',
      path: /^\/bookings\/client\/.+$/,
      body: { bookings: [] },
    },
  ]);
  await client.openGallery();

  await client.findAppointmentsByEmail('client@example.test');

  await expect(page.getByText('No bookings found for this email.').first()).toBeVisible();
});

test('paused public business displays an unavailable state', async ({ page }) => {
  const client = new ClientPage(page);
  await client.mockApi([
    {
      method: 'GET',
      path: '/business/paused-business',
      status: 403,
      body: {
        isPaused: true,
        business: { businessName: 'Paused Business', slug: 'paused-business' },
      },
    },
    {
      method: 'GET',
      path: '/chat/public/paused-business',
      body: { name: 'Paused Business', slug: 'paused-business' },
    },
  ]);
  await client.openGallery('paused-business');

  await expect(page.getByText('is temporarily unavailable.')).toBeVisible();
});

test('unknown business is shown as not found', async ({ page }) => {
  const client = new ClientPage(page);
  await client.mockApi([
    {
      method: 'GET',
      path: '/business/no-such-business',
      status: 404,
      body: { message: 'Business not found' },
    },
    {
      method: 'GET',
      path: '/chat/public/no-such-business',
      status: 404,
      body: { message: 'Business not found' },
    },
  ]);
  await client.openGallery('no-such-business');

  await expect(page.getByRole('heading', { name: 'Business Not Found' })).toBeVisible();
});
