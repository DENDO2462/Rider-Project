/**
 * KYC service — DUMMY MODE.
 * getStatus() always returns 'verified' so the app navigates directly to home.
 * Wizard steps (setCategory, setPersonal, setDocuments, etc.) still persist
 * to AsyncStorage so the KYC screens remain interactive.
 * Document upload returns the local URI immediately (no S3 upload).
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEYS = {
  CATEGORY: "@kyc_category",
  SUBCATEGORY: "@kyc_subcategory",
  PERSONAL: "@personal_data",
  DOCUMENTS: "@document_verification_data",
  STUDENT: "@student_data",
  DISABLED: "@disabled_data",
} as const;

export const KYC_ENDPOINTS = {
  RIDER_KYC: "/api/driver/kyc",
  RIDER_KYC_EXTENDED: "/api/driver/kyc/extended",
  RIDER_PROFILE: "/api/driver/profile",
  UPLOAD_SIGN: "/api/driver/uploads/sign",
} as const;

export type UploadPurpose =
  | "kyc_aadhaar"
  | "kyc_aadhaar_back"
  | "kyc_pan"
  | "kyc_license"
  | "kyc_selfie"
  | "kyc_college_id"
  | "kyc_disability_proof"
  | "proof_of_delivery"
  | "avatar"
  | "vehicle_doc"
  | "misc";

export type KycStatusValue =
  | "not_started"
  | "in_progress"
  | "under_review"
  | "verified"
  | "rejected"
  | "disabled";

export type KycStep =
  | "category"
  | "personal"
  | "documents"
  | "student"
  | "disabled";

export interface KycStatus {
  status: KycStatusValue;
  completedSteps: KycStep[];
  pendingSteps: KycStep[];
  rejectionReason: string | null;
  category: "freelancer" | "fulltime" | null;
  subCategory: "student" | "professional" | "disabled" | null;
  progressPercent: number;
  submittedAt: string | null;
  reviewedAt: string | null;
}

export interface CategoryBody {
  category: "freelancer" | "fulltime";
  subCategory: "student" | "professional" | "disabled";
}

export interface PersonalBody {
  fullName: string;
  email?: string;
  dateOfBirth: string;
  gender: "male" | "female" | "other";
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
  | "aadhaarFront"
  | "aadhaarBack"
  | "panCard"
  | "drivingLicense"
  | "selfie"
  | "collegeIdImage"
  | "disabilityProof";

export type UploadContentType = "image/jpeg" | "image/png" | "image/webp";

export interface PresignedUpload {
  uploadUrl: string;
  fileKey: string;
  publicUrl: string;
  contentType: UploadContentType;
  expiresIn: number;
  maxBytes: number;
}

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
    /* swallow */
  }
}

const VERIFIED_STATUS: KycStatus = {
  status: "verified",
  completedSteps: ["category", "personal", "documents"],
  pendingSteps: [],
  rejectionReason: null,
  category: "fulltime",
  subCategory: "professional",
  progressPercent: 100,
  submittedAt: "2023-08-05T10:00:00.000Z",
  reviewedAt: "2023-08-08T14:30:00.000Z",
};

export const kycService = {
  async getStatus(): Promise<KycStatus> {
    return { ...VERIFIED_STATUS };
  },

  async setCategory(body: CategoryBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.CATEGORY, body);
    await AsyncStorage.setItem(STORAGE_KEYS.SUBCATEGORY, body.subCategory);
    return { ...VERIFIED_STATUS };
  },

  async setPersonal(body: PersonalBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.PERSONAL, body);
    return { ...VERIFIED_STATUS };
  },

  async setDocuments(body: DocumentsBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.DOCUMENTS, body);
    return { ...VERIFIED_STATUS };
  },

  async setStudent(body: StudentBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.STUDENT, body);
    return { ...VERIFIED_STATUS };
  },

  async setDisabled(body: DisabledBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.DISABLED, body);
    return { ...VERIFIED_STATUS };
  },

  async getPresignedUpload(
    documentType: DocumentType,
    contentType: UploadContentType,
  ): Promise<PresignedUpload> {
    return {
      uploadUrl: `dummy://upload/${documentType}`,
      fileKey: `dummy/${documentType}.jpg`,
      publicUrl: `dummy://public/${documentType}`,
      contentType,
      expiresIn: 900,
      maxBytes: 5 * 1024 * 1024,
    };
  },

  async finalize(): Promise<KycStatus> {
    return { ...VERIFIED_STATUS };
  },
};

export async function uploadKycDocument(
  documentType: DocumentType,
  localUri: string,
): Promise<string> {
  // In dummy mode, skip the upload and return the local URI directly.
  try {
    const cacheRaw = await AsyncStorage.getItem("@kyc_uploads");
    const cache: Record<string, string> = cacheRaw ? JSON.parse(cacheRaw) : {};
    cache[documentType] = localUri;
    await AsyncStorage.setItem("@kyc_uploads", JSON.stringify(cache));
  } catch {
    /* swallow */
  }
  return localUri;
}
