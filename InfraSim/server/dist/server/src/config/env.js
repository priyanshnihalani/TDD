import dotenv from 'dotenv';
dotenv.config();
export const env = {
    port: Number(process.env.PORT ?? 4000),
    databaseUrl: process.env.DATABASE_URL ?? '',
    aiBaseUrl: process.env.AI_BASE_URL ?? 'https://api.openai.com/v1',
    aiApiKey: process.env.AI_API_KEY ?? '',
    aiModel: process.env.AI_MODEL ?? 'gpt-4o-mini',
};
