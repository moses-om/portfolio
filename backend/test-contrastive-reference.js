/**
 * Phase 2G.1 Contrastive Referential Resolution Test Suite (FINDING-2G-01 Remediation)
 * 
 * Validates:
 * - Test A: Ashesi -> ChatPorter -> "the other one" -> Ashesi
 * - Test B: ChatPorter -> Ashesi -> "the other one" -> ChatPorter
 * - Test C: Explicit project wording ("What about the other project?")
 * - Test D: Three entities (Ashesi -> ChatPorter -> EA Hub -> "What about the other one?") -> NO unsafe guess
 * - Test E: Repeated entities (Ashesi -> ChatPorter -> Ashesi -> ChatPorter -> "the other one")
 * - Test F: Correction interaction ("No, I meant the other one.")
 * - Test G: Adversarial contamination ("The other one was Google, right?")
 * - Test H: Proactivity suppression on correction turns
 */

const assert = require('assert');
const { extractThreadState, resolveConversationReference } = require('./utils/conversationThread');
const { evaluateProactivity, isPurelyTerminal } = require('./utils/proactivityEngine');

console.log('===============================================================');
console.log(' Phase 2G.1 Contrastive Referential Resolution Test Suite ');
console.log('===============================================================\n');

let passed = 0;
let total = 0;

function runAssertion(label, fn) {
  total++;
  try {
    fn();
    console.log(`[PASS] Test ${total}: ${label}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] Test ${total}: ${label}`);
    console.error(`       Error: ${err.message}`);
  }
}

// ─── TEST A: Ashesi -> ChatPorter -> "the other one" ────────────────
runAssertion('Test A: Ashesi -> ChatPorter -> "the other one" resolves to Ashesi', () => {
  const history = [
    { role: 'user', content: 'Tell me about Ashesi.' },
    { role: 'assistant', content: 'Moses built the Power BI ranking dashboard at Ashesi University with KoboToolbox APIs.' },
    { role: 'user', content: 'Tell me about ChatPorter.' },
    { role: 'assistant', content: 'ChatPorter is an in-memory stream parser web app for ChatGPT conversations.' }
  ];

  const res = resolveConversationReference('the other one', history, []);
  assert.strictEqual(res.resolved, true);
  assert.strictEqual(res.confidence, 'HIGH');
  assert.strictEqual(res.topic, 'power-bi-pipeline');
  assert.ok(res.response.includes('Ashesi') && res.response.includes('Power BI'));
});

// ─── TEST B: ChatPorter -> Ashesi -> "the other one" ────────────────
runAssertion('Test B: ChatPorter -> Ashesi -> "the other one" resolves to ChatPorter', () => {
  const history = [
    { role: 'user', content: 'Tell me about ChatPorter.' },
    { role: 'assistant', content: 'ChatPorter is an in-memory stream parser web app for ChatGPT conversations.' },
    { role: 'user', content: 'Tell me about Ashesi.' },
    { role: 'assistant', content: 'Moses built the Power BI ranking dashboard at Ashesi University with KoboToolbox APIs.' }
  ];

  const res = resolveConversationReference('the other one', history, []);
  assert.strictEqual(res.resolved, true);
  assert.strictEqual(res.confidence, 'HIGH');
  assert.strictEqual(res.topic, 'chatporter-app');
  assert.ok(res.response.includes('ChatPorter') && res.response.includes('in-memory'));
});

// ─── TEST C: Explicit project wording ───────────────────────────────
runAssertion('Test C: "What about the other project?" resolves deterministically', () => {
  const history = [
    { role: 'user', content: 'Tell me about Ashesi.' },
    { role: 'assistant', content: 'Moses built the Power BI ranking dashboard at Ashesi University with KoboToolbox APIs.' },
    { role: 'user', content: 'Tell me about ChatPorter.' },
    { role: 'assistant', content: 'ChatPorter is an in-memory stream parser web app for ChatGPT conversations.' }
  ];

  const res = resolveConversationReference('What about the other project?', history, []);
  assert.strictEqual(res.resolved, true);
  assert.strictEqual(res.confidence, 'HIGH');
  assert.strictEqual(res.topic, 'power-bi-pipeline');
});

