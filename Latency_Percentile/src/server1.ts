import express from 'express'

function blockCpu(milliseconds: number) {
    const target = Date.now() + milliseconds;
    while (Date.now() < target) {
        // Synchronously eating CPU cycles, freezing the Event Loop!
    }
}

const app = express();

app.get("/", (req, res) => {
    const isHeavyRequest = Math.random() < 0.01;
    if (isHeavyRequest) {
        blockCpu(100); 
    }
    res.send("Hello From Node")
});

app.listen(3000, () => {
    console.log("Server listning at PORT 3000");
})