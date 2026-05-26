/**
 * KYC service — driver-service backend reality.
 *
 * The driver-service exposes (May 2026):
 *   POST /api/driver/kyc           { licenseNumber?, licenseUrl?, aadharUrl? }
 *   POST /api/driver/kyc/extended  { wide-payload set incl. category, address, bank, documents }
 *   GET  /api/driver/profile       → profile.kycStatus reflects current state
 *   POST /api/driver/uploads/sign  → real S3/R2 presigned PUT URL
 *
 * AsyncStorage backs the multi-step wizard data the backend doesn't track,
 * and acts as an offline-safe cache for resumed uploads.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import apiClient from "../client";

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

const DOCUMENT_TYPE_TO_PURPOSE: Record<string, UploadPurpose> = {
  aadhaarFront: "kyc_aadhaar",
  aadhaarBack: "kyc_aadhaar_back",
  panCard: "kyc_pan",
  drivingLicense: "kyc_license",
  selfie: "kyc_selfie",
  collegeIdImage: "kyc_college_id",
  disabilityProof: "kyc_disability_proof",
};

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

interface ApiEnvelope<T> {
  success: true;
  data: T;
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

function mapProfileToKycStatus(
  profile: {
    name?: string | null;
    gender?: string | null;
    dateOfBirth?: string | null;
    kycStatus?: string | null;
    isKycComplete?: boolean;
  },
  cachedCategory: {
    category: "freelancer" | "fulltime";
    subCategory: "student" | "professional" | "disabled";
  } | null,
  hasPersonalCache: boolean,
  hasDocumentsCache: boolean,
): KycStatus {
  const status = (profile.kycStatus as KycStatusValue) ?? "not_started";
  const hasPersonal =
    hasPersonalCache ||
    !!(profile.name && profile.gender && profile.dateOfBirth);
  const hasDocuments =
    hasDocumentsCache || (status !== "not_started" && status !== "in_progress");
  const hasCategory = !!cachedCategory;

  const all: KycStep[] = ["category", "personal", "documents"];
  if (cachedCategory?.subCategory === "student") all.push("student");
  if (cachedCategory?.subCategory === "disabled") all.push("disabled");

  const completedSteps: KycStep[] = [];
  if (hasCategory) completedSteps.push("category");
  if (hasPersonal) completedSteps.push("personal");
  if (hasDocuments) completedSteps.push("documents");

  const pendingSteps = all.filter((s) => !completedSteps.includes(s));

  return {
    status,
    completedSteps,
    pendingSteps,
    rejectionReason: null,
    category: cachedCategory?.category ?? null,
    subCategory: cachedCategory?.subCategory ?? null,
    progressPercent: Math.round(
      (completedSteps.length / Math.max(1, all.length)) * 100,
    ),
    submittedAt: null,
    reviewedAt: null,
  };
}

export const kycService = {
  async getStatus(): Promise<KycStatus> {
    let profile: {
      name?: string | null;
      gender?: string | null;
      dateOfBirth?: string | null;
      kycStatus?: string | null;
      isKycComplete?: boolean;
    } = {};
    try {
      const { data } = await apiClient.get<ApiEnvelope<typeof profile>>(
        KYC_ENDPOINTS.RIDER_PROFILE,
      );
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

  async setCategory(body: CategoryBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.CATEGORY, body);
    await AsyncStorage.setItem(STORAGE_KEYS.SUBCATEGORY, body.subCategory);
    return kycService.getStatus();
  },

  async setPersonal(body: PersonalBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.PERSONAL, body);
    return kycService.getStatus();
  },

  async setDocuments(body: DocumentsBody): Promise<KycStatus> {
    await writeJson(STORAGE_KEYS.DOCUMENTS, body);
    const payload: {
      licenseNumber?: string;
      licenseUrl?: string;
      aadharUrl?: string;
    } = {};
    if (body.drivingLicense) payload.licenseUrl = body.drivingLicense;
    if (body.aadhaarFront) payload.aadharUrl = body.aadhaarFront;
    if (Object.keys(payload).length > 0) {
      try {
        await apiClient.post(KYC_ENDPOINTS.RIDER_KYC, payload);
      } catch {
        /* allow offline cache */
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

  async getPresignedUpload(
    documentType: DocumentType,
    contentType: UploadContentType,
  ): Promise<PresignedUpload> {
    const purpose: UploadPurpose =
      DOCUMENT_TYPE_TO_PURPOSE[documentType] ?? "misc";
    const { data } = await apiClient.post<{
      success: true;
      uploadUrl: string;
      fileKey: string;
      publicUrl: string;
      contentType: UploadContentType;
      expiresIn: number;
    }>(KYC_ENDPOINTS.UPLOAD_SIGN, {
      purpose,
      contentType,
      filename: `${documentType}.${contentType.split("/")[1] || "jpg"}`,
    });
    if (!data?.uploadUrl) {
      throw new Error(
        "Upload-sign endpoint returned no URL — falling back to local base64 upload.",
      );
    }
    return {
      uploadUrl: data.uploadUrl,
      fileKey: data.fileKey,
      publicUrl: data.publicUrl,
      contentType: data.contentType,
      expiresIn: data.expiresIn,
      maxBytes: 5 * 1024 * 1024,
    } as PresignedUpload;
  },

  async finalize(): Promise<KycStatus> {
    const [category, subCategory, personal, documents, student, disabled] =
      await Promise.all([
        readJson<"freelancer" | "fulltime">(STORAGE_KEYS.CATEGORY),
        readJson<"student" | "professional" | "disabled">(
          STORAGE_KEYS.SUBCATEGORY,
        ),
        readJson<PersonalBody>(STORAGE_KEYS.PERSONAL),
        readJson<DocumentsBody>(STORAGE_KEYS.DOCUMENTS),
        readJson<StudentBody>(STORAGE_KEYS.STUDENT),
        readJson<DisabledBody>(STORAGE_KEYS.DISABLED),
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
          /* tolerate */
        }
      }
    }

    let extendedOk = false;
    try {
      const extendedBody = {
        fullName: personal?.fullName,
        email: personal?.email,
        dateOfBirth: personal?.dateOfBirth,
        gender: personal?.gender,
        category: category ?? undefined,
        subCategory: subCategory ?? undefined,
        address: personal?.address ?? undefined,
        documents: documents ?? undefined,
        student: subCategory === "student" ? (student ?? undefined) : undefined,
        disabled:
          subCategory === "disabled" ? (disabled ?? undefined) : undefined,
      };
      await apiClient.post(KYC_ENDPOINTS.RIDER_KYC_EXTENDED, extendedBody);
      extendedOk = true;
    } catch {
      /* fall back below */
    }

    if (!extendedOk && documents) {
      const payload: {
        licenseNumber?: string;
        licenseUrl?: string;
        aadharUrl?: string;
      } = {};
      if (documents.drivingLicense)
        payload.licenseUrl = documents.drivingLicense;
      if (documents.aadhaarFront) payload.aadharUrl = documents.aadhaarFront;
      if (Object.keys(payload).length > 0) {
        try {
          await apiClient.post(KYC_ENDPOINTS.RIDER_KYC, payload);
        } catch {
          /* tolerate */
        }
      }
    }

    return kycService.getStatus();
  },
};

