import express from "express";
import { prisma } from "./db.js";
import { Notification } from "./Notification.js";
import { QUEUE } from "./Queue.js";

const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT ?? 3001);

const queue = new QUEUE(Notification.send);

app.post("/notifications", async (req, res) => {
    const { title, content, retryTimeout, idempotency } = req.body ?? {};

    if (typeof title !== "string" || !title.trim()) {
        res.status(400).json({ error: "title is required" });
        return;
    }

    if (typeof idempotency !== "string" || !idempotency.trim()) {
        res.status(400).json({ error: "idempotency is required" });
        return;
    }

    const parsedRetryTimeout = retryTimeout ? new Date(retryTimeout) : new Date();
    if (Number.isNaN(parsedRetryTimeout.getTime())) {
        res.status(400).json({ error: "retryTimeout must be a valid date" });
        return;
    }

    try {
        const notification = await Notification.create(
            title.trim(),
            typeof content === "string" ? content : "",
            parsedRetryTimeout,
            idempotency.trim(),
            "EMAIL"
        );
        res.status(202).json(notification);
    } catch (err) {
        console.error("[POST /notifications] failed:", err);
        res.status(500).json({ error: "Internal server error" });
    }
});

app.get("/notifications/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: "Invalid notification id" });
        return;
    }

    try {
        const notification = await prisma.notification.findUnique({ where: { id } });
        if (!notification) {
            res.status(404).json({ error: "Notification not found" });
            return;
        }
        res.status(200).json(notification);
    } catch (err) {
        console.error("[GET /notifications/:id] failed:", err);
        res.status(500).json({ error: "Internal server error" });
    }
});

app.get("/dlq", async (_req, res) => {
    try {
        const failed = await prisma.notification.findMany({
            where: { status: "FAILED" },
            orderBy: { updatedAt: "desc" },
        });
        res.status(200).json(failed);
    } catch (err) {
        console.error("[GET /dlq] failed:", err);
        res.status(500).json({ error: "Internal server error" });
    }
});

queue.start().catch((err) => {
    console.error("[Worker] stopped unexpectedly:", err);
});

const server = app.listen(PORT, () => {
    console.log(`Server started at http://localhost:${PORT}`);
});

async function shutdown() {
    queue.stop();
    server.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
    });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
