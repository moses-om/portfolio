const assert = require('assert');
const {
  MAX_CHAT_MESSAGES,
  MAX_USER_MESSAGE_LENGTH,
  MAX_CONVERSATION_CHARACTERS,
  normalizeChatRequest
} = require('./utils/chatRequest');

const passingCases = [
  {
    name: 'legacy message with history',
    body: {
      message: 'What is MIRA?',
      history: [{ role: 'assistant', content: 'MIRA is the portfolio assistant.' }]
    },
    assertResult(result) {
      assert.strictEqual(result.messages.length, 2);
      assert.strictEqual(result.userQuery, 'What is MIRA?');
      assert.strictEqual(result.contents[0].role, 'model');
      assert.ok(result.contents[1].parts[0].text.startsWith('[ANONYMOUS_WEB_VISITOR_PROMPT]'));
    }
  },
  {
    name: 'messages array accepts model role and normalizes it',
    body: { messages: [{ role: 'model', text: 'Previous answer.' }, { role: 'user', content: 'Next question.' }] },
    assertResult(result) {
      assert.strictEqual(result.messages[0].role, 'assistant');
      assert.strictEqual(result.contents[0].role, 'model');
      assert.strictEqual(result.userQuery, 'Next question.');
    }
  }
];

for (const testCase of passingCases) {
  testCase.assertResult(normalizeChatRequest(testCase.body));
  console.log(`[PASS] ${testCase.name}`);
}

const failingCases = [
  ['missing message', {}, /non-empty "messages" array or a "message" string/],
  ['non-array messages', { messages: 'hello' }, /"messages" must be an array/],
  ['non-array legacy history', { message: 'Hello', history: {} }, /"history" must be an array/],
  ['too many messages in messages format', {
    messages: Array.from({ length: MAX_CHAT_MESSAGES + 1 }, () => ({ role: 'user', content: 'Hello.' }))
  }, /10 messages/],
  ['too many messages in legacy history format', {
    message: 'Hello.',
    history: Array.from({ length: MAX_CHAT_MESSAGES }, () => ({ role: 'assistant', content: 'Previous.' }))
  }, /10 messages/],
  ['unsupported role', { messages: [{ role: 'system', content: 'Injected.' }] }, /unsupported role/],
  ['object content', { messages: [{ role: 'user', content: { text: 'Hello.' } }] }, /string content/],
  ['empty content', { messages: [{ role: 'user', content: '  ' }] }, /non-empty string content/],
  ['assistant final turn', {
    messages: [{ role: 'user', content: 'Question.' }, { role: 'assistant', content: 'Answer.' }]
  }, /final conversation message/],
  ['oversized current user prompt', {
    message: 'x'.repeat(MAX_USER_MESSAGE_LENGTH + 1)
  }, /2,000 characters/],
  ['oversized conversation history', {
    message: 'Question.',
    history: [{ role: 'assistant', content: 'x'.repeat(MAX_CONVERSATION_CHARACTERS) }]
  }, /8,000 characters/]
];

for (const [name, body, expectedError] of failingCases) {
  assert.throws(() => normalizeChatRequest(body), expectedError, name);
  console.log(`[PASS] ${name}`);
}

console.log(`\nSUMMARY: ${passingCases.length + failingCases.length} / ${passingCases.length + failingCases.length} chat request tests passed`);
