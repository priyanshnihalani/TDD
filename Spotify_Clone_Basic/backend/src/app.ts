import express from 'express'
import cors from 'cors';
import fs from 'fs';
import path from 'path';

const app = express();
app.use(cors());

const songpath = path.resolve(import.meta.dirname, '../jashn_e_bahara_instr.mp3');

app.get('/song', (req, res) => {
    const stat = fs.statSync(songpath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
        const [start, end] = range.replace("bytes=", '').split("-");
        const startRange = parseInt(start ?? "0", 10)
        const endRange = end ? parseInt(end, 10) : fileSize - 1;

        if (startRange >= fileSize || endRange >= fileSize) {
            return res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
        }

        res.writeHead(206, {
            'Content-Range': `bytes ${startRange}-${endRange}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': endRange - startRange + 1,
            'Content-Type': 'audio/mpeg',
        });

        const stream = fs.createReadStream(songpath, {
            start: startRange,
            end: endRange,
            highWaterMark: 8 * 1024,
        }).pipe(res);

        stream.on('error', (err) => {
            console.error(err);
            if (!res.headersSent) res.status(500).send('Error reading file');
        });
    }
    else {
        res.writeHead(200, {
            'Accept-Ranges': 'bytes',
            'Content-Length': fileSize,
            'Content-Type': 'audio/mpeg',
        });
        fs.createReadStream(songpath, { highWaterMark: 8 * 1024 }).pipe(res)
    }
})


app.listen(3001, () => {
    console.log("Server listining at port 3001");
});