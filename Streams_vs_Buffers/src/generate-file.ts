// generate-file.js
import fs from 'fs'

console.log('Generating 20MB dummy file...');

const writeStream = fs.createWriteStream('bigfile.txt');
const chunk = 'A'.repeat(1024 * 64); // 64 KB chunk of text

// Write 64KB x 320 times = ~20 Megabytes
for (let i = 0; i < 320; i++) {
  writeStream.write(chunk);
}

writeStream.end(() => {
  const stats = fs.statSync('bigfile.txt');
  const sizeInMb = (stats.size / (1024 * 1024)).toFixed(2);
  console.log(`✅ Done! Created bigfile.txt (${sizeInMb} MB)`);
});