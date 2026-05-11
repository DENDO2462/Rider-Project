/**
 * Rider service — wraps the /api/driver/* (driver-service) endpoints.
 *
 * Locked decisions reflected in the DTOs:
 *   A5 — vehicle has BOTH `vehicleType` (petrol|ev|null) AND `bikeType`
 *        (bike|bicycle|scooter|ev). Bicycles must have vehicleType=null.
 *   A6 — money is decimal rupees (no fields here, but rating is a number).
 */
import apiClient from '../client';

export const RIDER_ENDPOINTS = {
  PROFILE: '/api/driver/profile',
  STATUS: '/api/driver/status',
  VEHICLE: '/api/driver/vehicle',
  LOCATION: '/api/driver/location',
  KYC: '/api/driver/kyc',
  // The driver-service exposes a single OTP send / verify endpoint pair
  // under /api/driver/auth/. The KYC PersonalScreen reuses these to
  // verify the rider's emergency / secondary mobile number.
  EMERGENCY_SEND_OTP: '/api/driver/auth/send-otp',
  EMERGENCY_VERIFY_OTP: '/api/driver/auth/verify-otp',
  // NOTE: /api/driver/guide is not in the published endpoint list — kept as
  // a placeholder for guide-content fetching until the backend exposes it.
  GUIDE: '/api/driver/guide',
} as const;

export const EMERGENCY_OTP_LENGTH = 6;

// ─── DTOs ────────────────────────────────────────────────────────

export type Gender = 'male' | 'female' | 'other';
export type VehicleType = 'petrol' | 'ev';
export type BikeType = 'bike' | 'bicycle' | 'scooter' | 'ev';
export type KycStatus =
  | 'not_started'
  | 'in_progress'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'disabled';

export interface RiderProfile {
  id: string;
  phone: string;
  name: string | null;
  email: string | null;
  profileImage: string | null;
  gender: Gender | null;
  dateOfBirth: string | null;
  isOnline: boolean;
  rating: number;
  totalDeliveries: number;
  vehicleType: VehicleType | null;
  bikeType: BikeType | null;
  kycStatus: KycStatus;
  joiningDate: string;
  bloodGroup?: string;
  alternativePhone?: string;
  address?: string;
  city?: string;
  pincode?: string;
}

export interface RiderStatus {
  isOnline: boolean;
  since: string | null;
  lastSeen: string | null;
}

export interface VehicleInfo {
  vehicleType: VehicleType | null;
  bikeType: BikeType | null;
  make: string | null;
  model: string | null;
  year: number | null;
  registrationNumber: string | null;
  rcImage: string | null;
  bikePhoto: string | null;
  insuranceNumber: string | null;
  insurancePolicy: string | null;
  insuranceExpiry: string | null;
}

export interface GuideItem {
  id: string;
  route: string;
  icon: string;
  title: string;
  tagline: string;
  description: string;
}

export interface UpdateProfileBody {
  name?: string;
  email?: string;
  profileImage?: string;
  gender?: Gender;
  dateOfBirth?: string; // YYYY-MM-DD
}

export interface UpdateVehicleBody {
  vehicleType?: VehicleType | null;
  bikeType?: BikeType;
  make?: string;
  model?: string;
  year?: number;
  registrationNumber?: string;
  rcImage?: string;
  bikePhoto?: string;
  insuranceNumber?: string;
  insurancePolicy?: string;
  insuranceExpiry?: string;
}

interface ApiEnvelope<T> {
  success: true;
  data: T;
}

// ─── Service ────────────────────────────────────────────────────

export const riderService = {
  async getProfile(): Promise<RiderProfile> {
    const { data } = await apiClient.get<ApiEnvelope<RiderProfile>>(RIDER_ENDPOINTS.PROFILE);
    return data.data;
  },

  async updateProfile(body: UpdateProfileBody): Promise<RiderProfile> {
    const { data } = await apiClient.patch<ApiEnvelope<RiderProfile>>(
      RIDER_ENDPOINTS.PROFILE,
      body,
    );
    return data.data;
  },

  async getStatus(): Promise<RiderStatus> {
    const { data } = await apiClient.get<ApiEnvelope<RiderStatus>>(RIDER_ENDPOINTS.STATUS);
    return data.data;
  },

  async setStatus(isOnline: boolean): Promise<RiderStatus> {
    const { data } = await apiClient.patch<ApiEnvelope<RiderStatus>>(
      RIDER_ENDPOINTS.STATUS,
      { isOnline },
    );
    return data.data;
  },

  async getVehicle(): Promise<VehicleInfo> {
    const { data } = await apiClient.get<ApiEnvelope<VehicleInfo>>(RIDER_ENDPOINTS.VEHICLE);
    return data.data;
  },

  async updateVehicle(body: UpdateVehicleBody): Promise<VehicleInfo> {
    const { data } = await apiClient.patch<ApiEnvelope<VehicleInfo>>(
      RIDER_ENDPOINTS.VEHICLE,
      body,
    );
    return data.data;
  },

  async getGuideContent(): Promise<GuideItem[]> {
    const { data } = await apiClient.get<ApiEnvelope<GuideItem[]>>(RIDER_ENDPOINTS.GUIDE);
    return data.data;
  },

  /**
   * Send a 6-digit OTP to the rider's emergency / secondary mobile number.
   * Hits POST /api/driver/auth/send-otp.
   */
  async sendEmergencyOtp(phone: string): Promise<{ expiresIn: number }> {
    const { data } = await apiClient.post<ApiEnvelope<{ expiresIn: number }>>(
      RIDER_ENDPOINTS.EMERGENCY_SEND_OTP,
      { phone },
    );
    return data.data;
  },

  /**
   * Verify the 6-digit OTP for the rider's emergency / secondary mobile number.
   * Hits POST /api/driver/auth/verify-otp.
   */
  async verifyEmergencyOtp(phone: string, otp: string): Promise<{ verified: true }> {
    const { data } = await apiClient.post<ApiEnvelope<{ verified: true }>>(
      RIDER_ENDPOINTS.EMERGENCY_VERIFY_OTP,
      { phone, otp },
    );
    return data.data;
  },
};
