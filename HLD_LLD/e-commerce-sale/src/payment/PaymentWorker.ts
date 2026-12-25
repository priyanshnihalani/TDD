import type { CheckoutService } from "../checkout/CheckoutService.js"
import type { InventoryStore } from "../inventory/InventoryStore.js"
import { canTransition, type Order } from "../types/domain.js"

export class PaymentWorker {
    private inventoryStore: InventoryStore
    private checkoutService: CheckoutService
    private chargePayment: (order: Order) => Promise<boolean>
    private processedPayments = new Map<string, 'SUCCESS' | 'FAILED'>()

    constructor(inventoryStore: InventoryStore, checkoutService: CheckoutService, chargePayment: (order: Order) => Promise<boolean>) {
        this.inventoryStore = inventoryStore
        this.checkoutService = checkoutService
        this.chargePayment = chargePayment
    }

    async processPending(): Promise<void> {
        const pendingEvents = this.checkoutService.getOutBoxEvent('PENDING')

        for (const event of pendingEvents) {
            const order = this.checkoutService.getOrder(event.orderId);
            if (!order) continue;

            if (!canTransition(order.status, 'CONFIRMED')) {
                event.status = 'SENT';
                continue;
            }

            if (this.processedPayments.get(`pay-${order.id}`)) {
                return;
            }

            else if (Date.now() > order.expiresAt.getTime()) {
                order.status = 'EXPIRED'
            }

            else {
                const paymentInfo = await this.chargePayment(order)
                if (paymentInfo) {
                    this.processedPayments.set(`pay-${order.id}`, 'SUCCESS')
                    order.status = 'CONFIRMED'
                }
                else {
                    this.processedPayments.set(`pay-${order.id}`, 'FAILED')
                    order.status = 'FAILED'
                    this.inventoryStore.release(order.itemId, order.quantity)
                }
                event.status = 'SENT'
                order.updatedAt = new Date()
            }
        }
    }
}