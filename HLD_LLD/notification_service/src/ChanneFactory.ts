import { ChannelStrategy, EmailStrategy, PushStrategy, SMSStrategy } from "./ChannelStrategy.js";

type ChannelType = 'EMAIL' | 'SMS' | 'PUSH';

export class ChannelFactory {
    private static selectChannel: Record<ChannelType, ChannelStrategy> = {
        EMAIL: new EmailStrategy(),
        SMS: new SMSStrategy(),
        PUSH: new PushStrategy(),
    };

    private static isChannelType(value: string): value is ChannelType {
        return value in this.selectChannel;
    }

    static select(channel: ChannelType): ChannelStrategy | undefined {
        if (!this.isChannelType(channel)) return undefined
        return this.selectChannel[channel]
    }
}