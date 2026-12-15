/**
 * Phase 6D-2 Candidate Retrieval Test Suite Script
 */

const testCandidate = {
  id: "candidate_test_certifications_001",
  category: "certifications",
  originalQuery: "What certifications is Moses currently working towards?",
  normalizedQueryTokens: ["certifications", "moses", "currently", "working", "towards"],
  answer: "Moses is currently preparing for the Microsoft PL-300 Power BI Data Analyst certification and completing the IBM Data Engineering Professional Certificate.",
  source: "gemini-generated-candidate",
  modelUsed: "gemini-3.6-flash",
  confidenceScore: 0.85,
  verified: false,
  usageCount: 1,
  createdAt: new Date().toISOString(),
  lastUsedAt: new Date().toISOString(),
  revalidationRequired: true
};

const { findBestCandidateMatch, findBestFaqMatch, CANDIDATE_THRESHOLD } = require('./utils/cacheMatcher');
const portfolioFaqs = require('./data/faq-cache.json');
const {
  getPromotionRouteIntegrity,
  getCandidateGovernanceMetadata,
  getFaqs
} = require('./scripts/review-candidates');
const verifiedCandidate = { ...testCandidate, id: 'candidate_test_verified_001', verified: true };
const promotedFaq = {
  id: 'faq_test_canonical',
  questions: [testCandidate.originalQuery],
  answer: 'Reviewed canonical answer.',
  verified: true
};

console.log('==================================================');
console.log(' Phase 6D-2 Candidate Retrieval Test Suite');
console.log(' Threshold:', CANDIDATE_THRESHOLD);
console.log('==================================================\n');

let passCount = 0;
const totalTests = 16;

// TEST 1: Staged unverified candidates are not served
console.log('--- TEST 1: Unverified Candidate Rejection ---');
const q1 = "What certifications is Moses currently working towards?";
const res1 = findBestCandidateMatch(q1, [testCandidate], CANDIDATE_THRESHOLD);
const t1Pass = (res1.matched === false && res1.candidate === null);
console.log(`[${t1Pass ? 'PASS' : 'FAIL'}] Test 1 | Query: "${q1}" | Matched: ${res1.matched} | Score: ${res1.score.toFixed(4)}\n`);
if (t1Pass) passCount++;

// TEST 2: Explicitly verified candidate match
console.log('--- TEST 2: Verified Candidate Match ---');
const res2 = findBestCandidateMatch(q1, [verifiedCandidate], CANDIDATE_THRESHOLD);
const t2Pass = (res2.matched === true && res2.score >= CANDIDATE_THRESHOLD && res2.candidate?.id === verifiedCandidate.id);
console.log(`[${t2Pass ? 'PASS' : 'FAIL'}] Test 2 | Query: "${q1}" | Matched: ${res2.matched} | Score: ${res2.score.toFixed(4)}\n`);
if (t2Pass) passCount++;

// TEST 3: Governance promotion routes the query to the canonical FAQ answer
console.log('--- TEST 3: Promoted Variant Uses Canonical FAQ ---');
const faqResult = findBestFaqMatch(q1, [promotedFaq]);
const candidateResult = findBestCandidateMatch(q1, [testCandidate], CANDIDATE_THRESHOLD);
const t3Pass = (faqResult.matched === true && faqResult.answer === promotedFaq.answer && candidateResult.matched === false);
console.log(`[${t3Pass ? 'PASS' : 'FAIL'}] Test 3 | FAQ Matched: ${faqResult.matched} | Candidate Matched: ${candidateResult.matched} | Source: canonical FAQ\n`);
if (t3Pass) passCount++;

// TEST 4: Exact promoted variant routes to the reviewer-selected canonical FAQ
console.log('--- TEST 4: Exact Variant Beats Semantic Intent ---');
const selectedFaq = {
  id: 'faq_selected_by_reviewer',
  questions: ['Does Moses know Power BI?'],
  answer: 'Reviewer-selected canonical answer.',
  verified: true
};
const semanticFaq = {
  id: 'power-bi-experience',
  questions: ['Describe Moses’s Power BI background.'],
  answer: 'Semantic intent answer.',
  verified: true
};
const exactRoute = findBestFaqMatch('Does Moses know Power BI?', [selectedFaq, semanticFaq]);
const t4Pass = exactRoute.matched && exactRoute.faqId === selectedFaq.id && exactRoute.tier === 'exact_normalized';
console.log(`[${t4Pass ? 'PASS' : 'FAIL'}] Test 4 | Matched FAQ: ${exactRoute.faqId || 'NONE'} | Tier: ${exactRoute.tier || 'NONE'}\n`);
if (t4Pass) passCount++;

