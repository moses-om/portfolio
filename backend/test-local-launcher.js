const assert = require('assert');
const {
  isLoopbackAddress,
  isLocalLauncherEnabled,
  validateLocalLauncherUrl
} = require('./utils/localLauncher');

assert.strictEqual(isLoopbackAddress('127.0.0.1'), true);
assert.strictEqual(isLoopbackAddress('::1'), true);
assert.strictEqual(isLoopbackAddress('::ffff:127.0.0.1'), true);
assert.strictEqual(isLoopbackAddress('192.168.1.10'), false);

assert.strictEqual(isLocalLauncherEnabled({
  nodeEnv: 'development',
  platform: 'win32',
  remoteAddress: '127.0.0.1'
}), true);
assert.strictEqual(isLocalLauncherEnabled({
  nodeEnv: 'production',
  platform: 'win32',
  remoteAddress: '127.0.0.1'
}), false);
assert.strictEqual(isLocalLauncherEnabled({
  nodeEnv: 'development',
  platform: 'win32',
  remoteAddress: '192.168.1.10'
}), false);
assert.strictEqual(isLocalLauncherEnabled({
  nodeEnv: 'development',
  platform: 'linux',
  remoteAddress: '127.0.0.1'
}), false);

assert.strictEqual(validateLocalLauncherUrl('http://localhost:3001/admin/', '3001'), 'http://localhost:3001/admin/');
assert.strictEqual(validateLocalLauncherUrl('http://127.0.0.1:11434/', '3001'), 'http://127.0.0.1:11434/');
assert.strictEqual(validateLocalLauncherUrl('http://localhost:3001.evil.example/', '3001'), null);
assert.strictEqual(validateLocalLauncherUrl('http://localhost.evil.example:3001/', '3001'), null);
assert.strictEqual(validateLocalLauncherUrl('https://localhost:3001/', '3001'), null);
assert.strictEqual(validateLocalLauncherUrl('http://localhost:9999/', '3001'), null);
assert.strictEqual(validateLocalLauncherUrl('http://user@localhost:3001/', '3001'), null);
assert.strictEqual(validateLocalLauncherUrl('not a URL', '3001'), null);

console.log('SUMMARY: 16 / 16 local launcher validation tests passed');
