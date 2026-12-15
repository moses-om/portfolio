const { execFile } = require('child_process');

const ALLOWED_LOCAL_PORTS = new Set(['3001', '3002', '11434']);

function isLoopbackAddress(address) {
  return address === '127.0.0.1' ||
    address === '::1' ||
    address === '::ffff:127.0.0.1';
}

function isLocalLauncherEnabled({ nodeEnv = process.env.NODE_ENV, platform = process.platform, remoteAddress } = {}) {
  return nodeEnv !== 'production' &&
    platform === 'win32' &&
    isLoopbackAddress(remoteAddress);
}

function validateLocalLauncherUrl(value, backendPort) {
  if (typeof value !== 'string' || value.length > 2048) return null;

  let target;
  try {
    target = new URL(value);
  } catch (err) {
    return null;
  }

  const allowedPorts = new Set([...ALLOWED_LOCAL_PORTS, String(backendPort)]);
  if (
    target.protocol !== 'http:' ||
    !['localhost', '127.0.0.1'].includes(target.hostname) ||
    !allowedPorts.has(target.port) ||
    target.username ||
    target.password
  ) {
    return null;
  }

  return target.toString();
}

function openLocalUrl(url) {
  return new Promise((resolve, reject) => {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true }, (err) => {
      if (err) {
        reject(err);
        return;
      }
      resolve();
    });
  });
}

module.exports = {
  isLoopbackAddress,
  isLocalLauncherEnabled,
  validateLocalLauncherUrl,
  openLocalUrl
};
