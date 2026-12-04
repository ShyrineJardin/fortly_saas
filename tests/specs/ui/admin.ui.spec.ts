import { expect, test } from '@playwright/test';
import AdminPage from '../../pages/admin.page';

test('admin pages require an admin session', async ({ page }) => {
  const admin = new AdminPage(page);
  await admin.open('/admin/dashboard');

  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole('heading', { name: 'Admin Portal' })).toBeVisible();
});

test('admin login displays invalid credentials', async ({ page }) => {
  const admin = new AdminPage(page);
  await admin.mockApi([
    {
      method: 'POST',
      path: '/admin/login',
      status: 401,
      body: { message: 'Invalid credentials' },
    },
  ]);
  await admin.openLogin();
  await admin.login('invalid@example.test', 'not-a-password');

  await expect(page.getByText('Invalid credentials')).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login$/);
});

test('admin can open the dashboard and businesses list', async ({ page }) => {
  const admin = new AdminPage(page);
  await admin.mockAdmin();
  await admin.openLogin();
  await admin.login('admin@example.test', 'test-password');

  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Dashboard Overview' })).toBeVisible();
  await expect(page.getByText('Total Businesses')).toBeVisible();

  await page.getByRole('button', { name: /Manage Businesses/ }).click();

  await expect(page).toHaveURL(/\/admin\/businesses$/);
  await expect(page.getByRole('heading', { name: 'All Businesses' })).toBeVisible();
  await expect(page.getByText('No businesses found')).toBeVisible();
});
