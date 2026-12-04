import { Page } from '@playwright/test';
import path from 'path';
import BasePage from './base.page';

export default class AuthPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  async openLogin() {
    await this.open('/business/login');
  }

  async openSignup() {
    await this.open('/business/signup');
  }

  async openForgotPassword() {
    await this.open('/business/forgot-password');
  }

  async login(email: string, password: string) {
    await this.page.getByLabel('Email', { exact: true }).fill(email);
    await this.page.getByLabel('Password', { exact: true }).fill(password);
    await this.page.getByRole('button', { name: 'Sign In', exact: true }).click();
  }

  async loginWithExistingBusiness() {
    const email = process.env.TEST_BUSINESS_EXISTING_ACCOUNT;
    const password = process.env.TEST_BUSINESS_EXISTING_PASSWORD;
    if (!email || !password) {
      throw new Error('Missing existing business test account credentials in .env.test');
    }
    await this.login(email, password);
  }

  async fillSignup(businessName: string, email: string, password: string, confirmation = password) {
    await this.page.getByLabel('Business Name *').fill(businessName);
    await this.page.getByLabel('Email *').fill(email);
    await this.page.getByRole('textbox', { name: 'Password *', exact: true }).fill(password);
    await this.page.getByRole('textbox', { name: 'Confirm Password *', exact: true }).fill(confirmation);
  }

  async acceptTerms() {
    await this.page.getByRole('checkbox', {
      name: /agree to the terms of service and privacy policy/i,
    }).check();
  }

  async requestPasswordReset(email: string) {
    await this.page.getByLabel('Email Address').fill(email);
    await this.page.getByRole('button', { name: 'Send Reset Link' }).click();
  }

  async uploadOnboardingLogo() {
    await this.page.locator('#logo').setInputFiles(path.resolve(__dirname, '../assets/logo.jpg'));
  }
}
