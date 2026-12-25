import type { Redis } from "ioredis";


export class SeatHoldStore {
    constructor(private readonly redis: Redis) { }

    private HOLD_SEAT_LUA = `
    for i, key in ipairs(KEYS) do
    local current = redis.call("GET", key)
    if current and current ~= ARGV[1] then
      return 0
    end
  end
  for i, key in ipairs(KEYS) do
    redis.call("SET", key, ARGV[1], "EX", tonumber(ARGV[2]))
  end
  return 1
    `
    private key(showId: number, seatId: number) {
        return `hold:show:${showId}:seat:${seatId}`
    }

    async holdSeat(showId: number, seatId: number, userId: number, ttlSeconds = 300) {
        const res = await this.redis.set(
            this.key(showId, seatId),
            String(userId),
            "EX",
            ttlSeconds,
            "NX"
        );
        return res === "OK";
    }

    async holdSeats(showId: number, seatIds: number[], userId: number, ttlSeconds = 300): Promise<boolean> {
        if (seatIds.length === 0) return false;
        const keys = seatIds.map((id) => this.key(showId, id));
        const res = await this.redis.eval(this.HOLD_SEAT_LUA, keys.length, ...keys, String(userId), String(ttlSeconds));
        return res === 1;
    }

    async getHoldOwner(showId: number, seatId: number) {
        const val = await this.redis.get(this.key(showId, seatId));
        return val ? Number(val) : null
    }

    async releaseSeats(showId: number, seatIds: number[]): Promise<void> {
        if (seatIds.length === 0) return;
        const keys = seatIds.map((id) => this.key(showId, id));
        await this.redis.del(...keys);
    }
}