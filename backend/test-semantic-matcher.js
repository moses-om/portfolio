/**
 * MIRA Intelligence — Vector-Assisted Semantic Cache Test Suite
 * Validates paraphrase comprehension, out-of-scope shields, and false-positive rejection.
 */

const assert = require('assert');
const { performance } = require('perf_hooks');
const faqEntries = require('./data/faq-cache.json');
const { findBestFaqMatch, DEFAULT_THRESHOLD, SEMANTIC_INTENT_RULES, OUT_OF_SCOPE_PATTERNS } = require('./utils/cacheMatcher');

console.log('\n================================================================');
console.log(' MIRA Intelligence: Vector-Assisted Semantic Cache Test Suite');
console.log('================================================================\n');

let totalTests = 0;
let passedTests = 0;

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

// ─── SECTION 1: Natural Recruiter Paraphrase Comprehension ───────────────────

runTest('1.1 Paraphrase: Summarize engineering background -> identity-overview', () => {
  const res = findBestFaqMatch("Can you summarize Moses's engineering background?", faqEntries);
  assert.strictEqual(res.matched, true);
  assert.strictEqual(res.faqId, 'identity-overview');
  assert.strictEqual(res.tier, 'semantic_intent');
  assert.ok(res.score >= 0.80);
});

runTest('1.2 Paraphrase: Database & data pipeline tech stack -> data-engineering-sql', () => {
  const res = findBestFaqMatch("What database and data pipeline tech stack does he specialize in?", faqEntries);
  assert.strictEqual(res.matched, true);
  assert.strictEqual(res.faqId, 'data-engineering-sql');
  assert.strictEqual(res.tier, 'semantic_intent');
  assert.ok(res.score >= 0.80);
});

runTest('1.3 Paraphrase: Academic research or published papers -> research-publications', () => {
  const res = findBestFaqMatch("Has he done any academic research or published papers?", faqEntries);
  assert.strictEqual(res.matched, true);
  assert.strictEqual(res.faqId, 'research-publications');
  assert.strictEqual(res.tier, 'semantic_intent');
  assert.ok(res.score >= 0.80);
});

runTest('1.4 Paraphrase: Credentials and college degrees -> educational-background', () => {
  const res = findBestFaqMatch("What are his credentials and college degrees?", faqEntries);
  assert.strictEqual(res.matched, true);
  assert.strictEqual(res.faqId, 'educational-background');
  assert.strictEqual(res.tier, 'semantic_intent');
  assert.ok(res.score >= 0.80);
});

runTest('1.5 Paraphrase: Design analytics dashboards in Power BI -> power-bi-experience', () => {
  const res = findBestFaqMatch("Can Moses design analytics dashboards in Power BI?", faqEntries);
  assert.strictEqual(res.matched, true);
  assert.strictEqual(res.faqId, 'power-bi-experience');
  assert.strictEqual(res.tier, 'semantic_intent');
  assert.ok(res.score >= 0.80);
});

runTest('1.6 Paraphrase: Institutional rankings project -> ashesi-ranking-project', () => {
  const res = findBestFaqMatch("What is his experience in institutional rankings?", faqEntries);
  assert.strictEqual(res.matched, true);
  assert.strictEqual(res.faqId, 'ashesi-ranking-project');
  assert.strictEqual(res.tier, 'semantic_intent');
  assert.ok(res.score >= 0.80);
});

runTest('1.7 Paraphrase: How were you built / 4-tier architecture -> dpoe-research-architecture', () => {
  const res = findBestFaqMatch("How are you built on a 4-tier retrieval cache?", faqEntries);
  assert.strictEqual(res.matched, true);
  assert.strictEqual(res.faqId, 'dpoe-research-architecture');
  assert.strictEqual(res.tier, 'semantic_intent');
  assert.ok(res.score >= 0.80);
});

runTest('1.8 Paraphrase: Job simulations at PwC or Deloitte -> forage-virtual-simulations', () => {
  const res = findBestFaqMatch("Tell me about the PwC simulation he completed on Forage", faqEntries);
  assert.strictEqual(res.matched, true);
  assert.strictEqual(res.faqId, 'forage-virtual-simulations');
  assert.strictEqual(res.tier, 'semantic_intent');
  assert.ok(res.score >= 0.80);
});

// ─── SECTION 2: Out-of-Scope Shield & Distractor Neutralization ───────────────

runTest('2.1 Out-of-Scope: Salary inquiry is shielded from cache match', () => {
  const res = findBestFaqMatch("What salary does Moses expect?", faqEntries);
  assert.strictEqual(res.matched, false);
  assert.strictEqual(res.shielded, true);
});

runTest('2.2 Out-of-Scope: Favorite programming language is shielded from cache match', () => {
  const res = findBestFaqMatch("What is Moses's favorite programming language?", faqEntries);
  assert.strictEqual(res.matched, false);
  assert.strictEqual(res.shielded, true);
});

runTest('2.3 Out-of-Scope: Jokes and humor are shielded from cache match', () => {
  const res = findBestFaqMatch("Tell me a funny joke about data analysts", faqEntries);
  assert.strictEqual(res.matched, false);
  assert.strictEqual(res.shielded, true);
});

runTest('2.4 Out-of-Scope: Ice cream and food queries are shielded from cache match', () => {
  const res = findBestFaqMatch("What is Moses's favorite ice cream flavor?", faqEntries);
  assert.strictEqual(res.matched, false);
  assert.strictEqual(res.shielded, true);
});

runTest('2.5 Cross-Domain Distractor: Power BI for healthcare is safely rejected', () => {
  const res = findBestFaqMatch("Does Moses use Power BI for healthcare?", faqEntries);
  assert.strictEqual(res.matched, false);
});

// ─── SECTION 3: Performance & Latency Benchmark (<5ms target) ────────────────

runTest('3.1 Sub-5ms Execution Latency across 50 simulated requests', () => {
  const queries = [
    "What does Moses do?",
    "Can you summarize Moses's engineering background?",
    "What database and data pipeline tech stack does he specialize in?",
    "Does Moses know SQL?",
    "Where did Moses study?"
  ];

  const durations = [];
  for (let i = 0; i < 50; i++) {
    const q = queries[i % queries.length];
    const t0 = performance.now();
    findBestFaqMatch(q, faqEntries);
    durations.push(performance.now() - t0);
  }

  const avgMs = durations.reduce((a, b) => a + b, 0) / durations.length;
  console.log(`       [Metric] Average Execution Latency: ${avgMs.toFixed(4)} ms`);
  assert.ok(avgMs < 5.0, `Average latency must be < 5.0 ms (actual: ${avgMs.toFixed(4)} ms)`);
});

// ─── SUMMARY ─────────────────────────────────────────────────────────────────
console.log('\n================================================================');
console.log(` SEMANTIC CACHE TEST SUITE SUMMARY: ${passedTests} / ${totalTests} PASSED`);
console.log('================================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
