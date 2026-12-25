import express from 'express'


const app = express();

app.get("/", (req, res) => {
    res.send("Hello From Node")
});

app.listen(3000, () => {
    console.log("Server listning at PORT 3000");
})