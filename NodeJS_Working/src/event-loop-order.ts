// event-loop-order.js

console.log('1. [Sync] Pilot & Crew boarding');

setTimeout(() => {
  console.log('2. [Timer] setTimeout(0ms)');
}, 0);

setImmediate(() => {
  console.log('3. [Check] setImmediate()');
});

Promise.resolve().then(() => {
  console.log('4. [Microtask: Promise] Gold VIP');
});

process.nextTick(() => {
  console.log('5. [Microtask: nextTick] Ultra-VIP');
});

console.log('6. [Sync] Pilot & Crew finished boarding');