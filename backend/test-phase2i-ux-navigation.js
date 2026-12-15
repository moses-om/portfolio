/**
 * MIRA Intelligence — Phase 2I Focused Test Suite
 * Conversational UX, Contextual Follow-Ups, Portfolio Navigation & Referential Continuity
 */

const assert = require('assert');
const portfolioData = require('./data/portfolio');
const {
  buildTopicKnowledge,
  extractThreadState,
  resolveConversationReference
} = require('./utils/conversationThread');
const { evaluateProactivity, isPurelyTerminal, GROUNDED_TOPIC_RULES } = require('./utils/proactivityEngine');
const faqEntries = require('./data/faq-cache.json');

console.log('\n====================================================');
console.log(' MIRA Phase 2I: UX, Follow-Up & Navigation Tests ');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(description, fn) {
  totalTests++;
  try {
    fn();
    console.log(`[PASS] Test ${totalTests}: ${description}`);
    passedTests++;
  } catch (err) {
    console.error(`[FAIL] Test ${totalTests}: ${description}`);
    console.error(`       Error: ${err.message}`);
  }
}

// ─── SECTION A: Follow-Up Suggestion Cleanliness ─────────────────────────────
runTest('Section A.1: All follow-up rule texts are clean, natural, and free of markup artifacts', () => {
  for (const rule of GROUNDED_TOPIC_RULES) {
    assert.ok(typeof rule.followUpText === 'string' && rule.followUpText.length > 0);
    assert.ok(!rule.followUpText.includes('<'), `Must not contain raw HTML tags: ${rule.followUpText}`);
    assert.ok(!rule.followUpText.includes('svg'), `Must not contain raw svg string: ${rule.followUpText}`);
    assert.ok(rule.followUpText.endsWith('?'), `Follow-up must be a natural question: ${rule.followUpText}`);
  }
});

runTest('Section A.2: Evaluated proactivity output contains strictly clean text without DOM artifacts', () => {
  const result = evaluateProactivity({
    query: 'How did he build you?',
    response: 'Moses built MIRA Intelligence as part of his conversational AI research.',
    source: 'local-faq'
  });

  assert.notStrictEqual(result, null);
  assert.strictEqual(result.text, 'Want a look at the architecture behind me?');
  assert.ok(!result.text.includes('svg'));
  assert.strictEqual(result.topic, 'dpoe-research');
});

// ─── SECTION B: Contextual Follow-Ups Across Core Topics ─────────────────────
runTest('Section B.1: AGL research query selects contextually specific AGL follow-up', () => {
  const result = evaluateProactivity({
    query: 'Why should I read the AGL paper?',
    response: 'The Africa Global Logistics paper explores intermodal transit optimization...',
    source: 'local-faq'
  });

  assert.notStrictEqual(result, null);
  assert.strictEqual(result.topic, 'agl-research');
  assert.strictEqual(result.text, 'Want to see the supply chain findings from the AGL paper?');
});

runTest('Section B.2: Kepler research query selects contextually specific Kepler follow-up', () => {
  const result = evaluateProactivity({
    query: 'Tell me about his Kepler research study on student competencies',
    response: 'In his quantitative study of 587 students at Kepler College...',
    source: 'local-faq'
  });

  assert.notStrictEqual(result, null);
  assert.strictEqual(result.topic, 'kepler-analytics');
  assert.strictEqual(result.text, 'Want an overview of his Kepler research study?');
});

runTest('Section B.3: Ashesi project query selects engineering pipeline follow-up', () => {
  const result = evaluateProactivity({
    query: 'How did he build the Ashesi ranking dashboard?',
    response: 'Moses built the Ashesi ranking dashboard using Power BI and KoboToolbox APIs...',
    source: 'local-faq'
  });

  assert.notStrictEqual(result, null);
  assert.strictEqual(result.topic, 'power-bi-pipeline');
  assert.strictEqual(result.text, 'Want the engineering side of that pipeline?');
});

runTest('Section B.4: MIRA architecture query selects architecture follow-up', () => {
  const result = evaluateProactivity({
    query: 'How were you built?',
    response: 'Moses designed MIRA Intelligence on a 4-tier retrieval architecture...',
    source: 'local-faq'
  });

  assert.notStrictEqual(result, null);
  assert.strictEqual(result.topic, 'dpoe-research');
  assert.strictEqual(result.text, 'Want a look at the architecture behind me?');
});

runTest('Section B.5: Education & coursework query selects operations background follow-up', () => {
  const result = evaluateProactivity({
    query: 'What degree did Moses earn at SNHU?',
    response: 'Moses completed his Bachelor of Arts in Business Management with a specialization in Logistics & Operations...',
    source: 'local-faq'
  });

  assert.notStrictEqual(result, null);
  assert.strictEqual(result.topic, 'education-logistics');
  assert.strictEqual(result.text, 'Want to explore how his operations background shapes his data work?');
});

