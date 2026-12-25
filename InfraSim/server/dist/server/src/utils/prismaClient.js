import { PrismaClient } from '@prisma/client';
let prismaInstance = null;
let dbAvailable = false;
export async function initDatabase() {
    if (!process.env.DATABASE_URL) {
        dbAvailable = false;
        return false;
    }
    try {
        prismaInstance = new PrismaClient();
        await prismaInstance.$connect();
        dbAvailable = true;
        return true;
    }
    catch {
        dbAvailable = false;
        prismaInstance = null;
        return false;
    }
}
export function getPrisma() {
    return dbAvailable ? prismaInstance : null;
}
