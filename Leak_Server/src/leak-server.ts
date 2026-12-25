// import express from 'express';
// const app = express();

// const leakyUserSessions = [];

// app.get('/user', (req, res) => {

//     const session = {
//         sessionId: Math.random().toString(36).substring(7),
//         timestamp: new Date(),
//         payload: Buffer.alloc(1024 * 1024, 'X'),
//     };

//     leakyUserSessions.push(session);
//     const memoryMb = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);
//     res.json({
//         message: 'Session stored',
//         totalSessionsInCache: leakyUserSessions.length,
//         currentHeapUsed: `${memoryMb} MB`,
//     });
// })

// app.listen(3001, () => {
//     console.log('Leaky Server listening on http://localhost:3001');
//     console.log('Debugger listening for Chrome DevTools connection...');
// });


import express from 'express';

const app = express();

const MAX_SESSIONS = 10;
const safeUserSessions: any[] = [];

app.get('/user', (req, res) => {
    const session = {
        sessionId: Math.random().toString(36).substring(7),
        timestamp: new Date(),
        payload: Buffer.alloc(1024 * 1024, 'X'), 
    };

    if (safeUserSessions.length >= MAX_SESSIONS) {
        safeUserSessions.shift(); 
    }

    safeUserSessions.push(session);

    const memoryMb = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);
    res.json({
        message: 'Session stored safely',
        totalSessionsInCache: safeUserSessions.length,
        currentHeapUsed: `${memoryMb} MB`,
    });
});

app.listen(3001, () => {
    console.log('Fixed Server listening on http://localhost:3001');
});