import { describe, it, beforeEach } from 'node:test'
import assert from "node:assert"
import { UrlShortnerService } from '../service/urlShortnerservice.js'
import { InMemoryUrlRepository } from '../repository/urlRepository.js'

describe("URL_SHORTNER", () => {
    const longUrl = "https://google.com"
    let urlShortner: UrlShortnerService;

    beforeEach(() => {
        urlShortner = new UrlShortnerService(new InMemoryUrlRepository());
    })

    it("shorten_url", async () => {
        const shortCode = await urlShortner.shorten(longUrl)
        assert.ok(shortCode.length > 0)

        const resolved = await urlShortner.resolve(shortCode);
        assert.equal(resolved, "https://google.com");

        const stats = await urlShortner.getStats(shortCode);
        assert.equal(stats.clicks, 1);
    })

    it("duplicate-alias", async () => {
        const shortCode = await urlShortner.shorten(longUrl, "my-link")
        assert.ok(shortCode.length > 0)

        await assert.rejects(() => urlShortner.shorten(longUrl, "my-link"), {message: "The code already exists!"})
    })

    it("invalid-url", async () => {
        await assert.rejects(() => urlShortner.shorten("i-am-url"), {message: "Something Went Wrong!"})
    })

    it("expired-url", async () => {
        const code = await urlShortner.shorten(longUrl, undefined, -1);
        await assert.rejects(() => urlShortner.resolve(code), {message: "Short URL expired"})
    })

    it("unkown-code", async () => {
        await assert.rejects(() => urlShortner.resolve("unknown-code"), {message: "Short URL not found"})
    })
})