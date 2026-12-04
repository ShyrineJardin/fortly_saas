import { expect, test } from '@playwright/test';
import AuthPage from '../../pages/auth.page';
import BasePage from '../../pages/base.page';

test('root route opens business login', async ({ page }) => {
  const app = new BasePage(page);

  await app.open('/');

  await expect(page).toHaveURL(/\/business\/login$/);
  await expect(page.getByRole('heading', { name: /Welcome back/i })).toBeVisible();
});

test('business login shows API credential errors', async ({ page }) => {
  const auth = new AuthPage(page);
  await auth.mockApi([
    {
      method: 'POST',
      path: '/auth/login',
      status: 400,
      body: { message: 'Invalid credentials' },
    },
  ]);
  await auth.openLogin();

  await auth.login('invalid@example.test', 'incorrect-password');

  await expect(page.getByText('Invalid credentials')).toBeVisible();
  await expect(page).toHaveURL(/\/business\/login$/);
});

test('signup validates confirmation and previews a normalized slug', async ({ page }) => {
  const auth = new AuthPage(page);
  await auth.openSignup();

  await auth.fillSignup('My Test Shop', 'owner@example.test', 'short', 'short');
  await auth.acceptTerms();
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByText('Password must be at least 6 characters')).toBeVisible();

  await auth.fillSignup('My Test Shop', 'owner@example.test', 'valid-pass', 'different-pass');
  await expect(page.getByText('fortly.xyz/my-test-shop')).toBeVisible();
  await page.getByRole('button', { name: 'Create Account' }).click();

  await expect(page.getByText('Passwords do not match!')).toBeVisible();
});

test('forgot password shows non-enumerating success state', async ({ page }) => {
  const auth = new AuthPage(page);
  await auth.mockApi([
    {
      method: 'POST',
      path: '/auth/forgot-password',
      body: { message: 'If an account exists with this email, a password reset link has been sent.' },
    },
  ]);
  await auth.openForgotPassword();

  await auth.requestPasswordReset('owner@example.test');

  await expect(page.getByRole('heading', { name: 'Check your email!' })).toBeVisible();
  await expect(page.getByText(/check your inbox and spam folder/i)).toBeVisible();
});

test('reset password without a token offers a fresh reset link', async ({ page }) => {
  const app = new BasePage(page);
  await app.open('/business/reset-password');

  await expect(page.getByRole('heading', { name: 'Invalid Reset Link' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Request New Reset Link' })).toHaveAttribute(
    'href',
    '/business/forgot-password'
  );
});

test('reset password accepts a matching password and returns to login', async ({ page }) => {
  const app = new BasePage(page);
  await app.mockApi([
    {
      method: 'POST',
      path: '/auth/reset-password',
      body: { message: 'Password reset successful.' },
    },
  ]);
  page.on('dialog', (dialog) => dialog.accept());
  await app.open('/business/reset-password?token=valid-test-token');

  await page.getByRole('textbox', { name: 'New Password', exact: true }).fill('new-test-password');
  await page.getByRole('textbox', { name: 'Confirm New Password', exact: true }).fill('different-password');
  await page.getByRole('button', { name: 'Reset Password' }).click();
  await expect(page.getByText('Passwords do not match')).toBeVisible();

  await page.getByRole('textbox', { name: 'Confirm New Password', exact: true }).fill('new-test-password');
  await page.getByRole('button', { name: 'Reset Password' }).click();

  await expect(page).toHaveURL(/\/business\/login$/);
});

test('OAuth callback without a token returns to login', async ({ page }) => {
  const app = new BasePage(page);
  await app.open('/auth/callback');

  await expect(page).toHaveURL(/\/business\/login\?error=/);
  await expect(page.getByRole('heading', { name: /Welcome back/i })).toBeVisible();
});

test('OAuth callback with an onboarded account opens the workspace', async ({ page }) => {
  const app = new BasePage(page);
  await app.mockApi([
    { method: 'GET', path: '/auth/me', body: { business: { onboardingCompleted: true } } },
    { method: 'GET', path: '/gallery/my-gallery', body: { gallery: [] } },
  ]);
  await app.open('/auth/callback?token=playwright-token&slug=test-business&onboarding=true');

  await expect(page).toHaveURL(/\/business\/gallery$/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('token'))).toBe('playwright-token');
});

test('onboarding enforces the required business name', async ({ page }) => {
  const app = new BasePage(page);
  await app.setBusinessSession();
  await app.mockApi([
    {
      method: 'GET',
      path: '/auth/me',
      body: {
        business: {
          businessName: 'New Business',
          ownerName: '',
          category: '',
          logo: null,
        },
      },
    },
  ]);
  await app.open('/business/onboarding');

  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByPlaceholder('Enter your business name')).toHaveAttribute('required', '');
});

test('onboarding displays a selected logo preview', async ({ page }) => {
  const auth = new AuthPage(page);
  await auth.setBusinessSession();
  await auth.mockApi([
    {
      method: 'GET',
      path: '/auth/me',
      body: {
        business: {
          businessName: 'New Business',
          ownerName: '',
          category: '',
          logo: null,
        },
      },
    },
  ]);
  await auth.open('/business/onboarding');

  await auth.uploadOnboardingLogo();

  const logo = page.getByRole('img', { name: 'Logo preview' });
  await expect(logo).toBeVisible();
  await expect.poll(() => logo.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
