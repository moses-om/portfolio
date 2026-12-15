/**
 * Phase 2D.1 Terminal vs Soft Disengagement/Correction Regression Test
 */

const assert = require('assert');
const { isPurelyTerminal } = require('./utils/proactivityEngine');

console.log('====================================================');
console.log(' Phase 2D.1 Terminal vs Disengagement Regression Suite');
console.log('====================================================\n');

const testCases = [
  // Genuine Terminal Closings (Must be TRUE)
  { input: "No thanks.", expected: true, label: "Terminal: No thanks." },
  { input: "That's all I needed.", expected: true, label: "Terminal: That's all I needed." },
  { input: "Nope, that's all.", expected: true, label: "Terminal: Nope, that's all." },
  { input: "I'm done.", expected: true, label: "Terminal: I'm done." },
  { input: "Goodbye.", expected: true, label: "Terminal: Goodbye." },
  { input: "Thanks, that's enough.", expected: true, label: "Terminal: Thanks, that's enough." },
  { input: "Thanks!", expected: true, label: "Terminal: Thanks!" },
  { input: "Thanks, that's all I needed.", expected: true, label: "Terminal: Thanks, that's all I needed." },

  // Conversational Corrections & Redirections (Must be FALSE)
  { input: "No, not that.", expected: false, label: "Correction: No, not that." },
  { input: "Not that.", expected: false, label: "Correction: Not that." },
  { input: "Not that one.", expected: false, label: "Correction: Not that one." },
  { input: "No, not that one.", expected: false, label: "Correction: No, not that one." },
  { input: "No, I meant the EA Hub project.", expected: false, label: "Correction: No, I meant the EA Hub project." },
  { input: "That's not what I meant.", expected: false, label: "Correction: That's not what I meant." },
  { input: "No, go back.", expected: false, label: "Correction: No, go back." },
  { input: "Actually, I meant the other one.", expected: false, label: "Correction: Actually, I meant the other one." },
  { input: "Thanks — can you tell me more about his Power BI work?", expected: false, label: "Continuation: Thanks — can you tell me..." },
  { input: "Great — what did he build at Ashesi?", expected: false, label: "Continuation: Great — what did he build..." }
];

let passed = 0;
for (const tc of testCases) {
  const result = isPurelyTerminal(tc.input);
  try {
    assert.strictEqual(result, tc.expected, `Expected isPurelyTerminal("${tc.input}") to be ${tc.expected}, got ${result}`);
    console.log(`[PASS] ${tc.label} -> ${result}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${tc.label} -> ${err.message}`);
  }
}

console.log(`\n====================================================`);
console.log(` SUMMARY: ${passed} / ${testCases.length} TESTS PASSED`);
console.log(`====================================================\n`);

if (passed !== testCases.length) {
  process.exit(1);
}
