/**
 * Notifications service.
 *
 * Driver-service does NOT expose /api/v1/notifications/*. Push notifications
 * arrive over the realtime-service Socket.IO channel (event name
 * `notification:push`) and `emergency:alert` for system alerts. Persistent
 * read/unread state is therefore not synced with a server here — it is held
 * in-memory on the client.
 *
 * The service keeps the same exported surface so screens/hooks don't need
 * code changes. All HTTP calls have been removed; in their place we return
 * empty payloads or no-ops. When the user-service notification endpoints
 * become available behind nginx, swap the implementations back to apiClient
 * calls.
 */

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  metadata: Record<string, unknown> | null;
}

export interface SystemAlert {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  body: string;
  expiresAt: string;
  city: string | null;
}

export interface FcmRegisterBody {
  fcmToken: string;
  platform: 'android' | 'ios';
  appVersion?: string;
}

export interface Paged<T> {
  success: true;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

const emptyPaged = <T>(page: number, limit: number): Paged<T> => ({
  success: true,
  data: [],
  pagination: {
    page,
    limit,
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  },
});

export const notificationsService = {
  async list(args: { page?: number; limit?: number; unreadOnly?: boolean } = {}): Promise<Paged<NotificationItem>> {
    return emptyPaged<NotificationItem>(args.page ?? 1, args.limit ?? 20);
  },

  async markRead(_notificationId: string): Promise<{ count: number }> {
    return { count: 0 };
  },

  async markAllRead(): Promise<{ count: number }> {
    return { count: 0 };
  },

  async listAlerts(_city?: string): Promise<SystemAlert[]> {
    return [];
  },

  async registerFcmToken(_body: FcmRegisterBody): Promise<{ registered: true; tokenId: string }> {
    return { registered: true, tokenId: 'local' };
  },
};
