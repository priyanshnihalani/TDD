console.log("1. Started script...")

setTimeout(() => {
    console.log('🎉 SUCCESS: The 1-second timer finally executed!');
    process.exit(0);
}, 1000)

function endlessVip() {
  process.nextTick(endlessVip);
}

endlessVip();
console.log('2. Script finished running synchronous code.');