import type { FlashItemSales } from "../types/domain.js";
import type { InventoryStore, ReserveResult } from "./InventoryStore.js";

export class PessimisticInventoryStore implements InventoryStore {
    private catalogue: Map<number, FlashItemSales>;
    
    constructor(item: Map<number, FlashItemSales>) {
        this.catalogue = item
    }

    async getItem(itemId: number): Promise<FlashItemSales | undefined> {
        const item = this.catalogue.get(itemId)
        return item ? { ...item } : undefined
    }

    async reserveItem(itemId: number, quantity: number): Promise<ReserveResult | undefined> {
        const item = this.catalogue.get(itemId)

        if (!(Number.isInteger(quantity) && quantity > 0)) {
            return { ok: false, error: 'INVALID_QUANTITY' }
        }

        else if (!item) {
            return { ok: false, error: 'OUT_OF_STOCK' }
        }

        else {

            if (item?.availableStock >= quantity) {
                const updated = { ...item, availableStock: item?.availableStock - quantity }
                this.catalogue.set(itemId, updated)
                return { ok: true, item: { ...updated } };
            }

            else {
                return { ok: false, error: 'OUT_OF_STOCK' }
            }
        }
    }

    async release(itemId: number, quantity: number): Promise<ReserveResult | undefined> {
        const item = this.catalogue.get(itemId)

        if (!item) {
            return { ok: false, error: 'OUT_OF_STOCK' }
        }


        else {
            this.catalogue.set(itemId, { ...item, availableStock: item?.availableStock + quantity })
        }
    }
}