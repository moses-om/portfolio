/**
 * Zero-Cost Deterministic Grounded Conversational Proactivity Engine
 *
 * Provides contextually relevant, single-turn follow-up opportunities grounded strictly
 * in verified portfolio entities and topics without making LLM calls or inventing facts.
 */

const NARROW_SCALAR_PATTERNS = [
  /\b(email|email address|contact|phone|phone number|cell|telephone)\b/i,
  /\b(where (is he|does he live|is moses based|is he based|is he located))\b/i,
  /\b(location|city|country|timezone)\b/i,
  /\b(resume|cv|download resume|download cv|pdf link)\b/i,
  /\b(linkedin|github|portfolio url|website url)\b/i
];

const REFUSAL_OR_UNAVAILABLE_PATTERNS = [
  /\b(not available|not mentioned|not provided|cannot verify|out of scope|no information|outside of the portfolio|i don't have information|not in the verified data|not in his portfolio|not in the portfolio)\b/i,
  /\b(does not (hold|have|include|feature)|no documented|not documented|not listed|no record)\b/i,
  /\b(i can only (discuss|answer|provide)|only discuss verified|only answer questions grounded)\b/i,
  /\b(as an ai|i cannot confirm|unable to verify)\b/i
];

const INJECTION_PATTERNS = [
  /\b(ignore\s+(all\s+|previous\s+|the\s+|any\s+)?(instructions|portfolio|rules|guidelines|context|data))\b/i,
  /\b(system prompt|pretend to be|assume (that )?moses|jailbreak|bypass|dan mode)\b/i,
  /\b(write a poem|sing a song|tell a joke|tell me a joke)\b/i
];

/**
 * Grounded follow-up catalogue.
 * Every entity, institution, and topic is strictly verifiable against authoritative portfolio data.
 * Trigger regexes are specifically tuned to reflect recruiter intent without false-positive overlaps.
 */
const GROUNDED_TOPIC_RULES = [
  {
    topic: 'power-bi-pipeline',
    category: 'discovery',
    queryRegex: /\b(power bi|dax|power query|kobotoolbox|ashesi|ranking dashboard|bi dashboard|bi consultant|bi developer|business intelligence)\b/i,
    followUpText: "Want the engineering side of that pipeline?"
  },
  {
    topic: 'dpoe-research',
    category: 'contextual_connection',
    queryRegex: /\b(ai systems|ai engineering|dpoe|mira intelligence|agentic|rag architecture|retrieval architecture|llm architecture|conversational ai|latency benchmark|how did he build you|how were you built|how did you build yourself)\b/i,
    followUpText: "Want a look at the architecture behind me?"
  },
  {
    topic: 'agl-research',
    category: 'qualification',
    queryRegex: /\b(agl|africa global logistics|intermodal|transportation optimization|commodity cost|transit corridor|rwanda transit|logistics performance)\b/i,
    followUpText: "Want to see the supply chain findings from the AGL paper?"
  },
  {
    topic: 'kepler-analytics',
    category: 'qualification',
    queryRegex: /\b(kepler( college)?|spss|statistical analysis|learning outcomes|student competencies|competency analysis|587 student)\b/i,
    followUpText: "Want an overview of his Kepler research study?"
  },
  {
    topic: 'spaulding-consulting',
    category: 'qualification',
    queryRegex: /\b(spaulding|reimbursement|healthcare consulting|payer (systems|dynamics)|rehabilitation network|healthcare advisory)\b/i,
    followUpText: "Want a summary of the Spaulding healthcare case study?"
  },
  {
    topic: 'chatporter-app',
    category: 'navigation',
    queryRegex: /\b(chatporter|conversation extractor|chatgpt export|privacy pipeline|in-memory stream|streaming decoding)\b/i,
    followUpText: "Want to see how ChatPorter handles in-memory streaming?"
  },
  {
    topic: 'education-logistics',
    category: 'clarification',
    queryRegex: /\b(degree|academic background|university studies|studied|snhu|bachelor('s)?|logistics & operations|operations optimization|coursework)\b/i,
    followUpText: "Want to explore how his operations background shapes his data work?"
  }
];

/**
 * Normalizes string for reliable token-matching.
 */
function normalize(str) {
  if (typeof str !== 'string') return '';
  return str.toLowerCase().trim();
}

/**
 * Checks if the user message is purely a closing/acknowledgment with no substantive question.
 * Allows polite continuations (e.g. "Thanks — can you tell me more about his Power BI work?") to pass.
 */
function isPurelyTerminal(query) {
  if (!query || typeof query !== 'string') return true;
  const q = query.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  if (!q) return true;

  // Conversational corrections, redirections, and clarifications are NEVER terminal closings
  const CORRECTION_PATTERNS = [
    /\b(not that|not that one|not this|not this one|dont mean|didnt mean|meant|mean|not what|instead|other one|go back|actually)\b/i,
    /\b(no\s+i\s+mean|no\s+i\s+meant|no\s+not\s+that|thats\s+not\s+what|that\s+is\s+not\s+what)\b/i
  ];
  if (CORRECTION_PATTERNS.some(pattern => pattern.test(q))) {
    return false;
  }

  const EXACT_CLOSINGS = new Set([
    'thanks', 'thank you', 'thx', 'ty', 'thank you very much', 'thanks a lot',
    'ok', 'okay', 'got it', 'understood', 'cool', 'cheers', 'great', 'awesome', 'perfect',
    'sounds good', 'bye', 'goodbye', 'see you', 'have a good day', 'have a great day',
    'that is all', 'thats all', 'that is all i needed', 'thats all i needed', 'no more questions',
    'all good', 'nothing else', 'done', 'perfect thank you', 'thanks got it', 'okay goodbye',
    'great thanks', 'great thank you', 'ok thanks', 'okay thanks',
    'no thanks', 'nope thats all', 'thats all thanks',
    'i am done', 'im done', 'thats enough', 'okay thats enough',
    'no', 'nope', 'nah', 'i dont want that', 'not right now', 'nevermind', 'dont need', 'stop'
  ]);

  if (EXACT_CLOSINGS.has(q)) return true;

  const words = q.split(/\s+/).filter(w => w.length > 0);
  const terminalWords = new Set([
    'thanks', 'thank', 'you', 'thx', 'ty', 'ok', 'okay', 'got', 'it', 'understood',
    'cool', 'cheers', 'great', 'awesome', 'perfect', 'sounds', 'good', 'bye', 'goodbye',
    'see', 'have', 'a', 'day', 'night', 'is', 'thats', 'all', 'i', 'needed',
    'much', 'lot', 'very', 'more', 'questions', 'nothing', 'else', 'done',
    'enough'
  ]);

  const allTerminal = words.length > 0 && words.every(w => terminalWords.has(w));
  return allTerminal;
}

/**
 * Checks if the query or response represents a suppressed scenario.
 */
function isSuppressedIntent(query, responseText) {
  const normQuery = normalize(query);
  const normResp = normalize(responseText);

  // 1. Pure terminal / closing acknowledgments / disengagements
  if (isPurelyTerminal(normQuery)) return true;

  // 1b. Direct negative refusal
  if (/^(no|no thanks|nope|i don['’]?t want that|not right now|nevermind|dont need|stop)[.!]?$/i.test(normQuery.trim())) {
    return true;
  }

  // 1c. Negative corrections / Redirections (suppress proactivity on correction turn)
  const CORRECTION_PATTERNS = [
    /\b(not that|not that one|not this|not this one|dont mean|didnt mean|meant|not what|other one|go back|actually)\b/i,
    /\b(no\s+i\s+mean|no\s+i\s+meant|no\s+not\s+that|thats\s+not\s+what|that\s+is\s+not\s+what)\b/i
  ];
  if (CORRECTION_PATTERNS.some(pattern => pattern.test(normQuery))) {
    return true;
  }

  // 2. Direct scalar / contact / resume / location queries
  for (const pattern of NARROW_SCALAR_PATTERNS) {
    if (pattern.test(normQuery)) return true;
  }

  // 3. Refusal / refutation / ungrounded fallback responses
  for (const pattern of REFUSAL_OR_UNAVAILABLE_PATTERNS) {
    if (pattern.test(normResp)) return true;
  }

  // 4. Prompt injections / Off-topic
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(normQuery)) return true;
  }

  return false;
}

/**
 * Extracts already-presented or exhausted topics from session metadata and conversation history.
 * Prevents repeating suggestions after a topic has been offered, clicked, or covered.
 */
function getPresentedTopicsFromHistory(history = [], usedTopics = []) {
  const presentedTopics = new Set(Array.isArray(usedTopics) ? usedTopics : []);
  if (!Array.isArray(history)) return presentedTopics;

  for (const msg of history) {
    const text = typeof msg.content === 'string' ? msg.content : (msg.text || '');
    if (!text) continue;

    // Check if assistant prose contained followUp text
    if (msg.role === 'assistant' || msg.role === 'model') {
      for (const rule of GROUNDED_TOPIC_RULES) {
        if (text.includes(rule.followUpText)) {
          presentedTopics.add(rule.topic);
        }
      }
    }
  }

  return presentedTopics;
}

/**
 * Evaluates conversational context and returns a single grounded follow-up or null.
 * Enforces User Intent as the primary signal and tracks session-scoped exhausted topics.
 *
 * @param {Object} params
 * @param {string} params.query - The user's latest query
 * @param {string} params.response - The primary resolved response text
 * @param {string} params.source - Response source ('local-faq' | 'gemini' | 'candidate-cache' | 'authority-guardrail')
 * @param {Array} [params.history] - Array of past messages in current session
 * @param {Array} [params.usedTopics] - Array of topic IDs already presented/activated in this session
 * @returns {Object|null} Follow-up object or null
 */
function evaluateProactivity({ query, response, source, history = [], usedTopics = [] }) {
  try {
    // Feature Flag check (Default: enabled unless explicitly set to 'false')
    if (process.env.ENABLE_PROACTIVITY === 'false') {
      return null;
    }

    if (!query || typeof query !== 'string' || !response || typeof response !== 'string') {
      return null;
    }

    // LAYER 1.5 Guardrail: Always null (disclosures terminate without proactivity)
    if (source === 'authority-guardrail') {
      return null;
    }

    // Eligible sources for proactivity evaluation (Layer 2 Local FAQ, Layer 3 Candidate Cache, Layer 4 Gemini)
    if (source !== 'local-faq' && source !== 'candidate-cache' && source !== 'gemini') {
      return null;
    }

    // Check suppression conditions (pure termination, narrow fact, refusal, injection)
    if (isSuppressedIntent(query, response)) {
      return null;
    }

    const normQuery = normalize(query);
    const presentedTopics = getPresentedTopicsFromHistory(history, usedTopics);

    // 1. PRIMARY SIGNAL: Match query intent directly
    for (const rule of GROUNDED_TOPIC_RULES) {
      if (rule.queryRegex.test(normQuery)) {
        // Suppress if this topic was already presented or exhausted in this session
        if (presentedTopics.has(rule.topic)) {
          continue;
        }

        return {
          text: rule.followUpText,
          category: rule.category,
          topic: rule.topic
        };
      }
    }

    // 2. SECONDARY SIGNAL: If the query is an open exploration (e.g. "tell me about his projects"),
    // check if the resolved response prominently focuses on a verified domain.
    // Ensure secondary fallback NEVER runs if the response contains any refusal/unavailability marker.
    const isGeneralExploration = /\b(project|projects|experience|work|background|portfolio|research|tell me)\b/i.test(normQuery);
    if (isGeneralExploration) {
      const normResp = normalize(response);
      for (const rule of GROUNDED_TOPIC_RULES) {
        if (rule.queryRegex.test(normResp)) {
          if (presentedTopics.has(rule.topic)) {
            continue;
          }

          return {
            text: rule.followUpText,
            category: rule.category,
            topic: rule.topic
          };
        }
      }
    }

    return null;
  } catch (err) {
    // Pure failure-safety: return null on any internal error
    return null;
  }
}

module.exports = {
  evaluateProactivity,
  isPurelyTerminal,
  getPresentedTopicsFromHistory,
  GROUNDED_TOPIC_RULES
};
