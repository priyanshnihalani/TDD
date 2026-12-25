import { encodedBase62 } from "../base62.js";
import type { IUrlRepository } from "../repository/urlRepository.js";

export class UrlShortnerService {
    constructor(private readonly repo: IUrlRepository) { }

    async shorten(longUrl: string, customAlias?: string, expiresInSeconds?: number) {
        try {
            new URL(longUrl)
        }
        catch (err) {
            throw new Error("Something Went Wrong!")
        }
        const shortCode = customAlias ?? encodedBase62(await this.repo.nextId())
        const record = { shortCode, longUrl: longUrl.toString(), clicks: 0, createdAt: new Date(), expiersAt: expiresInSeconds ? new Date(Date.now() + expiresInSeconds * 1000) : null }
        await this.repo.save(record)
        return shortCode;
    }

    async resolve(shortCode: string): Promise<string> {
        const record = await this.repo.findByCode(shortCode);
        if (!record) {
            throw new Error("Short URL not found")
        }
        if (record.expiersAt && record.expiersAt < new Date()) {
            throw new Error("Short URL expired");
        }

        await this.repo.incrementClicks(shortCode)
        return record.longUrl
    }

    async getStats(shortCode: string) {
        const record = await this.repo.findByCode(shortCode)
        if (!record) {
            throw new Error("Short URL not found")
        }
        return record;
    }
}