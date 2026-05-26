/**
 * Realtime socket client.
 * 
 * Powered by Socket.IO. Handles the persistent duplex connection to the 
 * realtime-service for order offers, location streaming, and system alerts.
 */
import { io, type Socket } from 'socket.io-client';
import { ENV } from '@/core/config/env';

// ─── Types ───────────────────────────────────────────────────────

export interface LocationUpdate {
  latitude: number;
  longitude: number;
  heading?: number;
  speed?: number;
  accuracy?: number;
  capturedAt: number;
  orderId?: string;
}

export interface OrderItem {
  name: string;
  qty: number;
  icon: string;
}

export interface OrderRequestPayload {
  orderId: string;
  orderNumber: string;
  expiresIn: number;
  pickupAddress: string;
  dropAddress: string;
  distance: number;
  earnings: number;
  baseEarnings: number;
  longDistanceBonus: number;
  itemsCount: number;
  restaurantName: string;
  estimatedTime: string;
  merchantRating: number;
  specialInstructions: string | null;
  items: OrderItem[];
  hubName: string;
  hubAddress: string;
  deliveryAddress: string;
  hubCoords: { latitude: number; longitude: number };
  destCoords: { latitude: number; longitude: number };
  expired?: boolean;
}

export type ServerEventName = 
  | 'order:request' 
  | 'order:cancelled'
  | 'notification:push'
  | 'emergency:alert'
  | 'driver:kyc_approved'
  | 'driver:kyc_rejected'
  | 'driver:reupload_requested'
  | 'driver:admin_message'
  | 'order:status_changed'
  | 'connect'
  | 'disconnect'
  | 'connect_error';

export type ServerEventHandler<T extends ServerEventName = any> = (payload: any) => void;

class RealtimeSocketClient {
  private socket: Socket | null = null;
  private handlers: Map<string, Set<ServerEventHandler>> = new Map();
  private token: string | null = null;

  public connected: boolean = false;

  /**
   * Initialize and connect the socket with the provided JWT.
   * Called by authStore.setAuth() after login or initialize().
   */
  public connect(token: string): void {
    if (this.socket?.connected && this.token === token) return;
    
    this.token = token;
    
    if (this.socket) {
      this.socket.disconnect();
    }

    this.socket = io(ENV.SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    this.setupInternalHandlers();
  }

  /**
   * Update the authentication token used for reconnection.
   * Called after a successful silent token refresh.
   */
  public refreshAuthToken(token: string): void {
    this.token = token;
    if (this.socket) {
      this.socket.auth = { token };
    }
  }

  /**
   * Explicitly disconnect. Called on logout().
   */
  public disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
    }
  }

  /**
   * Subscribe to a server-emitted event. Returns an unsubscribe function.
   */
  public on<E extends ServerEventName>(event: E, handler: ServerEventHandler<E>): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    
    this.handlers.get(event)?.add(handler);

    // If socket is already active, attach to the actual emitter
    if (this.socket) {
      this.socket.on(event as any, handler as any);
    }

    return () => {
      this.handlers.get(event)?.delete(handler);
      if (this.socket) {
        this.socket.off(event as any, handler as any);
      }
    };
  }


  /**
   * Stream the rider's current GPS position.
   */
  public emitLocationUpdate(payload: LocationUpdate): void {
    if (this.socket?.connected) {
      this.socket.emit('driver:location', payload);
    }
  }

  /**
   * No-op reference used by some hooks to avoid tree-shaking
   */
  public get emitGoingOnline() {
    return true;
  }

  private setupInternalHandlers(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      this.connected = true;
      if (__DEV__) console.info('[socket] connected');
      this.rebindHandlers();
    });

    this.socket.on('disconnect', (reason) => {
      this.connected = false;
      if (__DEV__) console.info('[socket] disconnected:', reason);
    });

    this.socket.on('connect_error', (err) => {
      if (__DEV__) console.error('[socket] connection error:', err.message);
    });
  }

  private rebindHandlers(): void {
    if (!this.socket) return;
    this.handlers.forEach((set, event) => {
      set.forEach(handler => {
        this.socket?.on(event as any, handler as any);
      });
    });
  }
}

const socketClient = new RealtimeSocketClient();
export default socketClient;