export interface UrlRecord {
    shortCode: string,
    longUrl: string,
    clicks: number,
    createdAt: Date
    expiersAt: Date | null
}

export interface IUrlRepository {
    nextId(): Promise<number>
    save(record: UrlRecord): Promise<void>
    findByCode(shortCode: string): Promise<UrlRecord | null>
    incrementClicks(shortCode: string): Promise<void>
}

export class InMemoryUrlRepository implements IUrlRepository {
    private store = new Map<string, UrlRecord>()
    private counter = 100000;
    async save(record: UrlRecord): Promise<void> {
        if (this.store.has(record.shortCode)) {
            throw new Error("The code already exists!")
        }

        this.store.set(record.shortCode, record)
    }

    async nextId(): Promise<number> {
        return this.counter++
    }

    async findByCode(shortCode: string): Promise<UrlRecord | null> {
        
        const record = this.store.get(shortCode)
        if(record){
            return record
        }
        return null
    }

    async incrementClicks(shortCode: string): Promise<void> {
        const record = this.store.get(shortCode)
        if(!record){
            throw new Error("The code doesn't exists!")
        }
        record.clicks++
        this.store.set(shortCode, record)
    }
}