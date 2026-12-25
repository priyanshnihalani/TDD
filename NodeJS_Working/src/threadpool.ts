// threadpool.js
import crypto from 'crypto'

console.log(`Node.js Process ID (PID): ${process.pid}`);

const startTime = Date.now();

function hashPassword(id:number) {
  crypto.pbkdf2('mySecretPassword', 'salt123', 100000, 64, 'sha512', () => {
    const duration = Date.now() - startTime;
    console.log(`Hash #${id} completed in: ${duration} ms`);
  });
}

console.log('--- Launching 8 password hashes ---');
hashPassword(1);
hashPassword(2);
hashPassword(3);
hashPassword(4);
hashPassword(5);
hashPassword(6);
hashPassword(7);
hashPassword(8);

// Keep the process alive for 30 seconds so we can inspect its threads:
setTimeout(() => {
  console.log('Done!');
}, 20000);