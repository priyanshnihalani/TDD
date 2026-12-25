import { describe, it, beforeEach, after } from 'node:test'
import assert from "node:assert"
import { UrlShortnerService } from '../service/urlShortnerservice.js'
import { CachedUrlRepository } from '../repository/cachedUrlRepository.js'
import { Redis } from 'ioredis'
import { InMemoryUrlRepository, type IUrlRepository } from "../repository/urlRepository.js";

describe("URL_SHORTNER", () => {

    let redis: Redis
    redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379")
    let urlShortner: UrlShortnerService;
    let cacheRepository: IUrlRepository

    beforeEach(
        async () => {
            urlShortner = new UrlShortnerService(cacheRepository = new CachedUrlRepository(new InMemoryUrlRepository(), redis));
            await redis.flushdb();
        }
    );


    it("Cache Miss populates Redis", async () => {
        const code = await urlShortner.shorten("https://google.com")
        assert.equal(await redis.get(`url:${code}`), null)

        await urlShortner.resolve(code);
        assert.notEqual(await redis.get(`url:${code}`), null)
    })

    it("Cache Hit skips innerRepo", async () => {
        await redis.set("url:hot", JSON.stringify({ shortCode: "hot", longUrl: "https://example.com", clicks: 0, createdAt: new Date(), expiersAt: null }), "EX", 60);
        const found = await cacheRepository.findByCode("hot");

        assert.equal(found?.longUrl,"https://example.com")
    })

    after(async () => { await redis.quit(); });
})