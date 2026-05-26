/**
 * Orders service — wraps the driver-service /api/driver/orders/* endpoints.
 *
 * Locked decisions reflected in the DTOs:
 *   A6 — money fields are decimal rupees (no paise integers).
 */
import apiClient from '../client';

export const ORDER_ENDPOINTS = {
  ACTIVE: '/api/driver/orders/active',
  AVAILABLE: '/api/driver/orders/available',
  HISTORY: '/api/driver/orders/history',
  ACCEPT: (id: string) => `/api/driver/orders/${id}/accept`,
  REJECT: (id: string) => `/api/driver/orders/${id}/reject`,
  STATUS: (id: string) => `/api/driver/orders/${id}/status`,
  PROOF: (id: string) => `/api/driver/orders/${id}/delivery-proof`,
  VERIFY_OTP: (id: string) => `/api/driver/orders/${id}/verify-otp`,
} as const;

export type OrderStatusValue =
  | 'pending'
  | 'assigned'
  | 'accepted'
  | 'picked_up'
  | 'en_route'
  | 'arrived'
  | 'delivered'
  | 'failed'
  | 'cancelled';

export type RiderDrivenStatus = 'picked_up' | 'en_route' | 'arrived' | 'delivered' | 'failed';

export interface Coords {
  latitude: number;
  longitude: number;
}

export interface OrderItem {
  name: string;
  qty: number;
  icon: string;
}

export interface ActiveOrder {
  id: string;
  orderNumber?: string;
  status: OrderStatusValue;
  hubName: string;
  hubAddress: string;
  hubCoords: Coords;
  deliveryAddress: string;
  destCoords: Coords;
  specialInstructions: string | null;
  distance: number;
  estimatedTime: string;
  baseEarnings: number;
  longDistanceBonus: number;
  totalEarnings: number;
  items: OrderItem[];
  merchantRating?: number | null;
  assignedAt: string | null;
  acceptedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  proofImageUrl: string | null;
  deliveryOtp?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
}

export interface OrderHistoryItem {
  id: string;
  status: OrderStatusValue;
  hubName: string;
  deliveryAddress: string;
  distance: number;
  baseEarnings: number;
  longDistanceBonus: number;
  totalEarnings: number;
  deliveredAt: string | null;
  failureReason: string | null;
  createdAt: string;
}

export type RejectReason = 'too_far' | 'vehicle_issue' | 'personal' | 'other';

export interface PaginationDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

interface Envelope<T> {
  success: true;
  data: T;
  /**
   * Backend may set `warning:'mission_data_unavailable'` on `/orders/active`
   * when a transient DB blip prevents us from materialising the mission
   * payload. The FE should treat the response as "no order yet — retry"
   * rather than an outright failure.
   */
  warning?: string;
}
interface Paged<T> {
  success: true;
  data: T[];
  pagination: PaginationDto;
}

export interface ActiveOrderResult {
  order: ActiveOrder | null;
  warning: string | null;
}

export const orderService = {
  async getActive(): Promise<ActiveOrder | null> {
    const { data } = await apiClient.get<Envelope<ActiveOrder | null>>(ORDER_ENDPOINTS.ACTIVE);
    return data.data;
  },

  /**
   * Same call as `getActive` but exposes the backend's optional
   * `warning:'mission_data_unavailable'` flag so the FE can show a
   * "syncing, retrying…" banner instead of "No active mission" when
   * the backend hits a transient DB error.
   */
  async getActiveDetailed(): Promise<ActiveOrderResult> {
    try {
      const { data } = await apiClient.get<Envelope<ActiveOrder | null>>(ORDER_ENDPOINTS.ACTIVE);
      return {
        order: data?.data ?? null,
        warning: typeof data?.warning === 'string' ? data.warning : null,
      };
    } catch (e) {
      // Network error: bubble up so the caller can decide.
      throw e;
    }
  },

  async getAvailable(): Promise<ActiveOrder[]> {
    const { data } = await apiClient.get<Envelope<ActiveOrder[]>>(ORDER_ENDPOINTS.AVAILABLE);
    return data.data ?? [];
  },

  async getHistory(args: { page?: number; limit?: number; status?: 'delivered' | 'failed' | 'cancelled' | 'all' } = {}): Promise<{ items: OrderHistoryItem[]; pagination: PaginationDto }> {
    const { data } = await apiClient.get<Paged<OrderHistoryItem>>(ORDER_ENDPOINTS.HISTORY, {
      params: { page: args.page ?? 1, limit: args.limit ?? 20, status: args.status ?? 'all' },
    });
    return { items: data.data, pagination: data.pagination };
  },

  async accept(orderId: string): Promise<ActiveOrder> {
    const { data } = await apiClient.post<Envelope<ActiveOrder>>(ORDER_ENDPOINTS.ACCEPT(orderId));
    return data.data;
  },

  async reject(orderId: string, reason: RejectReason = 'other', note?: string): Promise<void> {
    await apiClient.post(ORDER_ENDPOINTS.REJECT(orderId), { reason, note });
  },

  async updateStatus(orderId: string, status: RiderDrivenStatus): Promise<ActiveOrder> {
    const { data } = await apiClient.patch<Envelope<ActiveOrder>>(ORDER_ENDPOINTS.STATUS(orderId), { status });
    return data.data;
  },

  async uploadProof(orderId: string, imageUri: string): Promise<{ success: true; imageUrl: string }> {
    // Assuming multipart/form-data for proof upload
    const formData = new FormData();
    // @ts-ignore - React Native FormData requires name, type, and uri
    formData.append('proof', {
      uri: imageUri,
      name: `proof_${orderId}.jpg`,
      type: 'image/jpeg',
    });

    const { data } = await apiClient.post<Envelope<{ imageUrl: string }>>(
      ORDER_ENDPOINTS.PROOF(orderId),
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return { success: true, imageUrl: data.data.imageUrl };
  },

  async verifyOtp(orderId: string, otp: string): Promise<{ success: true; order: ActiveOrder }> {
    const { data } = await apiClient.post<Envelope<ActiveOrder>>(ORDER_ENDPOINTS.VERIFY_OTP(orderId), { otp });
    return { success: true, order: data.data };
  },
};