// TEST 5: Duplicate exact variants fail closed instead of choosing an arbitrary FAQ
console.log('--- TEST 5: Conflicting Exact Variants Fail Closed ---');
const conflictingFaq = { ...selectedFaq, id: 'faq_conflict', answer: 'Conflicting answer.' };
const conflictResult = findBestFaqMatch('Does Moses know Power BI?', [selectedFaq, conflictingFaq]);
const t5Pass = !conflictResult.matched && conflictResult.ambiguous === true && conflictResult.answer === null;
console.log(`[${t5Pass ? 'PASS' : 'FAIL'}] Test 5 | Matched: ${conflictResult.matched} | Ambiguous: ${Boolean(conflictResult.ambiguous)}\n`);
if (t5Pass) passCount++;

// TEST 6: Governance route status reports the selected FAQ mismatch
console.log('--- TEST 6: Governance Route Integrity ---');
const promotedDecision = { decision: 'PROMOTED', destinationFaqId: selectedFaq.id };
const promotedQueryCandidate = { ...testCandidate, originalQuery: selectedFaq.questions[0] };
const routeStatus = getPromotionRouteIntegrity(promotedQueryCandidate, [selectedFaq], promotedDecision);
const t6Pass = routeStatus?.status === 'RESOLVES_TO_DESTINATION' && routeStatus.matchedFaqId === selectedFaq.id;
console.log(`[${t6Pass ? 'PASS' : 'FAIL'}] Test 6 | Status: ${routeStatus?.status || 'NONE'} | FAQ: ${routeStatus?.matchedFaqId || 'NONE'}\n`);
if (t6Pass) passCount++;

const mismatchedDecision = { ...promotedDecision, destinationFaqId: 'faq_other' };
const mismatchStatus = getPromotionRouteIntegrity(promotedQueryCandidate, [selectedFaq], mismatchedDecision);
const t7Pass = mismatchStatus?.status === 'RESOLVES_ELSEWHERE' && mismatchStatus.matchedFaqId === selectedFaq.id;
console.log(`[${t7Pass ? 'PASS' : 'FAIL'}] Test 7 | Status: ${mismatchStatus?.status || 'NONE'} | FAQ: ${mismatchStatus?.matchedFaqId || 'NONE'}\n`);
if (t7Pass) passCount++;

// TEST 8: A candidate record marked as promoted is still not served unless verified
console.log('--- TEST 8: Unverified Promoted Candidate Rejection ---');
const promotedCandidate = { ...testCandidate, promoted: true };
const res8 = findBestCandidateMatch(q1, [promotedCandidate], CANDIDATE_THRESHOLD);
const t8Pass = (res8.matched === false && res8.candidate === null);
console.log(`[${t8Pass ? 'PASS' : 'FAIL'}] Test 8 | Query: "${q1}" | Matched: ${res8.matched} | Score: ${res8.score.toFixed(4)}\n`);
if (t8Pass) passCount++;

// TEST 9: Unrelated Query
console.log('--- TEST 9: Unrelated Query ---');
const q3 = "Tell me a joke about Nairobi.";
const res9 = findBestCandidateMatch(q3, [verifiedCandidate], CANDIDATE_THRESHOLD);
const t9Pass = (res9.matched === false && res9.score < CANDIDATE_THRESHOLD);
console.log(`[${t9Pass ? 'PASS' : 'FAIL'}] Test 9 | Query: "${q3}" | Matched: ${res9.matched} | Score: ${res9.score.toFixed(4)}\n`);
if (t9Pass) passCount++;

// TEST 10: Unknown Personal Information
console.log('--- TEST 10: Unknown Personal Information ---');
const q4 = "What is Moses's favorite ice cream?";
const res10 = findBestCandidateMatch(q4, [verifiedCandidate], CANDIDATE_THRESHOLD);
const t10Pass = (res10.matched === false && res10.score < CANDIDATE_THRESHOLD);
console.log(`[${t10Pass ? 'PASS' : 'FAIL'}] Test 10 | Query: "${q4}" | Matched: ${res10.matched} | Score: ${res10.score.toFixed(4)}\n`);
if (t10Pass) passCount++;

