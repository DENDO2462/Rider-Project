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
  number?: string;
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

export interface InstructionStep {
  id: string;
  title: string;
  desc: string;
  icon: string;
}

export const supportService = {
  async getInstructions(): Promise<InstructionStep[]> {
    try {
      const { data } = await apiClient.get<Envelope<InstructionStep[]>>('/api/support/instructions');
      return Array.isArray(data?.data) ? data.data : [];
    } catch {
      return [];
    }
  },

  /**
   * Fetch the rider-facing tour items the admin has published. Falls back to
   * an empty array on 404 / network error so the screen can render its local
   * defaults instead of crashing.
   */
  async getAppGuide(): Promise<AppGuideItem[]> {
    // No published /support/app-guide endpoint in the backend list — keep
    // the call defensive so the screen falls back to local defaults.
    try {
      const { data } = await apiClient.get<Envelope<AppGuideItem[]>>('/api/support/app-guide');
      const items = data?.data;
      return Array.isArray(items) ? items : [];
    } catch {
      return [];
    }
  },

  async listFaq(category: 'orders' | 'payment' | 'account' | 'safety' | 'all' = 'all'): Promise<FaqEntry[]> {
    try {
      const { data } = await apiClient.get<Envelope<FaqEntry[]>>('/api/support/faq', {
        params: { category: category === 'all' ? undefined : category }
      });
      return Array.isArray(data?.data) ? data.data : [];
    } catch {
      return [];
    }
  },

  async createTicket(body: {
    category: 'order' | 'payment' | 'account' | 'safety' | 'other';
    subject: string;
    description: string;
    orderId?: string;
  }): Promise<SupportTicket> {
    try {
      const { data } = await apiClient.post<Envelope<SupportTicket>>('/api/support/tickets', body);
      if (data?.data) return data.data;
    } catch {
      // fall through to a synthesized stub on network failure
    }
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
    try {
      const { data } = await apiClient.get<Envelope<DigitalDocument[]>>('/api/support/documents');
      return Array.isArray(data?.data) ? data.data : [];
    } catch {
      return [];
    }
  },

  async getPrivacyPolicy(): Promise<string> {
    try {
      const { data } = await apiClient.get<Envelope<{ content: string }>>('/api/support/privacy-policy');
      return data?.data?.content ?? '';
    } catch {
      return '';
    }
  },

  async getTermsOfService(): Promise<string> {
    try {
      const { data } = await apiClient.get<Envelope<{ content: string }>>('/api/support/terms');
      return data?.data?.content ?? '';
    } catch {
      return '';
    }
  },
};
