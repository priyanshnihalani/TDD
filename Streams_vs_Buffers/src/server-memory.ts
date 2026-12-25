import fs from 'fs'
import express from 'express'
import path from 'node:path';

const app = express()

app.get('/download', (req, res) => {
    const filePath = path.join(import.meta.dirname, '../bigfile.txt');

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.status(500).send('Error reading file');
            return;
        }

        const memoryMb = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);
        console.log(`[RAM Used: ${memoryMb} MB] Served 20MB buffer`);

        res.send(data);
    })
})

app.listen(3001, () => {
    console.log("Server start at http://localhost:3001")
})