import express from 'express';
const app = express();

function authenticateRequest() {
    let sum = 0;
    for (let i = 0; i < 500; i++) sum += i;
    return true;
}

function fetchProducts() {
    const products = [];
    for (let i = 0; i < 5000; i++) {
        products.push(`Product item number ${i} - Electronics`);
    }
    return products;
}

// ✅ THE FIXED CODE: Clean single-pass filter
function applySearchFilter(products: string[]) {
    return products.filter((item) => item.includes('Electronics'));
}

function formatResponse(data:any) {
    return { count: data.length, status: 'success' };
}
app.get('/search', (req, res) => {
    authenticateRequest();
    const products = fetchProducts();
    const filtered = applySearchFilter(products);
    const response = formatResponse(filtered);
    res.json(response);
});

setTimeout(() => {
    console.log('\n--- 15s elapsed: Done! Flushing CPU profile to disk! ---');
    process.exit(0);
}, 15000);

app.listen(3001, () => {
    console.log('Profile Server listening on http://localhost:3001');
});
