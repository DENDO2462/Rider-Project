/**
 * Rider service — DUMMY MODE.
 * All methods return local fixture data; no network calls are made.
 */

export const RIDER_ENDPOINTS = {
  PROFILE: '/api/driver/profile',
  STATUS: '/api/driver/status',
  VEHICLE: '/api/driver/vehicle',
  LOCATION: '/api/driver/location',
  KYC: '/api/driver/kyc',
  EMERGENCY_SEND_OTP: '/api/driver/auth/send-otp',
  EMERGENCY_VERIFY_OTP: '/api/driver/auth/verify-otp',
  GUIDE: '/api/driver/guide',
} as const;

export const EMERGENCY_OTP_LENGTH = 6;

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
  dateOfBirth?: string;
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

const DUMMY_PROFILE: RiderProfile = {
  id: 'dummy-user-01',
  phone: '9876543210',
  name: 'Arjun Kumar',
  email: 'arjun.kumar@dendo.in',
  profileImage: null,
  gender: 'male',
  dateOfBirth: '1996-07-15',
  isOnline: false,
  rating: 4.7,
  totalDeliveries: 328,
  vehicleType: 'petrol',
  bikeType: 'bike',
  kycStatus: 'verified',
  joiningDate: '2023-08-10',
  bloodGroup: 'O+',
  alternativePhone: '',
  address: 'Koramangala, Bengaluru',
  city: 'Bengaluru',
  pincode: '560034',
};

const DUMMY_VEHICLE: VehicleInfo = {
  vehicleType: 'petrol',
  bikeType: 'bike',
  make: 'Honda',
  model: 'Activa 6G',
  year: 2022,
  registrationNumber: 'KA01AB1234',
  rcImage: null,
  bikePhoto: null,
  insuranceNumber: 'HDFC-23456789',
  insurancePolicy: 'HDFC-2024-MOTOR',
  insuranceExpiry: '2025-12-31',
};

const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

let _currentProfile = { ...DUMMY_PROFILE };
let _currentVehicle = { ...DUMMY_VEHICLE };
let _isOnline = false;

export const riderService = {
  async getProfile(): Promise<RiderProfile> {
    await delay(300);
    return { ..._currentProfile, isOnline: _isOnline };
  },

  async updateProfile(body: UpdateProfileBody): Promise<RiderProfile> {
    await delay(400);
    _currentProfile = { ..._currentProfile, ...body };
    return { ..._currentProfile, isOnline: _isOnline };
  },

  async getStatus(): Promise<RiderStatus> {
    return {
      isOnline: _isOnline,
      since: _isOnline ? new Date().toISOString() : null,
      lastSeen: new Date().toISOString(),
    };
  },

  async setStatus(isOnline: boolean): Promise<RiderStatus> {
    await delay(300);
    _isOnline = isOnline;
    return {
      isOnline,
      since: isOnline ? new Date().toISOString() : null,
      lastSeen: new Date().toISOString(),
    };
  },

  async getVehicle(): Promise<VehicleInfo> {
    await delay(300);
    return { ..._currentVehicle };
  },

  async updateVehicle(body: UpdateVehicleBody): Promise<VehicleInfo> {
    await delay(400);
    _currentVehicle = { ..._currentVehicle, ...body };
    return { ..._currentVehicle };
  },

  async getGuideContent(): Promise<GuideItem[]> {
    return [];
  },

  async sendEmergencyOtp(_phone: string): Promise<{ expiresIn: number }> {
    await delay(500);
    return { expiresIn: 60 };
  },

  async verifyEmergencyOtp(_phone: string, _otp: string): Promise<{ verified: true }> {
    await delay(600);
    return { verified: true };
  },
};
