import { Notification } from "./Notification.js";
import { Notification as NotificationRow } from "../generated/prisma/client.js";
export class QUEUE {

    constructor(private send: (jobId: number) => Promise<void>) { }

    private running = false;
    private sleep = (timer: number) => new Promise((resolve) => setTimeout(resolve, timer))

    async start() {
        this.running = true;
        while (this.running) {
            const record = await Notification.claimNext()
            if (!record) {
                await this.sleep(500);
                continue;
            }

            try {
                await this.send(record.id)
                await Notification.markSuccess(record.id)
            }
            catch (e) {
                await Notification.markFailed(record.id)
            }
        }
    }

    stop() {
        this.running = false;
    }
}