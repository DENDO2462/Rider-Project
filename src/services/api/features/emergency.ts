/**
 * Emergency service.
 *
 * Driver-service does NOT expose /api/v1/emergency/*. Contacts and medical
 * info are persisted client-side via AsyncStorage. Triggering SOS is logged
 * locally — when a real backend endpoint exists, replace `triggerSos` with
 * an apiClient.post() call.
 *
 * The exported surface matches the previous version so screens/hooks don't
 * need updates.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

declare const __DEV__: boolean;

export type Relationship = 'spouse' | 'parent' | 'sibling' | 'friend' | 'other';

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: Relationship;
  isPrimary: boolean;
  createdAt: string;
}

export interface MedicalInfo {
  bloodGroup: string | null;
  allergies: string[];
  medicalConditions: string[];
  medications: string | null;
  insurancePolicyNumber: string | null;
  updatedAt: string | null;
}

export interface SosResponse {
  sosEventId: string;
  acknowledgedAt: string;
  estimatedResponseSeconds: number;
}

const STORAGE_KEYS = {
  CONTACTS: '@emergency_contacts',
  MEDICAL: '@medical_info',
} as const;

const DEFAULT_MEDICAL: MedicalInfo = {
  bloodGroup: null,
  allergies: [],
  medicalConditions: [],
  medications: null,
  insurancePolicyNumber: null,
  updatedAt: null,
};

async function readContacts(): Promise<EmergencyContact[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.CONTACTS);
    return raw ? (JSON.parse(raw) as EmergencyContact[]) : [];
  } catch {
    return [];
  }
}

async function writeContacts(list: EmergencyContact[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.CONTACTS, JSON.stringify(list));
  } catch {
    /* swallow */
  }
}

export const emergencyService = {
  async listContacts(): Promise<EmergencyContact[]> {
    return readContacts();
  },

  async createContact(body: {
    name: string;
    phone: string;
    relationship: Relationship;
    isPrimary?: boolean;
  }): Promise<EmergencyContact> {
    const contacts = await readContacts();
    const newContact: EmergencyContact = {
      id: `${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: body.name,
      phone: body.phone,
      relationship: body.relationship,
      isPrimary: !!body.isPrimary,
      createdAt: new Date().toISOString(),
    };
    let updated = [...contacts, newContact];
    if (newContact.isPrimary) {
      updated = updated.map((c) =>
        c.id === newContact.id ? c : { ...c, isPrimary: false },
      );
    }
    await writeContacts(updated);
    return newContact;
  },

  async updateContact(
    id: string,
    body: Partial<{ name: string; phone: string; relationship: Relationship; isPrimary: boolean }>,
  ): Promise<EmergencyContact> {
    const contacts = await readContacts();
    let updated = contacts.map((c) => (c.id === id ? { ...c, ...body } : c));
    if (body.isPrimary === true) {
      updated = updated.map((c) => (c.id === id ? c : { ...c, isPrimary: false }));
    }
    await writeContacts(updated);
    const found = updated.find((c) => c.id === id);
    if (!found) throw new Error('Emergency contact not found');
    return found;
  },

  async deleteContact(id: string): Promise<{ count: number }> {
    const contacts = await readContacts();
    const next = contacts.filter((c) => c.id !== id);
    await writeContacts(next);
    return { count: contacts.length - next.length };
  },

  async getMedical(): Promise<MedicalInfo> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.MEDICAL);
      return raw ? (JSON.parse(raw) as MedicalInfo) : DEFAULT_MEDICAL;
    } catch {
      return DEFAULT_MEDICAL;
    }
  },

  async updateMedical(body: Partial<{
    bloodGroup: string | null;
    allergies: string[];
    medicalConditions: string[];
    medications: string | null;
    insurancePolicyNumber: string | null;
  }>): Promise<MedicalInfo> {
    const current = await this.getMedical();
    const next: MedicalInfo = {
      ...current,
      ...body,
      updatedAt: new Date().toISOString(),
    };
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.MEDICAL, JSON.stringify(next));
    } catch {
      /* swallow */
    }
    return next;
  },

  async triggerSos(args: {
    latitude: number;
    longitude: number;
    type: 'accident' | 'medical' | 'safety' | 'other';
    note?: string;
  }): Promise<SosResponse> {
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.warn('[SOS triggered]', args);
    }
    return {
      sosEventId: `${Date.now()}`,
      acknowledgedAt: new Date().toISOString(),
      estimatedResponseSeconds: 300,
    };
  },
};
