/**
 * KYC service — driver-service backend reality.
 *
 * The driver-service ONLY exposes:
 *   POST /api/v1/rider/kyc   { licenseNumber?, licenseUrl?, aadharUrl? }
 *   GET  /api/v1/rider/profile  → profile.kycStatus reflects current state
 *
 * It does NOT have separate /kyc/category, /kyc/personal, /kyc/documents,
 * /kyc/student, /kyc/disabled, /kyc/finalize, or /kyc/s3-presigned-url
 * endpoints, so we keep the same exported surface but back it with
 * AsyncStorage for the multi-step wizard data and only call the real backend
 * when uploading documents and finalizing.
 *
 * Locked decisions reflected in the DTOs:
 *   A3 — documents are {aadhaarFront, aadhaarBack, panCard, drivingLicense, selfie}
 *   A4 — category is two-axis: {category: 'freelancer'|'fulltime', subCategory: 'student'|'professional'|'disabled'}
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../client';

// ─── Storage keys ───────────────────────────────────────────────

const STORAGE_KEYS = {
  CATEGORY: '@kyc_category',
  SUBCATEGORY: '@kyc_subcategory',
  PERSONAL: '@personal_data',
  DOCUMENTS: '@document_verification_data',
  STUDENT: '@student_data',
  DISABLED: '@disabled_data',
} as const;

// ─── Endpoint constants (only the real one) ─────────────────────

export const KYC_ENDPOINTS = {
  RIDER_KYC: '/api/v1/rider/kyc',
  RIDER_PROFILE: '/api/v1/rider/profile',
} as const;

// ─── DTOs ───────────────────────────────────────────────────────

export type KycStatusValue =
  | 'not_started'
  | 'in_progress'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'disabled';

export type KycStep = 'category' | 'personal' | 'documents' | 'student' | 'disabled';

export interface KycStatus {
  status: KycStatusValue;
  completedSteps: KycStep[];
  pendingSteps: KycStep[];
  rejectionReason: string | null;
  category: 'freelancer' | 'fulltime' | null;
  subCategory: 'student' | 'professional' | 'disabled' | null;
  progressPercent: number;
  submittedAt: string | null;
  reviewedAt: string | null;
}

export interface CategoryBody {
  category: 'freelancer' | 'fulltime';
  subCategory: 'student' | 'professional' | 'disabled';
}

export interface PersonalBody {
  fullName: string;
  email?: string;
  dateOfBirth: string; // YYYY-MM-DD
  gender: 'male' | 'female' | 'other';
  address: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    district?: string;
    latitude?: number;
    longitude?: number;
  };
}

export interface DocumentsBody {
  aadhaarFront?: string;
  aadhaarBack?: string;
  panCard?: string;
  drivingLicense?: string;
  selfie?: string;
}

export interface StudentBody {
  collegeName: string;
  enrollmentNumber: string;
  collegeIdImage: string;
}

export interface DisabledBody {
  disabilityCertNumber: string;
  disabilityDetails: string;
  disabilityProof: string;
}

export type DocumentType =
  | 'aadhaarFront'
  | 'aadhaarBack'
  | 'panCard'
  | 'drivingLicense'
  | 'selfie'
  | 'collegeIdImage'
  | 'disabilityProof';

export type UploadContentType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface PresignedUpload {
  uploadUrl: string;
  fileKey: string;
  publicUrl: string;
  contentType: UploadContentType;
  expiresIn: number;
  maxBytes: number;
}

interface ApiEnvelope<T> {
  success: true;
  data: T;
}

// ─── Helpers ────────────────────────────────────────────────────

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* swallow — storage is best-effort */
  }
}

function mapProfileToKycStatus(
  profile: {
    name?: string | null;
    gender?: string | null;
    dateOfBirth?: string | null;
    kycStatus?: string | null;
    isKycComplete?: boolean;
  },
  cachedCategory: { category: 'freelancer' | 'fulltime'; subCategory: 'student' | 'professional' | 'disabled' } | null,
  hasPersonalCache: boolean,
  hasDocumentsCache: boolean,
): KycStatus {
  const status = (profile.kycStatus as KycStatusValue) ?? 'not_started';

  const hasPersonal =
    hasPersonalCache || !!(profile.name && profile.gender && profile.dateOfBirth);
  const hasDocuments =
    hasDocumentsCache || (status !== 'not_started' && status !== 'in_progress');
  const hasCategory = !!cachedCategory;

  const all: KycStep[] = ['category', 'personal', 'documents'];
  if (cachedCategory?.subCategory === 'student') all.push('student');
  if (cachedCategory?.subCategory === 'disabled') all.push('disabled');

  const completedSteps: KycStep[] = [];
  if (hasCategory) completedSteps.push('category');
  if (hasPersonal) completedSteps.push('personal');
  if (hasDocuments) completedSteps.push('documents');

  const pendingSteps = all.filter((s) => !completedSteps.includes(s));

  return {
    status,
    completedSteps,
    pendingSteps,
    rejectionReason: null,
    category: cachedCategory?.category ?? null,
    subCategory: cachedCategory?.subCategory ?? null,
    progressPercent: Math.round((completedSteps.length / Math.max(1, all.length)) * 100),
    submittedAt: null,
    reviewedAt: null,
  };
}

// ─── Service ────────────────────────────────────────────────────

