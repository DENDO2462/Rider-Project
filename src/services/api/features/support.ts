/**
 * Support / Content service — DUMMY MODE.
 * All methods return local fixture data; no network calls are made.
 */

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

export interface AppGuideItem {
  id: string;
  route: string;
  icon: string;
  title: string;
  tagline: string;
  description: string;
}

export interface InstructionStep {
  id: string;
  title: string;
  desc: string;
  icon: string;
}

const DUMMY_FAQ: FaqEntry[] = [
  { id: 'faq-01', category: 'orders', question: 'How do I accept an order?', answer: 'When a new delivery request arrives, tap Accept within 45 seconds. You will be routed to the pickup location automatically.', order: 1 },
  { id: 'faq-02', category: 'orders', question: 'What if I cannot find the delivery address?', answer: 'Try calling the customer using the in-app call button. If unreachable, mark the order as Failed and select "Address not found" as the reason.', order: 2 },
  { id: 'faq-03', category: 'payment', question: 'When do I receive my earnings?', answer: 'Earnings are credited to your wallet daily. You can withdraw to your bank account anytime the amount is ₹100 or more.', order: 1 },
  { id: 'faq-04', category: 'payment', question: 'How do I add a bank account?', answer: 'Go to Profile → Bank Accounts → Add Account. Enter your account details and IFSC code. Verification takes up to 24 hours.', order: 2 },
  { id: 'faq-05', category: 'account', question: 'How do I update my profile photo?', answer: 'Tap your profile photo on the Profile screen and choose Camera or Gallery.', order: 1 },
  { id: 'faq-06', category: 'safety', question: 'What should I do in an emergency?', answer: 'Use the SOS button in the app. Your location and emergency contacts will be notified automatically.', order: 1 },
];

const DUMMY_DOCUMENTS: DigitalDocument[] = [
  { type: 'partner_id', title: 'Dendo Partner ID', number: 'DND-2023-08-001', downloadUrl: null, issuedAt: '2023-08-10', expiresAt: null, status: 'available' },
  { type: 'driving_license', title: 'Driving License', number: 'KA0120230012345', downloadUrl: null, issuedAt: '2020-03-15', expiresAt: '2030-03-14', status: 'available' },
  { type: 'aadhaar', title: 'Aadhaar Card', number: '****-****-3456', downloadUrl: null, issuedAt: null, expiresAt: null, status: 'available' },
];

export const supportService = {
  async getInstructions(): Promise<InstructionStep[]> {
    return [];
  },

  async getAppGuide(): Promise<AppGuideItem[]> {
    return [];
  },

  async listFaq(_category: 'orders' | 'payment' | 'account' | 'safety' | 'all' = 'all'): Promise<FaqEntry[]> {
    if (!_category || _category === 'all') return DUMMY_FAQ;
    return DUMMY_FAQ.filter((f) => f.category === _category);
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
    return DUMMY_DOCUMENTS;
  },

  async getPrivacyPolicy(): Promise<string> {
    return '';
  },

  async getTermsOfService(): Promise<string> {
    return '';
  },
};
