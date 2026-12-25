import type { BookingStatus } from "../../generated/prisma/client.js";

const ALLOWED_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
    NOTSTARTED: ["PENDING", "CANCELLED"],
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: [],
    CANCELLED: [],
}

export class InvalidStateTransitionError extends Error {
    constructor(
        public readonly from: BookingStatus,
        public readonly to: BookingStatus
    ) {
        super(`Cannot transition booking from ${from} to ${to}`);
        this.name = "InvalidStateTransitionError";
    }
}

export function assertValidTransition(
    from: BookingStatus,
    to: BookingStatus
) {
    if (!ALLOWED_TRANSITIONS[from].includes(to)) {
        throw new InvalidStateTransitionError(from, to);
    }
    return to;
}