function inferContentType(uri: string): UploadContentType {
  const lower = uri.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

export async function uploadKycDocument(
  documentType: DocumentType,
  localUri: string,
): Promise<string> {
  const contentType = inferContentType(localUri);

  try {
    const presigned = await kycService.getPresignedUpload(
      documentType,
      contentType,
    );
    const resp = await fetch(localUri);
    const blob = await resp.blob();
    const put = await fetch(presigned.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: blob,
    });
    if (!put.ok) throw new Error(`PUT failed: ${put.status}`);
    try {
      const cacheRaw = await AsyncStorage.getItem("@kyc_uploads");
      const cache: Record<string, string> = cacheRaw
        ? JSON.parse(cacheRaw)
        : {};
      cache[documentType] = presigned.publicUrl;
      await AsyncStorage.setItem("@kyc_uploads", JSON.stringify(cache));
    } catch {
      /* swallow */
    }
    return presigned.publicUrl;
  } catch (e) {
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.warn(
        "[kyc] presigned upload failed, falling back to base64:",
        (e as Error).message,
      );
    }
  }

  let dataUrl: string;
  try {
    const resp = await fetch(localUri);
    const blob = await resp.blob();
    dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () =>
        reject(reader.error ?? new Error("FileReader failed"));
      reader.onload = () =>
        resolve(typeof reader.result === "string" ? reader.result : "");
      reader.readAsDataURL(blob);
    });
    if (!dataUrl.startsWith("data:"))
      dataUrl = `data:${contentType};base64,${dataUrl}`;
  } catch (e) {
    throw new Error(`Could not read local file: ${(e as Error).message}`);
  }
  try {
    const cacheRaw = await AsyncStorage.getItem("@kyc_uploads");
    const cache: Record<string, string> = cacheRaw ? JSON.parse(cacheRaw) : {};
    cache[documentType] = dataUrl;
    await AsyncStorage.setItem("@kyc_uploads", JSON.stringify(cache));
  } catch {
    /* cache is best-effort */
  }
  return dataUrl;
}
