import type { IUrlRepository, UrlRecord } from "./urlRepository.js";
import type { Redis } from 'ioredis'

export class CachedUrlRepository implements IUrlRepository {
    constructor(
        private readonly innerRepo: IUrlRepository,
        private readonly redis: Redis,
        private readonly ttlSeconds = 300
    ) { }

    nextId(): Promise<number> {
        return this.innerRepo.nextId()
    }

    async save(record: UrlRecord) {
        await this.innerRepo.save(record);
    }

    async incrementClicks(shortCode: string) {
        await this.innerRepo.incrementClicks(shortCode);
    }

    async findByCode(shortCode: string): Promise<UrlRecord | null> {
        const cached = await this.redis.get(`url:${shortCode}`);
        if (cached) {
            const data = JSON.parse(cached)
            return { ...data, createdAt: new Date(data.createdAt), expiersAt: data.expiersAt ? new Date(data.expiersAt) : null }
        }
        else {
            const record = await this.innerRepo.findByCode(shortCode);
            if (record) {
                await this.redis.set(
                    `url:${shortCode}`,
                    JSON.stringify(record),
                    "EX",
                    this.ttlSeconds
                );
                return record;
            }
            return null
        }
    }
}