// ─── SECTION C: Portfolio Navigation Cues ───────────────────────────────────
runTest('Section C.1: Research publications FAQ contains grounded #research navigation anchor', () => {
  const researchFaq = faqEntries.find(f => f.id === 'research-publications');
  assert.ok(researchFaq, 'Must have research-publications FAQ');
  assert.ok(researchFaq.answer.includes('#research'), 'Must include #research anchor');
});

runTest('Section C.2: Ashesi project FAQ contains grounded #projects navigation anchor', () => {
  const projectFaq = faqEntries.find(f => f.id === 'ashesi-ranking-project');
  assert.ok(projectFaq, 'Must have ashesi-ranking-project FAQ');
  assert.ok(projectFaq.answer.includes('#projects'), 'Must include #projects anchor');
});

runTest('Section C.3: DPOE research architecture FAQ contains grounded #research navigation anchor', () => {
  const dpoeFaq = faqEntries.find(f => f.id === 'dpoe-research-architecture');
  assert.ok(dpoeFaq, 'Must have dpoe-research-architecture FAQ');
  assert.ok(dpoeFaq.answer.includes('#research'), 'Must include #research anchor');
});

runTest('Section C.4: Contact information FAQ contains grounded #contact navigation anchor', () => {
  const contactFaq = faqEntries.find(f => f.id === 'contact-information');
  assert.ok(contactFaq, 'Must have contact-information FAQ');
  assert.ok(contactFaq.answer.includes('#contact'), 'Must include #contact anchor');
});

// ─── SECTION D: Referential Continuity on Follow-Up Click ───────────────────
runTest('Section D.1: Clicking "Want a look at the architecture behind me?" resolves to DPOE research', () => {
  const history = [
    { role: 'user', content: 'How did you build yourself?' },
    { role: 'assistant', content: 'Moses designed and built me, MIRA, as part of his research into zero-cost, grounded conversational AI systems (DPOE).' }
  ];

  const clickQuery = 'Want a look at the architecture behind me?';
  const res = resolveConversationReference(clickQuery, history, []);

  assert.strictEqual(res.resolved, true);
  assert.strictEqual(res.confidence, 'HIGH');
  assert.strictEqual(res.topic, 'dpoe-research');
  assert.ok(res.response.includes('4-tier retrieval hierarchy'), 'Must explain MIRA/DPOE 4-tier architecture');
  assert.ok(res.response.includes('303 ms'), 'Must cite verified 303 ms benchmark');
});

runTest('Section D.2: "What do you mean?" following architecture deep dive remains anchored to MIRA architecture', () => {
  const history = [
    { role: 'user', content: 'How did you build yourself?' },
    { role: 'assistant', content: 'Moses designed and built me, MIRA, as part of his research into zero-cost, grounded conversational AI systems (DPOE).' },
    { role: 'user', content: 'Want a look at the architecture behind me?' },
    { role: 'assistant', content: 'The architecture behind me (MIRA) uses a 4-tier retrieval hierarchy: Layer 1.5 authority guardrails, Layer 2 local FAQ cache, Layer 3 human-validated candidate cache, and Layer 4 Gemini multi-turn fallback.' }
  ];

  const followUpQuery = 'What do you mean?';
  const res = resolveConversationReference(followUpQuery, history, []);

  assert.strictEqual(res.resolved, true);
  assert.strictEqual(res.confidence, 'HIGH');
  assert.strictEqual(res.topic, 'dpoe-research');
  assert.ok(res.response.includes('4-tier retrieval hierarchy'));
});

runTest('Section D.3: Clicking AGL follow-up resolves to AGL logistics case study', () => {
  const history = [
    { role: 'user', content: 'Why should I read the AGL paper?' },
    { role: 'assistant', content: 'The Africa Global Logistics paper examines intermodal transit for landlocked Rwanda.' }
  ];

  const clickQuery = 'Want to see the supply chain findings from the AGL paper?';
  const res = resolveConversationReference(clickQuery, history, []);

  assert.strictEqual(res.resolved, true);
  assert.strictEqual(res.confidence, 'HIGH');
  assert.strictEqual(res.topic, 'agl-research');
  assert.ok(res.response.includes('Africa Global Logistics'));
  assert.ok(res.response.includes('intermodal transit corridors'));
});

// ─── SUMMARY ─────────────────────────────────────────────────────────────────
console.log('\n====================================================');
console.log(` PHASE 2I TEST SUITE SUMMARY: ${passedTests} / ${totalTests} TESTS PASSED`);
console.log('====================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
