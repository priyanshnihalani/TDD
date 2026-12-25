import { Channel } from "../generated/prisma/enums.js";
import { ChannelFactory } from "./ChanneFactory.js";
import { prisma } from "./db.js";

export class Notification {

    static async claimNext() {
        return await prisma.$transaction(async (tx) => {

            const notification = await tx.$queryRaw<{ id: number }[]>`
            SELECT *
            FROM "Notification"
            WHERE status = 'NOT_STARTED'::"Status"
            OR (status = 'RETRYING'::"Status" AND "nextRetryAt" <= ${new Date()})
            ORDER BY "createdAt" ASC
            LIMIT 1
            FOR UPDATE SKIP LOCKED
            `;

            const row = notification[0];
            if (!row) return null;
            return tx.notification.update({ where: { id: row?.id }, data: { status: 'PROGRESSING', currentAttempt: { increment: 1 }, updatedAt: new Date() } })
        })
    }

    static async create(title: string, content: string, retryTimeout: Date, idempotency: string, channel: Channel = 'EMAIL') {
        try {
            const notification = await prisma.notification.create({
                data: {
                    title,
                    content,
                    retryTimeout: retryTimeout,
                    idempotency: idempotency,
                    channel
                }
            })
            return notification
        }
        catch (e) {
            if ((e as { code?: string })?.code === "P2002") {
                return await prisma.notification.findUnique({ where: { idempotency } });
            }
            throw e;
        }
    }

    static async send(jobId: number) {
        const row = await prisma.notification.findUnique({ where: { id: jobId } });
        if (!row) {
            throw new Error(`Notification ${jobId} not found`);
        }

        if (row.title.toUpperCase().includes("FAIL")) {
            throw new Error(`Simulated delivery failure for notification #${jobId}`);
        }

        if (row.retryTimeout === null) {
            throw new Error(`Notification ${jobId} has no retry timeout`);
        }

        await ChannelFactory.select(row.channel)?.send(row)
        console.log(`[Worker] Sent notification #${jobId}: "${row.title}"`);
    }

    static async markFailed(id: number) {
        const notification = await prisma.notification.findFirstOrThrow({ where: { id: id } })
        if (notification.status !== 'PROGRESSING') return;

        if (notification.currentAttempt >= notification.maxAttempt) {
            return await prisma.notification.update({
                where: { id },
                data: {
                    status: 'FAILED',
                    nextRetryAt: null,
                },
            });
        }

        await prisma.notification.update({
            where: { id },
            data: {
                status: 'RETRYING',
                nextRetryAt: new Date(new Date().getTime() + 2 ** notification.currentAttempt * 60 * 1000),
            },
        });
    }

    static async markSuccess(id: number) {

        const notification = await prisma.notification.findFirstOrThrow({ where: { id: id } })
        if (notification.currentAttempt > notification.maxAttempt) {
            return await prisma.notification.update({
                where: { id },
                data: {
                    status: 'FAILED',
                    currentAttempt: notification.currentAttempt,
                    nextRetryAt: null,
                },
            });
        }

        if (notification.status !== 'PROGRESSING') return;

        else {

            await prisma.notification.update({
                where: { id },
                data: {
                    status: 'SUCCEEDED',
                    currentAttempt: notification.currentAttempt,
                    nextRetryAt: null,
                },
            });
        }
    }
}

