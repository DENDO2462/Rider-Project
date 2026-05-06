/**
 * Support / Content service.
 *
 * Driver-service does NOT yet expose /api/v1/support/*. The rider app keeps
 * the surface stable so screens compile, but every method currently resolves
 * to an empty payload. When the admin-panel-driven endpoints land
 * (`/api/v1/support/app-guide`, `/api/v1/support/faq`, etc.), only this file
 * needs to swap the no-ops for real `apiClient.get(...)` calls — no screen
 * changes are required.
 *
 * App-guide cards are content the admin panel owns: any tour entry the admin
 * publishes through the future endpoint will surface here automatically once
 * the backend route exists. Until then, `AppGuideScreen` falls back to its
 * built-in localized defaults so the rider always sees something.
 */
import apiClient from '../client';

export interface FaqEntry {
  id: string;
  category: 'orders' | 'payment' | 'account' | 'safety';
  question: string;
  answer: string;
  order: number;
}

export interface SupportTicket {
  id: string;
  category: string;
  subject: string;
  description: string;
  orderId: string | null;
  status: string;
  createdAt: string;
}

export interface DigitalDocument {
  type: 'partner_id' | 'aadhaar' | 'pan' | 'driving_license' | 'rc' | 'insurance';
  title: string;
  downloadUrl: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  status: 'available' | 'pending' | 'rejected';
}

/**
 * Single tour card the admin can publish from the admin panel.
 *  - `route` is the deep-link to push when the rider taps the card.
 *  - `icon` is a Feather glyph name (string).
 */
export interface AppGuideItem {
  id: string;
  route: string;
  icon: string;
  title: string;
  tagline: string;
  description: string;
}

interface Envelope<T> {
  success: true;
  data: T;
}

export const supportService = {
  /**
   * Fetch the rider-facing tour items the admin has published. Falls back to
   * an empty array on 404 / network error so the screen can render its local
   * defaults instead of crashing.
   */
  async getAppGuide(): Promise<AppGuideItem[]> {
    try {
      const { data } = await apiClient.get<Envelope<AppGuideItem[]>>('/api/v1/support/app-guide');
      const items = data?.data;
      return Array.isArray(items) ? items : [];
    } catch {
      return [];
    }
  },

  async listFaq(_category: 'orders' | 'payment' | 'account' | 'safety' | 'all' = 'all'): Promise<FaqEntry[]> {
    return [];
  },

  async createTicket(body: {
    category: 'order' | 'payment' | 'account' | 'safety' | 'other';
    subject: string;
    description: string;
    orderId?: string;
  }): Promise<SupportTicket> {
    return {
      id: `${Date.now()}`,
      category: body.category,
      subject: body.subject,
      description: body.description,
      orderId: body.orderId ?? null,
      status: 'received',
      createdAt: new Date().toISOString(),
    };
  },

  async listDocuments(): Promise<DigitalDocument[]> {
    return [];
  },

  async getPrivacyPolicy(): Promise<string> {
    return '';
  },

  async getTermsOfService(): Promise<string> {
    return '';
  },
};
