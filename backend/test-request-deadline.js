const assert = require('assert');
const { EventEmitter } = require('events');
const { createRequestDeadline } = require('./utils/requestDeadline');

function createRequestResponse() {
  return {
    req: new EventEmitter(),
    res: Object.assign(new EventEmitter(), { writableEnded: false })
  };
}

async function runTests() {
  const disconnected = createRequestResponse();
  const disconnectDeadline = createRequestDeadline(disconnected.req, disconnected.res, 1000, 'test request');
  disconnected.res.emit('close');
  assert.strictEqual(disconnectDeadline.clientDisconnected, true);
  assert.strictEqual(disconnectDeadline.signal.aborted, true);
  disconnectDeadline.cleanup();
  console.log('[PASS] client disconnect aborts the active request');

  const abortedRequest = createRequestResponse();
  const requestDeadline = createRequestDeadline(abortedRequest.req, abortedRequest.res, 1000, 'test request');
  abortedRequest.req.emit('aborted');
  assert.strictEqual(requestDeadline.clientDisconnected, true);
  assert.strictEqual(requestDeadline.signal.aborted, true);
  requestDeadline.cleanup();
  console.log('[PASS] aborted request body cancels the active operation');

  const completedResponse = createRequestResponse();
  completedResponse.res.writableEnded = true;
  const completedDeadline = createRequestDeadline(completedResponse.req, completedResponse.res, 1000, 'test request');
  completedResponse.res.emit('close');
  assert.strictEqual(completedDeadline.clientDisconnected, false);
  assert.strictEqual(completedDeadline.signal.aborted, false);
  completedDeadline.cleanup();
  console.log('[PASS] normal response close does not abort completed work');

  const timedOut = createRequestResponse();
  const timeoutDeadline = createRequestDeadline(timedOut.req, timedOut.res, 5, 'test request');
  await new Promise(resolve => setTimeout(resolve, 15));
  assert.strictEqual(timeoutDeadline.timedOut, true);
  assert.strictEqual(timeoutDeadline.signal.aborted, true);
  timeoutDeadline.cleanup();
  console.log('[PASS] operation timeout aborts the active request');

  console.log('SUMMARY: 4 / 4 request deadline tests passed');
}

runTests().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
