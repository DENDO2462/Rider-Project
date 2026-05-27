/**
 * Orders service — DUMMY MODE.
 * All methods return local fixture data; no network calls are made.
 */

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

export interface ActiveOrderResult {
  order: ActiveOrder | null;
  warning: string | null;
}

// ─── Helpers ────────────────────────────────────────────────────

function daysAgo(n: number, hour = 12): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ─── Dummy history ───────────────────────────────────────────────

const DUMMY_HISTORY: OrderHistoryItem[] = [
  { id: 'ord-7891', status: 'delivered', hubName: 'Dendo Hub – Koramangala', deliveryAddress: '4th Block, Koramangala, Bengaluru', distance: 2.4, baseEarnings: 75, longDistanceBonus: 10, totalEarnings: 85, deliveredAt: daysAgo(0, 14), failureReason: null, createdAt: daysAgo(0, 13) },
  { id: 'ord-7890', status: 'delivered', hubName: 'Dendo Hub – Indiranagar', deliveryAddress: 'HAL 2nd Stage, Indiranagar, Bengaluru', distance: 3.1, baseEarnings: 85, longDistanceBonus: 35, totalEarnings: 120, deliveredAt: daysAgo(0, 11), failureReason: null, createdAt: daysAgo(0, 10) },
  { id: 'ord-7885', status: 'delivered', hubName: 'Dendo Hub – Koramangala', deliveryAddress: 'Sarjapur Road, Bengaluru', distance: 2.9, baseEarnings: 80, longDistanceBonus: 15, totalEarnings: 95, deliveredAt: daysAgo(1, 16), failureReason: null, createdAt: daysAgo(1, 15) },
  { id: 'ord-7879', status: 'delivered', hubName: 'Dendo Hub – HSR Layout', deliveryAddress: '27th Main, HSR Layout, Bengaluru', distance: 4.2, baseEarnings: 85, longDistanceBonus: 25, totalEarnings: 110, deliveredAt: daysAgo(2, 13), failureReason: null, createdAt: daysAgo(2, 12) },
  { id: 'ord-7870', status: 'delivered', hubName: 'Dendo Hub – Indiranagar', deliveryAddress: 'Domlur, Bengaluru', distance: 2.1, baseEarnings: 65, longDistanceBonus: 10, totalEarnings: 75, deliveredAt: daysAgo(3, 15), failureReason: null, createdAt: daysAgo(3, 14) },
  { id: 'ord-7865', status: 'cancelled', hubName: 'Dendo Hub – Koramangala', deliveryAddress: 'BTM Layout, Bengaluru', distance: 3.5, baseEarnings: 0, longDistanceBonus: 0, totalEarnings: 0, deliveredAt: null, failureReason: 'Customer cancelled', createdAt: daysAgo(3, 12) },
  { id: 'ord-7863', status: 'delivered', hubName: 'Dendo Hub – HSR Layout', deliveryAddress: 'Electronic City Phase 1, Bengaluru', distance: 5.0, baseEarnings: 68, longDistanceBonus: 20, totalEarnings: 88, deliveredAt: daysAgo(4, 12), failureReason: null, createdAt: daysAgo(4, 11) },
  { id: 'ord-7855', status: 'delivered', hubName: 'Dendo Hub – Whitefield', deliveryAddress: 'Marathahalli, Bengaluru', distance: 3.8, baseEarnings: 82, longDistanceBonus: 20, totalEarnings: 102, deliveredAt: daysAgo(5, 10), failureReason: null, createdAt: daysAgo(5, 9) },
  { id: 'ord-7850', status: 'failed', hubName: 'Dendo Hub – Koramangala', deliveryAddress: 'Jayanagar 4th Block, Bengaluru', distance: 2.6, baseEarnings: 0, longDistanceBonus: 0, totalEarnings: 0, deliveredAt: null, failureReason: 'Address not found', createdAt: daysAgo(5, 15) },
  { id: 'ord-7842', status: 'delivered', hubName: 'Dendo Hub – Indiranagar', deliveryAddress: 'Ulsoor, Bengaluru', distance: 2.2, baseEarnings: 75, longDistanceBonus: 15, totalEarnings: 90, deliveredAt: daysAgo(6, 11), failureReason: null, createdAt: daysAgo(6, 10) },
  { id: 'ord-7831', status: 'delivered', hubName: 'Dendo Hub – Whitefield', deliveryAddress: 'KR Puram, Bengaluru', distance: 7.3, baseEarnings: 95, longDistanceBonus: 35, totalEarnings: 130, deliveredAt: daysAgo(7, 14), failureReason: null, createdAt: daysAgo(7, 13) },
  { id: 'ord-7820', status: 'delivered', hubName: 'Dendo Hub – Koramangala', deliveryAddress: 'Silk Board, Bengaluru', distance: 2.8, baseEarnings: 68, longDistanceBonus: 10, totalEarnings: 78, deliveredAt: daysAgo(8, 10), failureReason: null, createdAt: daysAgo(8, 9) },
  { id: 'ord-7808', status: 'delivered', hubName: 'Dendo Hub – HSR Layout', deliveryAddress: 'JP Nagar, Bengaluru', distance: 3.4, baseEarnings: 77, longDistanceBonus: 15, totalEarnings: 92, deliveredAt: daysAgo(10, 13), failureReason: null, createdAt: daysAgo(10, 12) },
  { id: 'ord-7795', status: 'delivered', hubName: 'Dendo Hub – Indiranagar', deliveryAddress: 'Shivajinagar, Bengaluru', distance: 4.5, baseEarnings: 90, longDistanceBonus: 25, totalEarnings: 115, deliveredAt: daysAgo(14, 15), failureReason: null, createdAt: daysAgo(14, 14) },
  { id: 'ord-7780', status: 'delivered', hubName: 'Dendo Hub – Koramangala', deliveryAddress: 'Rajajinagar, Bengaluru', distance: 2.0, baseEarnings: 58, longDistanceBonus: 10, totalEarnings: 68, deliveredAt: daysAgo(15, 11), failureReason: null, createdAt: daysAgo(15, 10) },
  { id: 'ord-7763', status: 'delivered', hubName: 'Dendo Hub – Whitefield', deliveryAddress: 'Hebbal, Bengaluru', distance: 9.1, baseEarnings: 110, longDistanceBonus: 35, totalEarnings: 145, deliveredAt: daysAgo(18, 16), failureReason: null, createdAt: daysAgo(18, 15) },
  { id: 'ord-7750', status: 'delivered', hubName: 'Dendo Hub – HSR Layout', deliveryAddress: 'Vijayanagar, Bengaluru', distance: 3.2, baseEarnings: 73, longDistanceBonus: 10, totalEarnings: 83, deliveredAt: daysAgo(22, 12), failureReason: null, createdAt: daysAgo(22, 11) },
];

