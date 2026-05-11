import type { ActiveOrder } from '@/services/api/features/orders';

let pending: ActiveOrder | null = null;

export function setActiveOrderHandoff(order: ActiveOrder | null): void { pending = order; }
export function consumeActiveOrderHandoff(): ActiveOrder | null { const out = pending; pending = null; return out; }
export function peekActiveOrderHandoff(): ActiveOrder | null { return pending; }
export function clearActiveOrderHandoff(): void { pending = null; }
