function createRequestDeadline(req, res, timeoutMs, operation) {
  const controller = new AbortController();
  let timedOut = false;
  let clientDisconnected = false;

  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error(`${operation} timed out after ${timeoutMs}ms.`));
  }, timeoutMs);

  const abortOnDisconnect = () => {
    if (res.writableEnded || clientDisconnected) return;
    clientDisconnected = true;
    controller.abort(new Error('Client disconnected.'));
  };

  req.once('aborted', abortOnDisconnect);
  res.once('close', abortOnDisconnect);

  return {
    signal: controller.signal,
    get timedOut() {
      return timedOut;
    },
    get clientDisconnected() {
      return clientDisconnected;
    },
    cleanup() {
      clearTimeout(timeout);
      req.removeListener('aborted', abortOnDisconnect);
      res.removeListener('close', abortOnDisconnect);
    }
  };
}

module.exports = { createRequestDeadline };
