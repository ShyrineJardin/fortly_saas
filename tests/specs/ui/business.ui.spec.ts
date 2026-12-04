import { expect, test } from '@playwright/test';
import BusinessPage from '../../pages/business.page';

test.beforeEach(async ({ page }) => {
  const app = new BusinessPage(page);
  await app.setBusinessSession();
  await app.mockWorkspace();
});

test('business gallery shows an empty state and upload control', async ({ page }) => {
  const business = new BusinessPage(page);
  await business.openGallery();

  await expect(page.getByText('No media uploaded yet')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upload' })).toBeVisible();
});

test('business gallery displays an uploaded image', async ({ page }) => {
  const business = new BusinessPage(page);
  await business.setBusinessSession();
  await business.mockGalleryUpload('sample-image.png');
  await business.openGallery();

  await business.uploadGalleryAsset('sample-image.png');

  const image = page.getByRole('img', { name: 'Test upload' });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});

test('business gallery displays an uploaded video', async ({ page }) => {
  const business = new BusinessPage(page);
  await business.setBusinessSession();
  await business.mockGalleryUpload('sample-video.mp4');
  await business.openGallery();

  await business.uploadGalleryAsset('sample-video.mp4');

  const video = page.locator('video').first();
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute('src', '/tests/assets/sample-video.mp4');
});

test('business services shows an empty state and add-service action', async ({ page }) => {
  const business = new BusinessPage(page);
  await business.openServices();

  await expect(page.getByText('No services yet. Add your first service!')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add Service' })).toBeVisible();
});

test('service editor switches service type and updates its duration label', async ({ page }) => {
  const business = new BusinessPage(page);
  await business.openServices();
  await business.openAddService();

  await business.chooseServiceType('preparation');

  await expect(page.getByText('Preparation Time', { exact: true })).toBeVisible();
  await expect(page.getByText(/Client books a pickup date/)).toBeVisible();
});

test('business reviews shows empty summary and review state', async ({ page }) => {
  const business = new BusinessPage(page);
  await business.openReviews();

  await expect(page.getByText('0 reviews')).toBeVisible();
  await expect(page.getByText('No reviews yet')).toBeVisible();
});

test('business owner can reply to a review', async ({ page }) => {
  const business = new BusinessPage(page);
  await business.setBusinessSession();
  await business.mockReviewReplies();
  await business.openReviews();

  await business.startReviewReply();
  await business.saveReviewReply('Thank you for your feedback.');

  await expect(page.getByText('Thank you for your feedback.')).toBeVisible();
  await expect(page.getByText('Your reply')).toBeVisible();
});

test('business calendar switches to an empty list view', async ({ page }) => {
  const business = new BusinessPage(page);
  await business.openCalendar();

  await expect(page.getByRole('heading', { name: 'Calendar' })).toBeVisible();
  await business.switchCalendarToList();

  await expect(page.getByText('No bookings found')).toBeVisible();
  await page.getByPlaceholder('Search by client name, email, or service...').fill('no match');
  await page.getByRole('combobox').selectOption('pending');
  await expect(page.getByText('No bookings found')).toBeVisible();
});
