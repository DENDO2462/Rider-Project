/**
 * Realtime socket client — DUMMY MODE.
 * connect() is a no-op; no socket.io connection is established.
 * on() / off() still register handlers so hooks compile cleanly,
 * but handlers will never be called.
 */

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
  private handlers: Map<string, Set<ServerEventHandler>> = new Map();

  public connected = false;

  public connect(_token: string): void {
    // no-op in dummy mode
  }

  public refreshAuthToken(_token: string): void {
    // no-op
  }

  public disconnect(): void {
    // no-op
  }

  public on<E extends ServerEventName>(event: E, handler: ServerEventHandler<E>): () => void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, new Set());
    }
    this.handlers.get(event)?.add(handler);
    return () => {
      this.handlers.get(event)?.delete(handler);
    };
  }

  public emitLocationUpdate(_payload: LocationUpdate): void {
    // no-op
  }

  public get emitGoingOnline() {
    return true;
  }
}

const socketClient = new RealtimeSocketClient();
export default socketClient;
