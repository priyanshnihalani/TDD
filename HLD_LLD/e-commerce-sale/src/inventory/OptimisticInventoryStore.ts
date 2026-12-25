import type { FlashItemSales } from "../types/domain.js";
import type { InventoryStore, ReserveResult } from "./InventoryStore.js";

export class OptimisticInventoryStore implements InventoryStore {
    private items: Map<number, FlashItemSales>;
    constructor(items: Map<number, FlashItemSales>) {
        this.items = items
    }

    async getItem(itemId: number): Promise<FlashItemSales | undefined> {
        const item = this.items.get(itemId)
        return item ? { ...item } : undefined
    }

    async reserveItem(itemId: number, quantity: number): Promise<ReserveResult | undefined> {
        const item = this.items.get(itemId)
        let lastSeenVersion = item?.version;

        if (!(Number.isInteger(quantity) && quantity > 0)) {
            return { ok: false, error: 'INVALID_QUANTITY' }
        }

        else if (!item) {
            return { ok: false, error: 'OUT_OF_STOCK' }
        }

        else if (item.availableStock < quantity) {
            return { ok: false, error: 'OUT_OF_STOCK' };
        }

        else {
            await new Promise((resolve) => setTimeout(resolve, 1));
            if (lastSeenVersion == this.items.get(itemId)?.version) {
                const updated = {...item, availableStock: item?.availableStock - quantity, version: item?.version + 1 }
                this.items.set(itemId, updated)
                return { ok: true, item: { ...updated } };
            }
            else {
                return { ok: false, error: 'VERSION_CONFLICT' };
            }
        }
    }

    async release(itemId: number, quantity: number): Promise<ReserveResult | undefined> {
        const item = this.items.get(itemId)
        if (!item) {
            return { ok: false, error: 'OUT_OF_STOCK' }
        }
        else {
            this.items.set(itemId, { ...item, availableStock: item?.availableStock + quantity })
        }
    }
}