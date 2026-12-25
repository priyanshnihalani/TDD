import express from 'express'

const app = express();

function asyncWork(milliseconds: number) {
    return new Promise((resolve) => {
        setTimeout(resolve, milliseconds)
    })
}

app.get("/", async (req, res) => {
    const isHeavyRequest = Math.random() < 0.01;
    if (isHeavyRequest) {
        // We wait 100ms, BUT the Event Loop is completely free to handle other users!
        await asyncWork(100);
    }
    res.send("Hello From Node")
});

app.listen(3000, () => {
    console.log("Server listning at PORT 3000");
})