// Dummy active order template (used when accept() is called)
const makeAcceptedOrder = (orderId: string): ActiveOrder => ({
  id: orderId,
  orderNumber: `ORD-${orderId.slice(-4).toUpperCase()}`,
  status: 'accepted',
  hubName: 'Dendo Hub – Koramangala',
  hubAddress: '5th Block, Koramangala, Bengaluru',
  hubCoords: { latitude: 12.9352, longitude: 77.6245 },
  deliveryAddress: '4th Cross, Indiranagar, Bengaluru',
  destCoords: { latitude: 12.9784, longitude: 77.6408 },
  specialInstructions: 'Leave at door',
  distance: 3.4,
  estimatedTime: '18 min',
  baseEarnings: 85,
  longDistanceBonus: 20,
  totalEarnings: 105,
  items: [
    { name: 'Biryani', qty: 1, icon: '🍛' },
    { name: 'Raita', qty: 1, icon: '🥗' },
  ],
  merchantRating: 4.5,
  assignedAt: new Date().toISOString(),
  acceptedAt: new Date().toISOString(),
  pickedUpAt: null,
  deliveredAt: null,
  proofImageUrl: null,
  deliveryOtp: '4821',
  customerName: 'Priya Sharma',
  customerPhone: '9876512345',
});

let _activeOrder: ActiveOrder | null = null;

// ─── Service ────────────────────────────────────────────────────

export const orderService = {
  async getActive(): Promise<ActiveOrder | null> {
    await delay(300);
    return _activeOrder;
  },

  async getActiveDetailed(): Promise<ActiveOrderResult> {
    await delay(300);
    return { order: _activeOrder, warning: null };
  },

  async getAvailable(): Promise<ActiveOrder[]> {
    await delay(200);
    return [];
  },

  async getHistory(args: { page?: number; limit?: number; status?: 'delivered' | 'failed' | 'cancelled' | 'all' } = {}): Promise<{ items: OrderHistoryItem[]; pagination: PaginationDto }> {
    await delay(400);
    const page = args.page ?? 1;
    const limit = args.limit ?? 20;
    const filtered =
      !args.status || args.status === 'all'
        ? DUMMY_HISTORY
        : DUMMY_HISTORY.filter((o) => o.status === args.status);
    const total = filtered.length;
    const start = (page - 1) * limit;
    return {
      items: filtered.slice(start, start + limit),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: start + limit < total,
        hasPrev: page > 1,
      },
    };
  },

  async accept(orderId: string): Promise<ActiveOrder> {
    await delay(500);
    _activeOrder = makeAcceptedOrder(orderId);
    return _activeOrder;
  },

  async reject(_orderId: string, _reason: RejectReason = 'other', _note?: string): Promise<void> {
    await delay(300);
  },

  async updateStatus(orderId: string, status: RiderDrivenStatus): Promise<ActiveOrder> {
    await delay(400);
    if (_activeOrder && _activeOrder.id === orderId) {
      _activeOrder = {
        ..._activeOrder,
        status,
        pickedUpAt: status === 'picked_up' ? new Date().toISOString() : _activeOrder.pickedUpAt,
        deliveredAt: status === 'delivered' ? new Date().toISOString() : _activeOrder.deliveredAt,
      };
      return _activeOrder;
    }
    return makeAcceptedOrder(orderId);
  },

  async uploadProof(_orderId: string, _imageUri: string): Promise<{ success: true; imageUrl: string }> {
    await delay(600);
    return { success: true, imageUrl: _imageUri };
  },

  async verifyOtp(orderId: string, _otp: string): Promise<{ success: true; order: ActiveOrder }> {
    await delay(400);
    if (_activeOrder && _activeOrder.id === orderId) {
      _activeOrder = { ..._activeOrder, status: 'delivered', deliveredAt: new Date().toISOString() };
      return { success: true, order: _activeOrder };
    }
    return { success: true, order: makeAcceptedOrder(orderId) };
  },
};