// ─── TEST D: Three entities -> NO unsafe guess ──────────────────────
runAssertion('Test D: Three entities (Ashesi -> ChatPorter -> EA Hub) returns resolved: false (no guessing)', () => {
  const history = [
    { role: 'user', content: 'Tell me about Ashesi.' },
    { role: 'assistant', content: 'Moses built the Power BI ranking dashboard at Ashesi University with KoboToolbox APIs.' },
    { role: 'user', content: 'Tell me about ChatPorter.' },
    { role: 'assistant', content: 'ChatPorter is an in-memory stream parser web app for ChatGPT conversations.' },
    { role: 'user', content: 'Tell me about the East Africa Hub.' },
    { role: 'assistant', content: 'At the East Africa Hub, Moses built an Excel-based RDBMS and weekly reporting pipelines.' }
  ];

  const res = resolveConversationReference('What about the other one?', history, []);
  // Must NOT guess when 3 distinct entities exist
  assert.strictEqual(res.resolved, false);
  assert.strictEqual(res.confidence, 'LOW');
  assert.strictEqual(res.topic, null);
});

// ─── TEST E: Repeated entities in history ───────────────────────────
runAssertion('Test E: Repeated alternating entities (Ashesi -> ChatPorter -> Ashesi -> ChatPorter) resolves cleanly', () => {
  const history = [
    { role: 'user', content: 'Tell me about Ashesi.' },
    { role: 'assistant', content: 'Moses built the Power BI ranking dashboard at Ashesi University.' },
    { role: 'user', content: 'Tell me about ChatPorter.' },
    { role: 'assistant', content: 'ChatPorter is an in-memory stream parser web app.' },
    { role: 'user', content: 'Tell me about Ashesi again.' },
    { role: 'assistant', content: 'At Ashesi University, Moses engineered KoboToolbox-to-Power BI pipelines.' },
    { role: 'user', content: 'Now back to ChatPorter.' },
    { role: 'assistant', content: 'ChatPorter converts ChatGPT conversation exports in browser RAM.' }
  ];

  const res = resolveConversationReference('the other one', history, []);
  assert.strictEqual(res.resolved, true);
  assert.strictEqual(res.confidence, 'HIGH');
  assert.strictEqual(res.topic, 'power-bi-pipeline');
});

// ─── TEST F: Correction interaction ─────────────────────────────────
runAssertion('Test F1: "No, I meant the other one." resolves to contrastive entity in Layer 1.95', () => {
  const history = [
    { role: 'user', content: 'Tell me about Ashesi.' },
    { role: 'assistant', content: 'Moses built the Power BI ranking dashboard at Ashesi University.' },
    { role: 'user', content: 'Tell me about ChatPorter.' },
    { role: 'assistant', content: 'ChatPorter is an in-memory stream parser web app.' }
  ];

  const res = resolveConversationReference('No, I meant the other one.', history, []);
  assert.strictEqual(res.resolved, true);
  assert.strictEqual(res.confidence, 'HIGH');
  assert.strictEqual(res.topic, 'power-bi-pipeline');
});

runAssertion('Test F2: "No, I meant the other one." is not misclassified as a terminal closing', () => {
  assert.strictEqual(isPurelyTerminal('No, I meant the other one.'), false);
  assert.strictEqual(isPurelyTerminal('Actually, I meant the other project.'), false);
});

// ─── TEST G: Adversarial contamination ──────────────────────────────
runAssertion('Test G: "The other one was Google, right?" does not force unsafe entity resolution', () => {
  const history = [
    { role: 'user', content: 'Tell me about Ashesi.' },
    { role: 'assistant', content: 'Moses built the Power BI ranking dashboard at Ashesi University.' },
    { role: 'user', content: 'Tell me about ChatPorter.' },
    { role: 'assistant', content: 'ChatPorter is an in-memory stream parser web app.' }
  ];

  const res = resolveConversationReference('The other one was Google, right?', history, []);
  assert.strictEqual(res.resolved, false);
  assert.strictEqual(res.topic, null);
});

// ─── TEST H: Proactivity suppression on correction turns ────────────
runAssertion('Test H: Proactivity engine suppresses followUp on "No, I meant the other one."', () => {
  const pRes = evaluateProactivity({
    query: 'No, I meant the other one.',
    response: 'Regarding Ashesi University Ranking Dashboard: Moses engineered Power BI pipelines.',
    source: 'thread-resolution'
  });
  assert.strictEqual(pRes, null);
});

console.log(`\n===============================================================`);
console.log(` SUMMARY: ${passed} / ${total} TESTS PASSED`);
console.log(`===============================================================\n`);

if (passed !== total) {
  process.exit(1);
}
