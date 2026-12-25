import express from "express";
import { prisma } from "./db/index.js";
import { redis } from "./redis/index.js";
import { SeatHoldStore } from "./redis/seatHoldStore.js";
import { PaymentSimulator } from "./domain/simulation.js";
import { TicketBooking } from "./bookings/index.js";
import type { Request, Response } from "express";

const app = express();
app.use(express.json());

const bookingService = new TicketBooking(
    prisma,
    new PaymentSimulator("SUCCEES"),
    new SeatHoldStore(redis)
);

app.get("/shows/:showId/seats", async (req: Request, res: Response) => {
    const showId = Number(req.params.showId);
    const seats = await bookingService.getAllSeats(showId);
    res.json(seats);
})

app.post("/bookings", async (req: Request, res: Response) => {
    try {
        const { userId, showId, seatIds } = req.body;
        const booking = await bookingService.bookSeatsForShow(userId, showId, seatIds);
        res.status(201).json(booking);

    } catch (error) {
        res.status(409).json({ error: (error as Error).message });
    }
})

app.post("/bookings/:bookingId/pay", async (req: Request, res: Response) => {
    try {
        const { idempotancyKey, amount } = req.body
        const payment = await bookingService.payForShow(Number(req.params.bookingId), idempotancyKey, amount);
        res.json(payment)

    } catch (error) {
        res.status(400).json({ error: (error as Error).message });
    }
})

app.listen(3000, () => console.log("Server running on http://localhost:3000"));