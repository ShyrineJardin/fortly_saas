import { Page } from '@playwright/test';
import BasePage, { ApiStub } from './base.page';

export default class ClientPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  async mockBusiness(
    slug = 'sweetora',
    overrides: Record<string, unknown> = {},
    extraStubs: ApiStub[] = []
  ) {
    const business = {
      id: 'business-1',
      businessName: 'Sweetora',
      slug,
      ownerName: 'Test Owner',
      onboardingCompleted: true,
      isPaused: false,
      timezone: 'Asia/Manila',
      phone: '555-0100',
      location: 'Test Location',
      bookingPolicyTitle: 'Booking Policy',
      bookingPolicyDescription: 'Please arrive on time.',
      bookingPolicyList: ['Provide 24 hours notice for cancellations.'],
      schedules: [
        { dayOfWeek: 'Monday', enabled: true, startTime: '09:00', endTime: '17:00' },
        { dayOfWeek: 'Tuesday', enabled: true, startTime: '09:00', endTime: '17:00' },
        { dayOfWeek: 'Wednesday', enabled: true, startTime: '09:00', endTime: '17:00' },
        { dayOfWeek: 'Thursday', enabled: true, startTime: '09:00', endTime: '17:00' },
        { dayOfWeek: 'Friday', enabled: true, startTime: '09:00', endTime: '17:00' },
        { dayOfWeek: 'Saturday', enabled: true, startTime: '09:00', endTime: '17:00' },
        { dayOfWeek: 'Sunday', enabled: true, startTime: '09:00', endTime: '17:00' },
      ],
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
      gallery: [],
      reviews: [],
      ...overrides,
    };

    const stubs: ApiStub[] = [
      { method: 'GET', path: `/business/${slug}`, body: { business } },
      { method: 'GET', path: `/chat/public/${slug}`, body: { name: business.businessName, logo: null, slug } },
      ...extraStubs,
    ];
    await this.mockApi(stubs);
  }

  async openGallery(slug = 'sweetora') {
    await this.open(`/${slug}/gallery`);
  }

  async openServices(slug = 'sweetora') {
    await this.open(`/${slug}/services`);
  }

  async openReviews(slug = 'sweetora') {
    await this.open(`/${slug}/reviews`);
  }

  async openAppointments() {
    await this.page.getByTitle('View Appointments').click();
  }

  async findAppointmentsByEmail(email: string) {
    await this.openAppointments();
    await this.page.locator('input[placeholder="your@email.com"]:visible').last().fill(email);
    await this.page.getByRole('button', { name: 'View My Appointments' }).click();
  }

  async openBookingWithoutService(slug = 'sweetora') {
    await this.open(`/${slug}/booking`);
  }

  async bookService(serviceName: string) {
    const serviceHeading = this.page.getByRole('heading', { name: serviceName, exact: true });
    await serviceHeading.locator('xpath=../../..').getByRole('button').last().click();
  }

  async writeReview(name: string, email: string, review: string) {
    await this.page.getByRole('button', { name: 'Write a Review' }).click();
    await this.page.getByPlaceholder('Full name').fill(name);
    await this.page.getByPlaceholder('your@email.com').fill(email);
    await this.page.getByPlaceholder('Share your experience...').fill(review);
  }

  async selectReviewRating(rating: number) {
    await this.page.getByRole('heading', { name: 'Write a Review' })
      .locator('..')
      .getByRole('button')
      .nth(rating - 1)
      .click();
  }

  async submitReview() {
    await this.page.getByRole('button', { name: 'Submit Review' }).click();
  }

  async chooseFirstAvailableBookingDate() {
    for (let month = 0; month < 12; month += 1) {
      const days = this.page.locator('button:not([disabled])').filter({ hasText: /^\d+$/ });
      if (await days.count()) {
        await days.first().click();
        return;
      }

      const monthHeading = this.page.getByRole('heading', { name: /^[A-Za-z]+ \d{4}$/ });
      await monthHeading.locator('..').getByRole('button').last().click();
    }

    throw new Error('No selectable booking date found in the next 12 months');
  }

  async selectBookingTime(display: string) {
    await this.page.getByRole('button', { name: display, exact: true }).click();
  }

  async confirmBooking() {
    await this.page.getByRole('button', { name: /Confirm Appointment/ }).click();
  }

  async fillBookingDetails(name: string, email: string, phone: string) {
    await this.page.getByPlaceholder('John Doe').fill(name);
    await this.page.getByPlaceholder('john@example.com').fill(email);
    await this.page.getByPlaceholder('+1 (555) 000-0000').fill(phone);
    await this.page.getByRole('checkbox', { name: /agree to our booking policy/i }).check();
  }
}
