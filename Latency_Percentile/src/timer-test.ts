function parseUserToken() {
    const tokenString = '{"userId": 101, "role": "admin", "isActive": true}';
    return JSON.parse(tokenString);
}

const start1 = Date.now();
parseUserToken();
const timeTakenWithDate = Date.now() - start1;
console.log("1. Date.now() says:       ", timeTakenWithDate, "ms");

const start2 = process.hrtime.bigint();
parseUserToken();
const end2 = process.hrtime.bigint();

const timeTakenInMs = Number(end2 - start2) / 1_000_000;
console.log("2. process.hrtime says:   ", timeTakenInMs, "ms");