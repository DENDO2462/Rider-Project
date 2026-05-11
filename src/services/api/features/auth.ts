/**
 * Auth service — wraps the /api/driver/auth/* endpoints.
 *
 *   - OTP is 6 digits.
 *   - send-otp dispatches a fresh code to the rider's primary mobile.
 *   - verify-otp checks the code and returns an access + refresh token pair
 *     plus the user envelope.
 *   - verify response shape: { token (access), refreshToken, ... }
 */
import apiClient from '../client';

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

// Back-compat aliases for callers that still import the old names.
export type LoginResponse = SendOtpResponse;
export type VerifyResponse = VerifyOtpResponse;
export type VerifyResponseData = VerifyOtpResponseData;

export const authService = {
  /**
   * Send a 6-digit OTP to the supplied primary mobile number.
   * Hits POST /api/driver/auth/send-otp.
   */
  sendOtp: async (phone: string): Promise<SendOtpResponse> => {
    const { data } = await apiClient.post<SendOtpResponse>(AUTH_ENDPOINTS.SEND_OTP, { phone });
    return data;
  },

  /**
   * Verify a 6-digit OTP for the supplied primary mobile number.
   * Hits POST /api/driver/auth/verify-otp.
   * Returns an access + refresh token pair plus the user envelope.
   */
  verifyOtp: async (
    phone: string,
    otp: string,
    consentVersion?: string,
  ): Promise<VerifyOtpResponse> => {
    const payload: Record<string, string> = { phone, otp };
    if (consentVersion) payload.consentVersion = consentVersion;
    const { data } = await apiClient.post<VerifyOtpResponse>(AUTH_ENDPOINTS.VERIFY_OTP, payload);
    return data;
  },

  // Back-compat aliases — older callers still reference these names.
  login: async (phone: string): Promise<SendOtpResponse> => authService.sendOtp(phone),
  verify: async (
    phone: string,
    otp: string,
    consentVersion?: string,
  ): Promise<VerifyOtpResponse> => authService.verifyOtp(phone, otp, consentVersion),

  refresh: async (refreshToken: string): Promise<VerifyOtpResponse> => {
    const { data } = await apiClient.post<VerifyOtpResponse>(AUTH_ENDPOINTS.REFRESH, { refreshToken });
    return data;
  },

  logout: async (): Promise<{ success: boolean }> => {
    try {
      const { data } = await apiClient.post<{ success: boolean }>(AUTH_ENDPOINTS.LOGOUT);
      return data;
    } catch {
      // Logout is best-effort — even if the server is unreachable, the local
      // SecureStore is still cleared by the caller.
      return { success: true };
    }
  },
};
