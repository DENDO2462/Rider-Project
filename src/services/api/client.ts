/**
 * Axios client.
 *
 * Locked decisions (BACKEND_ALIGNMENT_REVIEW §0):
 *   • baseURL comes from ENV (per-env via app.json extra) — no LAN IPs in code.
 *   • On 401, attempt one /auth/refresh transparently before giving up. Only
 *     after a refresh failure do we logout.
 *   • Concurrent 401s share a single in-flight refresh so we never thunder the
 *     server with N parallel refresh calls when N requests hit 401 at once.
 *
 * The previous mock-interceptor block has been removed so no stale fixture
 * data ("John Doe", "7000000001", etc.) can ever leak into a real-backend
 * build — every call now hits the driver-service.
 */
import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

import { ENV } from "@/core/config/env";
import { useAuthStore } from "@/features/auth/state/authStore";

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

const apiClient: AxiosInstance = axios.create({
  baseURL: ENV.API_URL,
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});

// ─── Request: attach access token ────────────────────────────────
apiClient.interceptors.request.use((config) => {
  const { token } = useAuthStore.getState();

  // Local-only sessions (OTP bypass + Skip Verification) carry a fake
  // "local-<ts>" token that the real backend will always reject with 401.
  // We abort these requests right here so they never reach the wire — and,
  // crucially, never reach the response interceptor that calls logout().
  // Each caller's existing try/catch handles the rejection cleanly.
  if (typeof token === 'string' && token.startsWith('local-')) {
    return Promise.reject({
      message: 'Skipped: local-only session, no backend call made.',
      code: 'LOCAL_SESSION',
      status: 0,
      __localSession: true,
    }) as unknown as InternalAxiosRequestConfig;
  }

  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ─── Response: refresh-on-401 with single-flight ────────────────
let inflightRefresh: Promise<string | null> | null = null;

async function performRefresh(): Promise<string | null> {
  const { refreshToken, setTokens, logout } = useAuthStore.getState();
  if (!refreshToken) {
    await logout();
    return null;
  }
  try {
    // Use a bare axios call — bypass interceptors so we don't loop.
    const { data } = await axios.post(
      `${ENV.API_URL}/api/driver/auth/refresh`,
      { refreshToken },
      { timeout: 10_000, headers: { "Content-Type": "application/json" } },
    );
    if (!data?.success || !data?.data?.token) {
      await logout();
      return null;
    }
    await setTokens({
      token: data.data.token,
      refreshToken: data.data.refreshToken,
      expiresIn: data.data.expiresIn,
      refreshExpiresIn: data.data.refreshExpiresIn,
    });
    return data.data.token as string;
  } catch {
    await logout();
    return null;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError | { __localSession?: boolean }) => {
    // Pass-through for the synthetic rejections we throw from the request
    // interceptor when running in a local-only session — no refresh, no
    // logout, no error normalisation.
    if ((error as { __localSession?: boolean })?.__localSession) {
      return Promise.reject(error);
    }
    const original = (error as AxiosError).config as RetriableConfig | undefined;
    const status = (error as AxiosError).response?.status;

    // Only retry once, only on 401, only if we have a refresh token.
    const canRetry =
      status === 401 &&
      original &&
      !original._retried &&
      !original.url?.includes("/auth/refresh") &&
      !original.url?.includes("/auth/login") &&
      !original.url?.includes("/auth/verify");

    if (canRetry) {
      original._retried = true;
      inflightRefresh ??= performRefresh().finally(() => {
        inflightRefresh = null;
      });
      const newToken = await inflightRefresh;
      if (newToken) {
        original.headers = original.headers ?? {};
        original.headers.Authorization = `Bearer ${newToken}`;
        return apiClient.request(original);
      }
    }

    // Normalize error envelope so callers see a stable shape.
    const body = (error as AxiosError).response?.data as
      | { error?: { code?: string; message?: string }; message?: string }
      | undefined;
    const normalized = {
      message:
        body?.error?.message ??
        body?.message ??
        (error as AxiosError).message ??
        "Network error",
      code: body?.error?.code ?? (error as AxiosError).code ?? "NETWORK_ERROR",
      status,
      // Include raw server response so catch blocks can inspect it
      responseData: (error as AxiosError).response?.data,
      responseHeaders: (error as AxiosError).response?.headers,
    };
    // Log raw server response to help debug unexpected error shapes
    if (__DEV__) {
      console.warn(
        `[apiClient] ${status} on ${(error as AxiosError).config?.url}`,
        '\nraw body:', JSON.stringify((error as AxiosError).response?.data),
      );
    }
    return Promise.reject(normalized);
  },
);

export default apiClient;
