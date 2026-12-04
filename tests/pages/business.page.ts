import { Page } from '@playwright/test';
import path from 'path';
import BasePage, { ApiStub } from './base.page';

const business = {
  id: 'business-1',
  businessName: 'Test Business',
  email: 'owner@example.test',
  slug: 'test-business',
  ownerName: 'Test Owner',
  onboardingCompleted: true,
  isPaused: false,
  schedules: [],
  bookingPolicyTitle: 'Booking Policy',
  bookingPolicyDescription: '',
  bookingPolicyList: [],
};

export default class BusinessPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  async mockWorkspace(extraStubs: ApiStub[] = []) {
    await this.mockApi([
      { method: 'GET', path: '/auth/me', body: { business } },
      { method: 'GET', path: '/gallery/my-gallery', body: { gallery: [] } },
      { method: 'GET', path: '/services/my-services', body: { services: [] } },
      {
        method: 'GET',
        path: '/reviews/my-reviews',
        body: { reviews: [], stats: { totalReviews: 0, averageRating: '0.0', repliedCount: 0 } },
      },
      { method: 'GET', path: '/bookings/my-bookings', body: { bookings: [] } },
      ...extraStubs,
    ]);
  }

  async mockGalleryUpload(asset: 'sample-image.png' | 'sample-video.mp4' = 'sample-image.png') {
    const mediaType = asset.endsWith('.mp4') ? 'video' : 'image';
    const mediaUrl = `/tests/assets/${asset}`;
    await this.page.route(`**${mediaUrl}`, (route) =>
      route.fulfill({ path: path.resolve(__dirname, '../assets', asset) })
    );

    let gallery: Array<Record<string, unknown>> = [];
    await this.mockApi([
      { method: 'GET', path: '/auth/me', body: { business } },
      {
        method: 'GET',
        path: '/gallery/my-gallery',
        handler: (route) => route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({ gallery }),
        }),
      },
      {
        method: 'POST',
        path: '/gallery',
        status: 201,
        handler: async (route) => {
          const item = {
            id: 'gallery-1',
            mediaType,
            mediaUrl,
            caption: 'Test upload',
            order: 0,
          };
          gallery = [...gallery, item];
          await route.fulfill({
            status: 201,
            contentType: 'application/json',
            body: JSON.stringify({ galleryItem: item }),
          });
        },
      },
    ]);
  }

  async mockReviewReplies() {
    let review = {
      id: 'review-1',
      clientName: 'Test Client',
      rating: 5,
      comment: 'Great service.',
      createdAt: new Date().toISOString(),
      businessReply: null as string | null,
    };
    await this.mockApi([
      { method: 'GET', path: '/auth/me', body: { business } },
      {
        method: 'GET',
        path: '/reviews/my-reviews',
        handler: (route) => route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({
            reviews: [review],
            stats: { totalReviews: 1, averageRating: '5.0', repliedCount: review.businessReply ? 1 : 0 },
          }),
        }),
      },
      {
        method: 'PUT',
        path: '/reviews/review-1/reply',
        handler: async (route) => {
          const payload = route.request().postDataJSON() as { businessReply: string };
          review = { ...review, businessReply: payload.businessReply };
          await route.fulfill({
            contentType: 'application/json',
            body: JSON.stringify({ review }),
          });
        },
      },
    ]);
  }

  async openGallery() {
    await this.open('/business/gallery');
  }

  async openServices() {
    await this.open('/business/services');
  }

  async openReviews() {
    await this.open('/business/reviews');
  }

  async openCalendar() {
    await this.open('/business/calendar');
  }

  async switchCalendarToList() {
    await this.page.getByRole('button', { name: 'List', exact: true }).click();
  }

  async uploadGalleryAsset(asset: 'sample-image.png' | 'sample-video.mp4') {
    const fileChooser = this.page.waitForEvent('filechooser');
    await this.page.getByRole('button', { name: 'Upload' }).click();
    await (await fileChooser).setFiles(path.resolve(__dirname, '../assets', asset));
  }

  async openAddService() {
    await this.page.getByRole('button', { name: 'Add Service' }).click();
  }

  async chooseServiceType(type: 'appointment' | 'preparation' | 'occupancy') {
    const labels = {
      appointment: /appointment.*time-slot/i,
      preparation: /preparation \/ order/i,
      occupancy: /occupancy \/ rental/i,
    };
    await this.page.getByRole('radio', { name: labels[type] }).check();
  }

  async startReviewReply() {
    await this.page.getByRole('button', { name: 'Reply to this review' }).click();
  }

  async saveReviewReply(reply: string) {
    await this.page.getByPlaceholder('Write your reply...').fill(reply);
    await this.page.getByRole('button', { name: 'Save Reply' }).click();
  }
}
