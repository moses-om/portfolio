/**
 * MIRA Intelligence — Phase 2C.2 Single Source of Truth & Grounding Integrity Test Suite
 */

const assert = require('assert');
const portfolioData = require('./data/portfolio');
const {
  TOPIC_KNOWLEDGE,
  buildTopicKnowledge,
  extractThreadState,
  resolveConversationReference
} = require('./utils/conversationThread');
const { evaluateProactivity, isPurelyTerminal } = require('./utils/proactivityEngine');

console.log('====================================================');
console.log(' MIRA Phase 2C.2 Single Source of Truth Grounding Tests ');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`[PASS] Test ${totalTests}: ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`[FAIL] Test ${totalTests}: ${name}`);
    console.error(`       Error: ${err.message}`);
  }
}

// ─── TEST A: Single Source of Truth ──────────────────────────────────────────
runTest('Test A: Deterministic responses obtain facts from portfolio.js', () => {
  const history = [
    { role: 'user', content: 'Tell me about the Power BI pipeline.' },
    { role: 'assistant', content: 'Moses built an automated analytics pipeline connecting KoboToolbox REST APIs directly to Power BI.' }
  ];
  const res = resolveConversationReference('Go deeper on that.', history, []);

  assert.strictEqual(res.resolved, true);
  assert.strictEqual(res.confidence, 'HIGH');
  assert.strictEqual(res.topic, 'power-bi-pipeline');

  const ashesiExp = portfolioData.workExperience.find(w => w.organization.includes('Ashesi'));
  const ashesiProj = portfolioData.projects.find(p => p.id === 'ashesi');

  assert.ok(res.response.includes(ashesiExp.organization), 'Must contain authoritative organization name');
  assert.ok(res.response.includes('KoboToolbox'), 'Must contain authoritative tool');
  assert.ok(res.response.includes('RANKX'), 'Must contain authoritative DAX measure');
});

// ─── TEST B: Mutation Reflection (In-Memory Fixture Test) ─────────────────────
runTest('Test B: In-memory mutation of portfolio.js reflects in derived thread knowledge', () => {
  // Deep copy portfolioData fixture
  const customFixture = structuredClone(portfolioData);
  
  // Mutate an authoritative field
  customFixture.workExperience[0].organization = 'Test Innovative Institute · The Education Collaborative';
  customFixture.workExperience[0].role = 'Lead Analytics Architect & BI Consultant';

  const history = [
    { role: 'user', content: 'Tell me about his work at Test Innovative Institute.' },
    { role: 'assistant', content: 'Moses built an automated KoboToolbox-to-Power BI ranking system at Test Innovative Institute.' }
  ];

  // Resolve against the mutated fixture
  const res = resolveConversationReference('Go deeper on that.', history, [], customFixture);

  assert.strictEqual(res.resolved, true);
  assert.ok(res.response.includes('Test Innovative Institute'), 'Must reflect the mutated organization without modifying conversationThread.js');
  
  // Verify derived knowledge mapping directly
  const derivedKnowledge = buildTopicKnowledge(customFixture);
  assert.strictEqual(derivedKnowledge['power-bi-pipeline'].organization, 'Test Innovative Institute · The Education Collaborative');
  assert.strictEqual(derivedKnowledge['power-bi-pipeline'].role, 'Lead Analytics Architect & BI Consultant');
});

// ─── TEST C: No Stale Numeric Claims ─────────────────────────────────────────
runTest('Test C: Numeric claims (50%, 303ms, 4,551ms, 98.69%, ~80%, 100%) trace to portfolio.js', () => {
  // 1. DPOE paper claims: 50% API reduction, 303ms vs 4,551ms, 98.69% pass rate, $0.00 budget
  const dpoePaper = portfolioData.research.find(r => r.id === 'dpoe-paper');
  assert.ok(dpoePaper.summary.includes('50% reduction in generative API calls'));
  assert.ok(dpoePaper.summary.includes('303 ms vs 4,551 ms'));
  assert.ok(dpoePaper.summary.includes('98.69% pass rate'));
  assert.ok(dpoePaper.summary.includes('$0.00 budget'));

  // 2. EA Hub turnaround: ~80%
  const eaExp = portfolioData.workExperience.find(w => w.highlights.some(h => h.includes('~80%')));
  assert.ok(eaExp, 'EA Hub ~80% claim must exist in workExperience');

  // 3. Ashesi 100% API automation claim
  const ashesiProj = portfolioData.projects.find(p => p.id === 'ashesi');
  assert.ok(ashesiProj.impact.some(i => i.includes('100% API automation')));

  // 4. Kepler paper: 587 student records
  const keplerPaper = portfolioData.research.find(r => r.id === 'kepler-paper');
  assert.ok(keplerPaper.summary.includes('587 student records'));
});

// ─── TEST D: Chronology Derived from portfolio.js ────────────────────────────
runTest('Test D: "What did he do before that?" follows chronology in portfolioData.workExperience', () => {
  const history1 = [
    { role: 'user', content: 'Tell me about Ashesi.' },
    { role: 'assistant', content: 'At Ashesi University, Moses engineered a live ranking dashboard with KoboToolbox integration.' }
  ];
  const res1 = resolveConversationReference('What did he do before that?', history1, []);
  assert.strictEqual(res1.resolved, true);
  assert.strictEqual(res1.topic, 'ea-hub-analytics');
  assert.ok(res1.response.includes('East Africa Hub'));

  const history2 = [
    { role: 'user', content: 'Tell me about the East Africa Hub.' },
    { role: 'assistant', content: 'At The Education Collaborative East Africa Hub, Moses organized data in an Excel RDBMS.' }
  ];
  const res2 = resolveConversationReference('What did he do before that?', history2, []);
  assert.strictEqual(res2.resolved, true);
  assert.strictEqual(res2.topic, 'kepler-education');
  assert.ok(res2.response.includes('Kepler College') || res2.response.includes('ITEME'));
});

// ─── TEST E: Existing Phase 2C Regression Preservation ──────────────────────
runTest('Test E: All Phase 2C referential and guardrail behaviors preserved', () => {
  // 1. Architecture reference
  const archHistory = [
    { role: 'user', content: 'Tell me about MIRA architecture.' },
    { role: 'assistant', content: 'Moses designed MIRA around a 4-tier zero-cost architecture.' }
  ];
  const archRes = resolveConversationReference('How does that work?', archHistory, []);
  assert.strictEqual(archRes.resolved, true);
  assert.strictEqual(archRes.topic, 'dpoe-research');

  // 2. Ungrounded query safety
  const ungroundedHistory = [
    { role: 'user', content: 'Tell me about his AWS experience.' },
    { role: 'assistant', content: 'Moses does not have AWS experience.' }
  ];
  const ungroundedRes = resolveConversationReference('Go deeper on that.', ungroundedHistory, []);
  assert.strictEqual(ungroundedRes.resolved, false);

  // 3. Pure termination
  assert.strictEqual(isPurelyTerminal("That's all I needed."), true);
});

// ─── TEST F: Performance Benchmark ───────────────────────────────────────────
runTest('Test F: Dynamic initialization and referential lookup performance benchmark', () => {
  // Initialization Benchmark
  const initT0 = performance.now();
  const testKnowledge = buildTopicKnowledge(portfolioData);
  const initTime = performance.now() - initT0;
  console.log(`       [Benchmark] Dynamic Knowledge Derivation Time: ${initTime.toFixed(4)} ms`);
  assert.ok(initTime < 5.0, `Initialization time should be < 5ms (was ${initTime.toFixed(4)}ms)`);

  // Resolution Benchmark (1,000 lookups)
  const history = [
    { role: 'user', content: 'Tell me about Power BI' },
    { role: 'assistant', content: 'Moses engineered an automated KoboToolbox-to-Power BI pipeline.' }
  ];
  const runs = 1000;
  const lookupT0 = performance.now();
  for (let i = 0; i < runs; i++) {
    resolveConversationReference('Go deeper on that.', history, []);
  }
  const totalLookupTime = performance.now() - lookupT0;
  const avgLookupTime = totalLookupTime / runs;
  console.log(`       [Benchmark] Average Referential Resolution Time (${runs} runs): ${avgLookupTime.toFixed(4)} ms`);
  assert.ok(avgLookupTime < 1.0, `Average lookup time should be sub-millisecond (<1.0ms, was ${avgLookupTime.toFixed(4)}ms)`);
});

console.log('\n====================================================');
console.log(` SUMMARY: ${passedTests} / ${totalTests} TESTS PASSED`);
console.log('====================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
