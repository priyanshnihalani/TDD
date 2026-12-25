import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './test',
    use: {
        baseURL: "http://localhost:3000",
        headless: true
    },

    projects: [{
        name: 'chromium',
        use: { ...devices['Desktop Chrome'] }
    }],

    webServer: {
        command: 'npx tsx src/server.ts',
        url: 'http://localhost:3000',
        reuseExistingServer: true,
    }
})