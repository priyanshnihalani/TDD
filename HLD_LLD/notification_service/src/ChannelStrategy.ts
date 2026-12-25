import type { Notification } from "../generated/prisma/client.js";

export interface ChannelStrategy {
    send(notification: Notification): Promise<void>;
}

export class EmailStrategy implements ChannelStrategy {
    async send(notification: Notification): Promise<void> {
        console.log("Email Strategy", notification.id, notification.title);
    }
}

export class SMSStrategy implements ChannelStrategy {
    async send(notification: Notification): Promise<void> {
        console.log("SMS Strategy", notification.id, notification.title);
    }
}

export class PushStrategy implements ChannelStrategy {
    async send(notification: Notification): Promise<void> {
        console.log("Push Strategy", notification.id, notification.title);
    }
}