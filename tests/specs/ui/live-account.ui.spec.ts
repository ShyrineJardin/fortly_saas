import { expect, test } from '@playwright/test';
import AuthPage from '../../pages/auth.page';

test.describe('live existing test account', () => {
  test('signs in and loads business workspace pages without modifying records', async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.openLogin();
    await auth.loginWithExistingBusiness();

    await expect(page).toHaveURL(/\/business\/gallery$/);
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();

    await page.getByRole('button', { name: 'Services', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Services', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Reviews', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Reply to this review' }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Calendar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Calendar', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '×', exact: true }).click();
  });

  test('public business services and reviews load from the live API', async ({ page }) => {
    const businessLink = process.env.TEST_BUSINESS_EXISTING_LINK;
    if (!businessLink) {
      throw new Error('Missing TEST_BUSINESS_EXISTING_LINK in .env.test');
    }

    await page.goto(businessLink);
    await expect(page.getByRole('button', { name: 'Services', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Services', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Services', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Reviews', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Write a Review', exact: true })).toBeVisible();
  });
});
