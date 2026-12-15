const { spawnSync } = require('child_process');
const path = require('path');

const testFiles = [
  'test-chat-request.js',
  'test-local-launcher.js',
  'test-rate-limiter.js',
  'test-request-deadline.js',
  'test-candidate-store.js',
  'test-candidate-retrieval.js'
];
let failed = false;

for (const testFile of testFiles) {
  console.log(`\n[MIRA unit tests] ${testFile}`);
  const result = spawnSync(process.execPath, [path.join(__dirname, testFile)], {
    cwd: __dirname,
    stdio: 'inherit'
  });

  if (result.error) {
    console.error(`[FAIL] Could not start ${testFile}: ${result.error.message}`);
    failed = true;
    process.exitCode = 1;
    break;
  }
  if (result.status !== 0) {
    console.error(`[FAIL] ${testFile} exited with status ${result.status}.`);
    failed = true;
    process.exitCode = 1;
    break;
  }
}

if (!failed) {
  console.log('\n[MIRA unit tests] All selected suites passed.');
}
