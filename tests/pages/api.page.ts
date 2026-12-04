import { APIRequestContext, APIResponse } from '@playwright/test';

export interface BusinessApiSession {
  token: string;
  business: {
    id: string;
    slug: string;
    [key: string]: unknown;
  };
}

export function requiredTestEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required test environment variable: ${name}`);
  }
  return value;
}

export function getTestBusinessSlug(): string {
  const link = requiredTestEnv('TEST_BUSINESS_EXISTING_LINK');
  const segments = new URL(link).pathname.split('/').filter(Boolean);
  const slug = segments.find((segment) =>
    !['admin', 'business', 'booking', 'gallery', 'reviews', 'services'].includes(segment)
  );

  if (!slug) {
    throw new Error('TEST_BUSINESS_EXISTING_LINK does not contain a business slug');
  }
  return slug;
}

export default class ApiPage {
  constructor(private readonly request: APIRequestContext) {}

  get(path: string, token?: string, params?: Record<string, string>): Promise<APIResponse> {
    return this.request.get(this.normalizePath(path), {
      headers: this.headers(token),
      params,
    });
  }

  post(path: string, data: Record<string, unknown> = {}, token?: string): Promise<APIResponse> {
    return this.request.post(this.normalizePath(path), {
      headers: this.headers(token),
      data,
    });
  }

  put(path: string, data: Record<string, unknown> = {}, token?: string): Promise<APIResponse> {
    return this.request.put(this.normalizePath(path), {
      headers: this.headers(token),
      data,
    });
  }

  delete(path: string, token?: string): Promise<APIResponse> {
    return this.request.delete(this.normalizePath(path), {
      headers: this.headers(token),
    });
  }

  async loginBusiness(): Promise<BusinessApiSession> {
    const response = await this.post('auth/login', {
      email: requiredTestEnv('TEST_BUSINESS_EXISTING_ACCOUNT'),
      password: requiredTestEnv('TEST_BUSINESS_EXISTING_PASSWORD'),
    });

    if (response.status() !== 200) {
      throw new Error(`Business API login failed with HTTP ${response.status()}`);
    }

    const session = await response.json() as BusinessApiSession;
    if (!session.token || !session.business?.id || !session.business?.slug) {
      throw new Error('Business API login response is missing its token or business identity');
    }
    return session;
  }

  private normalizePath(path: string): string {
    return path.replace(/^\/+/, '');
  }

  private headers(token?: string): Record<string, string> {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }
}
