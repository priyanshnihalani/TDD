import express from 'express'


const app = express();

function callDownstreamService(serviceName: string) {
    return new Promise((resolve) => {
        // Each service has a 1% chance of a slow 200ms latency spike
        const hasSpike = Math.random() < 0.01;
        const latency = hasSpike ? 200 : 2; // 200ms spike or normal 2ms

        if (serviceName === 'RecommendationsAPI') {
            setTimeout(() => {
                resolve({ service: serviceName, data: 'slow-recommendations', duration: 3000 });
            }, 3000);
            return;
        }

        setTimeout(() => {
            resolve({ service: serviceName, data: 'ok', duration: latency });
        }, latency);
    });
}

function withTimeout(promise: Promise<any>, timeoutMs: number, fallbackValue: any) {
    const timer = new Promise((resolve) => {
        setTimeout(() => {
            resolve(fallbackValue);
        }, timeoutMs);
    });
    return Promise.race([promise, timer]);
}

app.get("/", async (req, res) => {

    const [user, orders, wallet, notifications, recommendations] = await Promise.all([
        callDownstreamService('UserDB'),
        callDownstreamService('OrdersDB'),
        callDownstreamService('WalletCache'),
        callDownstreamService('NotificationsDB'),
        // callDownstreamService('RecommendationsAPI'),
        withTimeout(
            callDownstreamService('RecommendationsAPI'),
            50, // Max 50ms allowed!
            { service: 'RecommendationsAPI', data: 'fallback/empty', duration: 50 }
        ),
    ]);

    res.json(JSON.stringify({
        status: 'success',
        data: { user, orders, wallet, notifications, recommendations }
    }));
});

app.listen(3001, () => {
    console.log("Server listning at PORT 3001");
})