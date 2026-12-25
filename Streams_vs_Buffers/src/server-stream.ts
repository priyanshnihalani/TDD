import fs from 'node:fs';
import express from 'express';
const app = express();

app.get('/download', (req, res) => {

    const stream = fs.createReadStream('bigfile.txt');
    res.setHeader('Content-Type', 'text/plain');

    stream.pipe(res);

    stream.on('error', (err) => {
        console.error('Stream error:', err);
        if (!res.headersSent) res.status(500).send('Streaming error');
    });

});

app.listen(3001, () => {
    console.log('Stream Server listening on http://localhost:3001');
});