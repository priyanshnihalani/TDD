import type { PrismaClient } from "../../generated/prisma/client.js";
import { assertValidTransition } from "../domain/bookingStateMachine.js";
import type { IPaymentProvider } from "../domain/simulation.js";
import type { SeatHoldStore } from "../redis/seatHoldStore.js";

export class TicketBooking {

    constructor(private readonly prisma: PrismaClient, private readonly paymentProvider: IPaymentProvider, private readonly seatHoldStore: SeatHoldStore) { }

    async getAllSeats(showId: number) {
        return await this.prisma.showseat.findMany({ where: { showId }, include: { seat: true }, orderBy: { id: "asc" } })
    }

    async bookSeatsForShow(userId: number, showId: number, seatIds: number[]) {
        if (seatIds.length === 0) {
            throw new Error("At least one seat must be selected");
        }

        const sortedSeatIds = [...seatIds].sort((a, b) => a - b);
        const held = await this.seatHoldStore.holdSeats(showId, seatIds, userId, 300);
        if (!held) {
            throw new Error("One or more seats are currently held by another user");
        }

        try {
            return await this.prisma.$transaction(async (tx) => {

                const showSeats = await tx.$queryRaw<{ id: number, status: string }[]>`
                SELECT id, status from "Showseat" where "showId" = ${showId} and "seatId" = ANY(${sortedSeatIds}::int[])
                order by "seatId"  ASC
                for update nowait
            `

                if (showSeats.length !== sortedSeatIds.length) {
                    throw new Error("One or more seats do not exist for this show");
                }

                if (showSeats.some((s) => s.status !== "AVAILABLE")) {
                    throw new Error("One or more seats are already locked or booked");
                }

                const showSeatIds = showSeats.map((s) => s.id)
                await tx.showseat.updateMany({
                    where: { id: { in: showSeatIds } },
                    data: { status: "LOCKED" },
                });

                const booking = await tx.bookings.create({
                    data: { userId, status: "PENDING" },
                });

                await tx.bookingSeat.createMany({
                    data: showSeatIds.map((showseatId) => ({
                        bookingId: booking.id,
                        showseatId,
                    })),
                });

                return booking;
            })
        }
        catch (error) {
            await this.seatHoldStore.releaseSeats(showId, sortedSeatIds);
            throw error;
        }
    }

    async payForShow(bookingId: number, idempotancyKey: string, amount: number) {
        const existing = await this.prisma.payment.findUnique({
            where: { idempotancy: idempotancyKey },
        });

        if (existing) {
            return existing;
        }

        const result = await this.paymentProvider.charge(amount);
        return await this.prisma.$transaction(async (tx) => {

            const nextBookingStatus = result.success ? "CONFIRMED" : "CANCELLED";
            const nextSeatStatus = result.success ? "BOOKED" : "AVAILABLE";
            const nextPaymentStatus = result.success ? "SUCCESS" : "FAILED";

            const booking = await tx.bookings.findUnique({ where: { id: bookingId }, include: { bookingSeat: true } })
            if (!booking) {
                throw new Error("Booking Not Found")
            }

            assertValidTransition(booking.status, nextBookingStatus);


            const showSeatIds = booking.bookingSeat.map((bs) => bs.showseatId);
            await tx.showseat.updateMany({
                where: { id: { in: showSeatIds } },
                data: { status: nextSeatStatus },
            });

            await tx.bookings.update({
                where: { id: bookingId },
                data: { status: nextBookingStatus },
            });

            return await tx.payment.create({
                data: {
                    bookingId,
                    amount,
                    idempotancy: idempotancyKey,
                    status: nextPaymentStatus,
                },
            });
        })
    }

    async calculateAmount(showId: number, seatIds: number[]) {
        const showSeats = await this.prisma.showseat.findMany({ where: { showId: showId, seatId: { in: seatIds } }, include: { seat: true } })

        if (showSeats.length !== seatIds.length) {
            throw new Error("One or more seats not found for this show");
        }

        return showSeats.reduce((total, ss) => total + ss.seat.price, 0);
    }
}
