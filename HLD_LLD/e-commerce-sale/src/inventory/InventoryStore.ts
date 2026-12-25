import type { FlashItemSales, OrderStatus } from "../types/domain.js";

export type ReserveResult = { ok: true; item: FlashItemSales } | { ok: false; error: 'OUT_OF_STOCK' | 'VERSION_CONFLICT' | 'INVALID_QUANTITY' | 'UNEXIST_ITEM' }

export interface InventoryStore {
    getItem(itemId: number): Promise<FlashItemSales | undefined>
    reserveItem(itemId: number, quantity: number): Promise<ReserveResult | undefined>
    release(itemId: number, quantity: number): Promise<ReserveResult | undefined>
}

export interface OutBoxEvent {
    orderId: number,
    status: OutBoxStatus
}

export type OutBoxStatus = 'PENDING' | 'SENT';