/**
 * Auth service — DUMMY MODE.
 * All methods return local fixture data; no network calls are made.
 */

export const OTP_LENGTH = 6;

export const AUTH_ENDPOINTS = {
  SEND_OTP: '/api/driver/auth/send-otp',
  VERIFY_OTP: '/api/driver/auth/verify-otp',
  REFRESH: '/api/driver/auth/refresh',
  LOGOUT: '/api/driver/auth/logout',
  ME: '/api/driver/auth/me',
} as const;

export interface SendOtpResponse {
  success: true;
  message?: string;
  data: { expiresIn: number };
}

export interface VerifyOtpResponseData {
  token: string;
  refreshToken: string;
  expiresIn: number;
  refreshExpiresIn: number;
  user: {
    id: string;
    phone: string;
    name: string | null;
    profileImage: string | null;
    isKycComplete: boolean;
    consentAccepted: boolean;
  };
}

export interface VerifyOtpResponse {
  success: true;
  data: VerifyOtpResponseData;
}

export type LoginResponse = SendOtpResponse;
export type VerifyResponse = VerifyOtpResponse;
export type VerifyResponseData = VerifyOtpResponseData;

const DUMMY_USER = {
  id: 'dummy-user-01',
  phone: '9876543210',
  name: 'Arjun Kumar',
  profileImage: null,
  isKycComplete: true,
  consentAccepted: true,
};

const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const authService = {
  sendOtp: async (_phone: string): Promise<SendOtpResponse> => {
    await delay(600);
    return { success: true, data: { expiresIn: 60 } };
  },

  verifyOtp: async (_phone: string, _otp: string, _consentVersion?: string): Promise<VerifyOtpResponse> => {
    await delay(800);
    return {
      success: true,
      data: {
        token: 'local-dummy-access',
        refreshToken: 'local-dummy-refresh',
        expiresIn: 2_592_000,
        refreshExpiresIn: 5_184_000,
        user: DUMMY_USER,
      },
    };
  },

  login: async (phone: string): Promise<SendOtpResponse> => authService.sendOtp(phone),
  verify: async (phone: string, otp: string, consentVersion?: string): Promise<VerifyOtpResponse> =>
    authService.verifyOtp(phone, otp, consentVersion),

  refresh: async (_refreshToken: string): Promise<VerifyOtpResponse> => {
    return {
      success: true,
      data: {
        token: 'local-dummy-access',
        refreshToken: 'local-dummy-refresh',
        expiresIn: 2_592_000,
        refreshExpiresIn: 5_184_000,
        user: DUMMY_USER,
      },
    };
  },

  logout: async (): Promise<{ success: boolean }> => {
    return { success: true };
  },
};
