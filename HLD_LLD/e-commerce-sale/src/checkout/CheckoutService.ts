import type { InventoryStore, OutBoxEvent, OutBoxStatus } from "../inventory/InventoryStore.js";
import type { FlashItemSalesError, Order, OrderStatus } from "../types/domain.js";

export class CheckoutService {
    private inventoryStore: InventoryStore
    private order: Map<number, Order> = new Map();
    private idempotency: Map<string, number> = new Map()
    private outbox: OutBoxEvent[] = []

    constructor(inventoryStore: InventoryStore) {
        this.inventoryStore = inventoryStore
    }

    getOutBoxEvent(status: OutBoxStatus) {
        return this.outbox.filter(item => status == item.status)
    }

    getOrder(id: number) {
        return this.order.get(id)
    }

    async checkout({ id, userId, itemId, quantity, idempotencyKey, status = "PENDING", createdAt = new Date(), expiresAt = new Date(Date.now() + 5 * 60 * 1000), updatedAt = null }: any): Promise<FlashItemSalesError | undefined | string> {

        if (this.idempotency.has(idempotencyKey)) {
            return 'IDEMPOTENCY_CONFLICT'
        }

        const reservedItem = await this.inventoryStore.reserveItem(itemId, quantity)
        if (!reservedItem?.ok) {
            return reservedItem?.error;
        }
        try {
            this.order.set(id, { id, userId, itemId, quantity, idempotencyKey, status, createdAt, expiresAt, updatedAt })
            this.outbox.push({ orderId: id, status: 'PENDING' })
            this.idempotency.set(idempotencyKey, id)
        }

        catch (e) {
            this.inventoryStore.release(itemId, quantity)
            return;
        }
    }
}