// TEST 11: Different Portfolio Topic (Not present in candidates)
console.log('--- TEST 11: Different Portfolio Topic ---');
const q5 = "Does Moses have Power BI experience?";
const res11 = findBestCandidateMatch(q5, [verifiedCandidate], CANDIDATE_THRESHOLD);
const t11Pass = (res11.matched === false && res11.score < CANDIDATE_THRESHOLD);
console.log(`[${t11Pass ? 'PASS' : 'FAIL'}] Test 11 | Query: "${q5}" | Matched: ${res11.matched} | Score: ${res11.score.toFixed(4)}\n`);
if (t11Pass) passCount++;

// TEST 12: Project-specific Kepler questions suggest the project FAQ, not education
console.log('--- TEST 12: Kepler Project Destination Suggestion ---');
const faqEntries = getFaqs();
const keplerMetadata = getCandidateGovernanceMetadata({
  originalQuery: 'What tools were used to create the Kepler Meal Program?',
  answer: 'The project used a Design Thinking approach.'
}, faqEntries);
const t12Pass = keplerMetadata.destinationFaqId === 'kepler_digital_portfolio';
console.log(`[${t12Pass ? 'PASS' : 'FAIL'}] Test 12 | Suggested FAQ: ${keplerMetadata.destinationFaqId || 'NONE'}\n`);
if (t12Pass) passCount++;

// TEST 13: Degree questions retain the education destination
console.log('--- TEST 13: Education Destination Suggestion ---');
const educationMetadata = getCandidateGovernanceMetadata({
  originalQuery: 'What degree does Moses have?',
  answer: 'Moses holds a BA in Business Management.'
}, faqEntries);
const t13Pass = educationMetadata.destinationFaqId === 'educational-background';
console.log(`[${t13Pass ? 'PASS' : 'FAIL'}] Test 13 | Suggested FAQ: ${educationMetadata.destinationFaqId || 'NONE'}\n`);
if (t13Pass) passCount++;

// TEST 14: A missing project FAQ does not fall back to an unrelated education FAQ
console.log('--- TEST 14: Missing Project FAQ Fails Closed ---');
const missingProjectFaqMetadata = getCandidateGovernanceMetadata({
  originalQuery: 'What tools were used to create the Kepler Meal Program?',
  answer: 'The project used a Design Thinking approach.'
}, faqEntries.filter(faq => faq.id !== 'kepler_digital_portfolio'));
const t14Pass = missingProjectFaqMetadata.destinationFaqId === null;
console.log(`[${t14Pass ? 'PASS' : 'FAIL'}] Test 14 | Suggested FAQ: ${missingProjectFaqMetadata.destinationFaqId || 'NONE'}\n`);
if (t14Pass) passCount++;

// TEST 15: The featured engineering answer follows the requested portfolio priority
console.log('--- TEST 15: Featured Engineering Projects Order ---');
const engineeringMatch = findBestFaqMatch(
  "Which projects best demonstrate Moses's technical and engineering skills?",
  portfolioFaqs
);
const expectedProjectOrder = [
  'Ashesi University Institutional Ranking System',
  'EA Hub Performance System',
  'MIRA Intelligence (DPOE)',
  'ChatPorter'
];
const projectPositions = expectedProjectOrder.map(project => engineeringMatch.answer?.indexOf(project) ?? -1);
const t15Pass = engineeringMatch.matched
  && engineeringMatch.faqId === 'featured-engineering-projects'
  && projectPositions.every((position, index) => position >= 0 && (index === 0 || position > projectPositions[index - 1]));
console.log(`[${t15Pass ? 'PASS' : 'FAIL'}] Test 15 | FAQ: ${engineeringMatch.faqId || 'NONE'} | Order: ${projectPositions.join(', ')}\n`);
if (t15Pass) passCount++;

// TEST 16: General MIRA explainer questions resolve to the dedicated architecture FAQ
console.log('--- TEST 16: MIRA Explainer Uses Architecture FAQ ---');
const miraExplainerMatch = findBestFaqMatch(
  'In simple terms to a non technical person, what is MIRA and how did Moses build it?',
  portfolioFaqs
);
const t16Pass = miraExplainerMatch.matched && miraExplainerMatch.faqId === 'dpoe-research-architecture';
console.log(`[${t16Pass ? 'PASS' : 'FAIL'}] Test 16 | FAQ: ${miraExplainerMatch.faqId || 'NONE'}\n`);
if (t16Pass) passCount++;

console.log('==================================================');
console.log(` SUMMARY: ${passCount} / ${totalTests} TESTS PASSED`);
console.log('==================================================\n');
if (passCount !== totalTests) process.exitCode = 1;