export const kycService = {
  /**
   * Derives the multi-step KYC state from the rider profile (server) plus the
   * AsyncStorage cache that holds the wizard data the backend doesn't track.
   */
  async getStatus(): Promise<KycStatus> {
    let profile: {
      name?: string | null;
      gender?: string | null;
      dateOfBirth?: string | null;
      kycStatus?: string | null;
      isKycComplete?: boolean;
    } = {};
    try {
      const { data } = await apiClient.get<ApiEnvelope<typeof profile>>(KYC_ENDPOINTS.RIDER_PROFILE);
      profile = data.data ?? {};
    } catch {
      profile = {};
    }
    const [category, personal, docs] = await Promise.all([
      readJson<CategoryBody>(STORAGE_KEYS.CATEGORY),
      readJson<PersonalBody>(STORAGE_KEYS.PERSONAL),
      readJson<DocumentsBody>(STORAGE_KEYS.DOCUMENTS),
    ]);
    return mapProfileToKycStatus(
      profile,
      category,
      !!personal,
      !!docs && Object.keys(docs).length > 0,
    );
  },

  /** Stored locally — backend has no /kyc/category endpoint. */
  async setCategory(body: CategoryBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.CATEGORY, body);
    await AsyncStorage.setItem(STORAGE_KEYS.SUBCATEGORY, body.subCategory);
    return kycService.getStatus();
  },

  /** Stored locally — backend has no /kyc/personal endpoint. */
  async setPersonal(body: PersonalBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.PERSONAL, body);
    return kycService.getStatus();
  },

  /**
   * Stored locally AND submitted to the real backend — POST /rider/kyc with
   * licenseUrl + aadharUrl. The driver-service requires at least one of these
   * fields, so we send whatever we have.
   */
  async setDocuments(body: DocumentsBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.DOCUMENTS, body);
    const payload: { licenseNumber?: string; licenseUrl?: string; aadharUrl?: string } = {};
    if (body.drivingLicense) payload.licenseUrl = body.drivingLicense;
    if (body.aadhaarFront) payload.aadharUrl = body.aadhaarFront;
    if (Object.keys(payload).length > 0) {
      try {
        await apiClient.post(KYC_ENDPOINTS.RIDER_KYC, payload);
      } catch {
        /* allow offline cache — finalize() will retry */
      }
    }
    return kycService.getStatus();
  },

  async setStudent(body: StudentBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.STUDENT, body);
    return kycService.getStatus();
  },

  async setDisabled(body: DisabledBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.DISABLED, body);
    return kycService.getStatus();
  },

  /**
   * Driver-service has no S3 presign endpoint. We keep the method on the
   * service so callers don't break, but `uploadKycDocument()` now stores the
   * file as a base64 data URL via AsyncStorage and returns it directly.
   */
  async getPresignedUpload(_documentType: DocumentType, _contentType: UploadContentType): Promise<PresignedUpload> {
    throw new Error('Driver-service does not expose a presigned upload — use uploadKycDocument() helper.');
  },

  /**
   * Pushes locally-stored personal info + documents to the real backend. The
   * profile fields are sent via PATCH /rider/profile, the document URLs via
   * POST /rider/kyc.
   */
  async finalize(): Promise<KycStatus> {
    const [personal, documents] = await Promise.all([
      readJson<PersonalBody>(STORAGE_KEYS.PERSONAL),
      readJson<DocumentsBody>(STORAGE_KEYS.DOCUMENTS),
    ]);

    if (personal) {
      const profileBody: Record<string, string> = {};
      if (personal.fullName) profileBody.name = personal.fullName;
      if (personal.email) profileBody.email = personal.email;
      if (personal.gender) profileBody.gender = personal.gender;
      if (personal.dateOfBirth) profileBody.dateOfBirth = personal.dateOfBirth;
      if (Object.keys(profileBody).length > 0) {
        try {
          await apiClient.patch(KYC_ENDPOINTS.RIDER_PROFILE, profileBody);
        } catch {
          /* tolerate transient failure — caller can retry */
        }
      }
    }

    if (documents) {
      const payload: { licenseNumber?: string; licenseUrl?: string; aadharUrl?: string } = {};
      if (documents.drivingLicense) payload.licenseUrl = documents.drivingLicense;
      if (documents.aadhaarFront) payload.aadharUrl = documents.aadhaarFront;
      if (Object.keys(payload).length > 0) {
        try {
          await apiClient.post(KYC_ENDPOINTS.RIDER_KYC, payload);
        } catch {
          /* tolerate transient failure */
        }
      }
    }

    return kycService.getStatus();
  },
};

// ─── Upload helper ──────────────────────────────────────────────

function inferContentType(uri: string): UploadContentType {
  const lower = uri.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

/**
 * Local-first KYC document upload.
 *
 * Driver-service does not provide presigned S3 URLs to the rider app. We
 * therefore read the file as base64 and store the resulting data URL in
 * AsyncStorage under @kyc_uploads.<documentType>. The function returns that
 * data URL so callers can keep treating the result as the "publicUrl".
 *
 * When the customer-app or admin uploads pipeline becomes available, swap
 * this helper for a real fetch() PUT — the calling code does not need to
 * change.
 */
export async function uploadKycDocument(
  documentType: DocumentType,
  localUri: string,
): Promise<string> {
  const contentType = inferContentType(localUri);
  let dataUrl: string;
  try {
    const resp = await fetch(localUri);
    const blob = await resp.blob();
    dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'));
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.readAsDataURL(blob);
    });
    if (!dataUrl.startsWith('data:')) {
      dataUrl = `data:${contentType};base64,${dataUrl}`;
    }
  } catch (e) {
    throw new Error(`Could not read local file: ${(e as Error).message}`);
  }
  try {
    const cacheRaw = await AsyncStorage.getItem('@kyc_uploads');
    const cache: Record<string, string> = cacheRaw ? JSON.parse(cacheRaw) : {};
    cache[documentType] = dataUrl;
    await AsyncStorage.setItem('@kyc_uploads', JSON.stringify(cache));
  } catch {
    /* cache is best-effort */
  }
  return dataUrl;
}
