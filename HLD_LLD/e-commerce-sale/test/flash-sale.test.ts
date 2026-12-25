import assert from 'node:assert'
import { beforeEach, describe, it } from 'node:test'
import { OptimisticInventoryStore } from '../src/inventory/OptimisticInventoryStore.js';
import { CheckoutService } from '../src/checkout/CheckoutService.js';
import type { FlashItemSales } from '../src/types/domain.js';
import { PaymentWorker } from '../src/payment/PaymentWorker.js';
import { PessimisticInventoryStore } from '../src/inventory/PessimisticInventoryStore.js';


describe('Full Flash-Sale Test', () => {
    let items = new Map<number, FlashItemSales>()
    let store: OptimisticInventoryStore;
    let pessimistic: PessimisticInventoryStore
    let checkout: CheckoutService;
    let pessimisticCheckout: CheckoutService;
    let worker: PaymentWorker

    beforeEach(() => {
        items = new Map<number, FlashItemSales>([
            [1, { id: 1, name: 'Sneaker', availableStock: 5, version: 0, maxPerUser: 2, priceInCents: 10000 }],
        ]);
        store = new OptimisticInventoryStore(items);
        checkout = new CheckoutService(store);
        worker = new PaymentWorker(store, checkout, async () => false)
        pessimistic = new PessimisticInventoryStore(items)
        pessimisticCheckout = new CheckoutService(pessimistic);
    })

    it("double-click with same idempotencyKey only reserves stock once", async () => {

        const first = await checkout.checkout({ id: 1, userId: 10, itemId: 1, quantity: 1, idempotencyKey: 'key-1' });
        const second = await checkout.checkout({ id: 2, userId: 10, itemId: 1, quantity: 1, idempotencyKey: 'key-1' });

        assert.equal(first, undefined);
        assert.equal(second, 'IDEMPOTENCY_CONFLICT');
        assert.equal((await store.getItem(1))?.availableStock, 4);
        assert.equal(checkout.getOutBoxEvent('PENDING').length, 1);
    })

    it("Payment Failed and revert stock", async () => {
        await checkout.checkout({ id: 1, userId: 10, itemId: 1, quantity: 1, idempotencyKey: 'key-2' });
        await worker.processPending();
        assert.equal(checkout.getOrder(1)?.status, 'FAILED');
        assert.equal(checkout.getOutBoxEvent('PENDING').length, 0);
        assert.equal((await store.getItem(1))?.availableStock, 5);
    })

    it("50 people click Buy Now at the exact same moment for 5 shoes — never sell more than 5", async () => {
        const calls = Array.from({ length: 50 }, (_, i) =>
            pessimisticCheckout.checkout({ id: i + 1, userId: i + 1, itemId: 1, quantity: 1, idempotencyKey: `key-${i}` })
        );
        await Promise.all(calls);

        assert.equal((await pessimistic.getItem(1))?.availableStock, 0);
        assert.equal(pessimisticCheckout.getOutBoxEvent('PENDING').length, 5);
    })

    it("Payment succeeds and confirms order while keeping stock deducted", async () => {
        const successWorker = new PaymentWorker(store, checkout, async () => true);

        await checkout.checkout({ id: 1, userId: 10, itemId: 1, quantity: 1, idempotencyKey: 'key-success' });
        await successWorker.processPending();

        assert.equal(checkout.getOrder(1)?.status, 'CONFIRMED');
        assert.equal(checkout.getOutBoxEvent('PENDING').length, 0);
        assert.equal(checkout.getOutBoxEvent('SENT').length, 1);
        assert.equal((await store.getItem(1))?.availableStock, 4);
    })

    it("Worker running twice never double-charges the same order", async () => {
        let chargeCalls = 0;
        const countingWorker = new PaymentWorker(store, checkout, async () => {
            chargeCalls += 1;
            return true;
        });

        await checkout.checkout({ id: 1, userId: 10, itemId: 1, quantity: 1, idempotencyKey: 'key-idempotent-pay' });
        await countingWorker.processPending();
        await countingWorker.processPending();

        assert.equal(chargeCalls, 1);
        assert.equal(checkout.getOrder(1)?.status, 'CONFIRMED');
        assert.equal((await store.getItem(1))?.availableStock, 4);
    })
})