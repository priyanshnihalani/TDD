import { describe, it, after, beforeEach } from "node:test";
import assert from "node:assert"
import { prisma } from "../src/db";
import { redis } from "../src/redis";
import { TicketBooking } from "../src/bookings"
import { PaymentSimulator } from "../src/domain/simulation";
import { SeatHoldStore } from "../src/redis/seatHoldStore.js"

describe("TicketBooking", () => {
    const bookingService = new TicketBooking(prisma, new PaymentSimulator("SUCCEES"), new SeatHoldStore(redis))
    const redisStore = new SeatHoldStore(redis)

    it("returns 10 available seats for show 1", async () => {
        const seats = await bookingService.getAllSeats(1);
        assert.equal(seats.length, 10);
        assert.equal(seats[0]?.status, "AVAILABLE");
    });

    it("returns empty array for non-existent show", async () => {
        const seats = await bookingService.getAllSeats(9999);
        assert.equal(seats.length, 0);
    });

    beforeEach(async () => {
        await prisma.payment.deleteMany();
        await prisma.bookingSeat.deleteMany();
        await prisma.bookings.deleteMany();
        await prisma.showseat.updateMany({
            data: { status: "AVAILABLE" },
        });
    })

    it("Happy Path It just confirms all bookings", async () => {
        const booking = await bookingService.bookSeatsForShow(1, 1, [1, 2]);
        assert.equal(booking.status, "PENDING")
        const payment = await bookingService.payForShow(booking.id, "key-1", 400);
        assert.equal(payment.status, "SUCCESS")
        const seats = await bookingService.getAllSeats(1);
        assert.equal(seats[0]?.status, "BOOKED");
        assert.equal(seats[1]?.status, "BOOKED");
    })

    it("Idempotancy Testing To Avoid Duplicate Charges", async () => {
        const booking = await bookingService.bookSeatsForShow(1, 1, [3, 4]);
        const payment1 = await bookingService.payForShow(booking.id, "key-2", 400);
        const payment2 = await bookingService.payForShow(booking.id, "key-2", 400);

        assert.equal(payment1.id, payment2.id)
    })

    it("Concurreny Test To Avoid Improper Locking of Seats", async () => {
        const results = await Promise.allSettled([
            bookingService.bookSeatsForShow(1, 1, [1]),
            bookingService.bookSeatsForShow(2, 1, [1]),
            bookingService.bookSeatsForShow(3, 1, [1]),
            bookingService.bookSeatsForShow(1, 1, [1]),
            bookingService.bookSeatsForShow(2, 1, [1]),
        ]);

        const fulfilled = results.filter((r) => r.status === "fulfilled");
        const rejected = results.filter((r) => r.status === "rejected");
        assert.equal(fulfilled.length, 1);
        assert.equal(rejected.length, 4);
    })

    it("releases seats back to AVAILABLE when payment fails", async () => {
        const failingService = new TicketBooking(prisma, new PaymentSimulator("FAIL"), new SeatHoldStore(redis));
        const booking = await failingService.bookSeatsForShow(1, 1, [1, 2]);
        const payment = await failingService.payForShow(booking.id, "key-fail", 400);
        assert.equal(payment.status, "FAILED");
        const seats = await failingService.getAllSeats(1);
        assert.equal(seats[0]?.status, "AVAILABLE");
        assert.equal(seats[1]?.status, "AVAILABLE");
    });

    beforeEach(async () => { await redis.flushdb(); });

    it("Only 1 user can hold a seat", async () => {

        const first = await redisStore.holdSeat(1, 1, 101, 60);
        assert.equal(first, true)

        const second = await redisStore.holdSeat(1, 1, 202, 60);
        assert.equal(second, false)

        assert.equal(await redisStore.getHoldOwner(1, 1), 101)
    })

    it("TTL auto-releases the seat", async () => {
        await redisStore.holdSeat(1, 2, 101, 1);
        await new Promise((r) => setTimeout(r, 1100))
        const afterExpiry = await redisStore.holdSeat(1, 2, 202, 60);
        assert.equal(afterExpiry, true)
    })

    it("TTL auto-releases the multi-seat", async () => {
        await redisStore.holdSeats(1, [1, 2], 101, 1);
        await new Promise((r) => setTimeout(r, 1100))
        const afterExpiry = await redisStore.holdSeats(1, [1, 2], 202, 60);
        assert.equal(afterExpiry, true)
    })

    it("does not lock any seat if one seat is already held", async () => {
        await redisStore.holdSeat(1, 2, 101, 60);
        const ok = await redisStore.holdSeats(1, [1, 2], 202, 60);
        assert.equal(ok, false);
        assert.equal(await redisStore.getHoldOwner(1, 1), null);
    });

    after(async () => {
        await prisma.$disconnect();
        await redis.quit();
    });
})