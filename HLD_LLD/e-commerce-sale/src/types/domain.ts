export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'EXPIRED'

export type User = {
    id: number
}

export type FlashItemSalesError = 'OUT_OF_STOCK' | 'INVALID_QUANTITY' | 'IDEMPOTENCY_CONFLICT' | 'INVALID_STATE_TRANSITION' | 'VERSION_CONFLICT' | 'USER_LIMIT_EXCEEDED'
export type FlashItemSales = {
    id: number,
    name: string,
    availableStock: number,
    version: number,
    maxPerUser: number,
    priceInCents: number
}

export type Order = {
    id: number,
    userId: number,
    itemId: number,
    quantity: number,
    status: OrderStatus,
    idempotencyKey: string,
    expiresAt: Date,
    createdAt: Date,
    updatedAt?: Date | null
}

export type Payment = {
    id: number,
    userId: number,
    orderId: number,
    amountInCents: number,
    idempotencyKey: string,
    status: 'SUCCESS' | 'FAILED'
    createdAt: Date
}

export const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
    PENDING: ['CONFIRMED', 'FAILED', 'EXPIRED'],
    CONFIRMED: [],
    FAILED: [],
    EXPIRED: []
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
    return ALLOWED_TRANSITIONS[from].includes(to);
}