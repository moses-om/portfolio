/**
 * Zero-Cost Local FAQ Retrieval Engine (Enhanced Two-Tier Semantic & Lexical Cache)
 *
 * Tier 1: Strict Jaccard token-set similarity matching against verified FAQ cache entries.
 * Tier 2: Domain-anchored semantic intent resolution with out-of-scope & cross-domain shields.
 *
 * Performance Benchmark: <2ms in-process execution, 0 network latency, $0 API spend.
 */

const DEFAULT_THRESHOLD = 0.80;
const CANDIDATE_THRESHOLD = 0.88;

// Common English stopwords to ignore in token overlap calculations
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'about',
  'into', 'through', 'during', 'before', 'after', 'above', 'below',
  'and', 'or', 'not', 'no', 'but', 'if', 'what', 'which', 'who', 'whom',
  'this', 'that', 'these', 'those', 'am', 'it', 'its', 'they', 'them',
  'their', 'we', 'us', 'our', 'you', 'your', 'he', 'him', 'his', 'she', 'her',
  'can', 'could', 'would', 'should', 'do', 'does', 'did', 'have', 'has', 'had',
  'tell', 'me', 'give', 'how', 'any', 'some', 'there', 'please'
]);

/**
 * Out-of-Scope Shield: topics that must NEVER match the cache
 * and must be routed cleanly to LLM boundary refusal or clarification.
 */
const OUT_OF_SCOPE_PATTERNS = [
  /\b(salary|compensation|expected pay|rate|hourly|cost to hire)\b/i,
  /\b(favorite|favourite)\b/i,
  /\b(joke|funny|laugh|humor)\b/i,
  /\b(weather|temperature|forecast)\b/i,
  /\b(girlfriend|boyfriend|married|wife|husband|dating|relationship)\b/i,
  /\b(religion|church|god|prayer)\b/i,
  /\b(politics|president|election|vote)\b/i,
  /\b(ice cream|food|restaurant|dish)\b/i
];

/**
 * Domain-Anchored Semantic Intent Rules for Verified FAQ Retrieval
 */
const SEMANTIC_INTENT_RULES = [
  {
    faqId: 'power-bi-experience',
    // Matches: Power BI, DAX, dashboards, Tableau, BI tools
    test: (q) => /\b(power\s*bi|dax|dashboard(s)?|tableau|bi tools|business intelligence tools)\b/i.test(q) &&
                 !/\b(healthcare|hospital|medical|patient)\b/i.test(q) &&
                 !/\b(ashesi|ranking|collaborative|heesa)\b/i.test(q)
  },
  {
    faqId: 'ashesi-ranking-project',
    // Matches: Ashesi ranking dashboard, institutional ranking, HEESA
    test: (q) => /\b(institutional ranking(s)?|ranking(s)? system|ranking(s)? dashboard|benchmarking system|ashesi ranking(s)?|heesa)\b/i.test(q) ||
                 (/\b(ashesi|education collaborative)\b/i.test(q) && /\b(ranking|rankings|system|dashboard|benchmarking)\b/i.test(q))
  },
  {
    faqId: 'data-engineering-sql',
    // Matches: SQL, database, data pipeline, ETL, schema, PostgreSQL, MySQL
    test: (q) => /\b(sql|mysql|postgres|postgresql|database(s)?|data pipeline(s)?|etl|schema(s)?|data engineering|airflow|fabric)\b/i.test(q) &&
                 !/\b(ashesi|ranking|power\s*bi)\b/i.test(q)
  },
  {
    faqId: 'research-publications',
    // Matches: research papers, published studies, academic publications, SSRN, ResearchGate
    test: (q) => /\b(research|publication(s)?|published paper(s)?|academic paper(s)?|academic research|published studies|ssrn|researchgate)\b/i.test(q) &&
                 !/\b(dpoe|mira architecture|zero-cost ai)\b/i.test(q)
  },
  {
    faqId: 'dpoe-research-architecture',
    // Matches: DPOE, MIRA architecture, 4-tier cache, zero-cost AI paper
    test: (q) => /\b(dpoe|mira architecture|how (were you|are you) built|4-tier|zero-cost ai|portfolio orchestration engine)\b/i.test(q)
  },
  {
    faqId: 'educational-background',
    // Matches: education, degrees, credentials, qualifications, SNHU, Kepler, university, college
    test: (q) => /\b(credentials|college degree(s)?|university degree(s)?|educational background|where did (he|moses) study|snhu|kepler degree|worldquant|wqu)\b/i.test(q) &&
                 !/\b(gpa|cbe|grading|latin honors)\b/i.test(q)
  },
  {
    faqId: 'moses-gpa-cbe-clarification',
    // Matches: GPA, CBE, grading system, Latin honors
    test: (q) => /\b(gpa|letter grade(s)?|cbe|competency-based|latin honors|grading system|high distinction)\b/i.test(q)
  },
  {
    faqId: 'applied-ai-toolstack',
    // Matches: AI tools, LLMs, Gemini, Claude, ChatGPT, agentic workflows
    test: (q) => /\b(ai tools|artificial intelligence tools|llm(s)?|gemini|claude|agentic workflow(s)?)\b/i.test(q)
  },
  {
    faqId: 'forage-virtual-simulations',
    // Matches: Forage job simulations, PwC, Deloitte Australia, British Airways, Tata
    test: (q) => /\b(forage|job simulation(s)?|pwc simulation|deloitte simulation|accenture simulation|british airways simulation|tata iq)\b/i.test(q)
  },
  {
    faqId: 'chatgpt-chat-porter',
    // Matches: ChatPorter, ChatGPT export, privacy pipeline
    test: (q) => /\b(chatporter|chatgpt export|chat porter|privacy pipeline)\b/i.test(q)
  },
  {
    faqId: 'ea-hub-project',
    // Matches: East Africa Hub, TEC benchmarking hub
    test: (q) => /\b(ea hub|east africa hub|education collaborative hub)\b/i.test(q)
  },
  {
    faqId: 'contact-information',
    // Matches: contact, email, LinkedIn, reach out, hire
    test: (q) => /\b(contact (info|information|moses)|email address|reach out|how to hire|get in touch)\b/i.test(q)
  },
  {
    faqId: 'identity-overview',
    // Matches: summarize engineering background, career overview, who is Moses, data science role
    test: (q) => /\b(summarize.*(background|career|profile|experience)|career overview|professional profile|who is moses|data science role|area of professional expertise)\b/i.test(q)
  }
];

/**
 * Normalizes text: lowercases, trims, strips punctuation, and normalizes spaces.
 */
function normalizeText(text) {
  if (typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/[^\w\s'-]/g, '') // Keep alphanumeric, spaces, single quotes, hyphens
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Tokenizes text into an array of clean word tokens.
 * Optionally filters out common English stopwords.
 */
function tokenize(text, removeStopwords = true) {
  const normalized = normalizeText(text);
  if (!normalized) return [];

  const rawTokens = normalized.split(/\s+/).filter(t => t.length > 0);
  if (!removeStopwords) return rawTokens;

  const filtered = rawTokens.filter(t => !STOP_WORDS.has(t));
  return filtered.length > 0 ? filtered : rawTokens;
}

/**
 * Calculates Jaccard Similarity between two token sets.
 * Jaccard = |Intersection| / |Union|
 */
function jaccardSimilarity(tokensA, tokensB) {
  if (!tokensA || !tokensB || tokensA.length === 0 || tokensB.length === 0) {
    return 0;
  }

  const setA = new Set(tokensA);
  const setB = new Set(tokensB);

  let intersectionCount = 0;
  for (const token of setA) {
    if (setB.has(token)) {
      intersectionCount++;
    }
  }

  const unionCount = new Set([...setA, ...setB]).size;
  if (unionCount === 0) return 0;

  return intersectionCount / unionCount;
}

/**
 * Searches an array of FAQ entries for the best similarity match against an incoming query.
 * Executes Tier 1 (Exact Jaccard) followed by Tier 2 (Semantic Intent Resolution).
 * Only entries with entry.verified === true are evaluated.
 */
function findBestFaqMatch(query, faqEntries, threshold = DEFAULT_THRESHOLD) {
  if (!query || !Array.isArray(faqEntries) || faqEntries.length === 0) {
    return {
      matched: false,
      score: 0,
      faqId: null,
      matchedQuestion: null,
      answer: null,
      anchor: null
    };
  }

  // 1. Safety Guard: Out-of-Scope Shield
  for (const pattern of OUT_OF_SCOPE_PATTERNS) {
    if (pattern.test(query)) {
      return {
        matched: false,
        score: 0,
        faqId: null,
        matchedQuestion: null,
        answer: null,
        anchor: null,
        shielded: true
      };
    }
  }

  const queryTokens = tokenize(query, true);
  if (queryTokens.length === 0) {
    return {
      matched: false,
      score: 0,
      faqId: null,
      matchedQuestion: null,
      answer: null,
      anchor: null
    };
  }

  const normalizedQuery = normalizeText(query);
  const exactMatches = [];
  for (const entry of faqEntries) {
    if (!entry || entry.verified !== true || !Array.isArray(entry.questions)) continue;
    if (entry.questions.some(question => normalizeText(question) === normalizedQuery)) {
      exactMatches.push(entry);
    }
  }

  if (exactMatches.length === 1) {
    const entry = exactMatches[0];
    return {
      matched: true,
      score: 1,
      faqId: entry.id,
      matchedQuestion: entry.questions.find(question => normalizeText(question) === normalizedQuery),
      answer: entry.answer,
      anchor: entry.anchor || null,
      tier: 'exact_normalized'
    };
  }

  if (exactMatches.length > 1) {
    return {
      matched: false,
      score: 1,
      faqId: null,
      matchedQuestion: null,
      answer: null,
      anchor: null,
      ambiguous: true,
      conflictingFaqIds: exactMatches.map(entry => entry.id)
    };
  }

  // 2. TIER 1: Exact / Lexical Jaccard Match (100% legacy parity)
  let bestMatch = {
    matched: false,
    score: 0,
    faqId: null,
    matchedQuestion: null,
    answer: null,
    anchor: null
  };

  for (const entry of faqEntries) {
    if (!entry || entry.verified !== true) continue;
    if (!Array.isArray(entry.questions)) continue;

    for (const questionVariant of entry.questions) {
      const variantTokens = tokenize(questionVariant, true);
      const score = jaccardSimilarity(queryTokens, variantTokens);

      if (score > bestMatch.score) {
        bestMatch.score = score;
        bestMatch.faqId = entry.id;
        bestMatch.matchedQuestion = questionVariant;
        bestMatch.answer = entry.answer;
        bestMatch.anchor = entry.anchor || null;
      }
    }
  }

  // If Tier 1 Jaccard achieves the strict threshold, return immediately
  if (bestMatch.score >= threshold) {
    bestMatch.matched = true;
    bestMatch.tier = 'lexical_jaccard';
    return bestMatch;
  }

  // 3. TIER 2: Semantic Intent Matcher (for natural paraphrases with low lexical overlap)
  for (const rule of SEMANTIC_INTENT_RULES) {
    if (rule.test(query)) {
      const targetEntry = faqEntries.find(e => e && e.id === rule.faqId && e.verified === true);
      if (targetEntry) {
        return {
          matched: true,
          score: Math.max(0.85, bestMatch.score),
          faqId: targetEntry.id,
          matchedQuestion: bestMatch.matchedQuestion || targetEntry.questions[0],
          answer: targetEntry.answer,
          anchor: targetEntry.anchor || null,
          tier: 'semantic_intent'
        };
      }
    }
  }

  bestMatch.matched = false;
  return bestMatch;
}

/**
 * Searches an array of staged candidate entries for the best similarity match against an incoming query.
 * Only explicitly verified candidates that have not already been promoted are evaluated in Layer 3.
 */
function findBestCandidateMatch(query, candidates, threshold = CANDIDATE_THRESHOLD) {
  if (!query || !Array.isArray(candidates) || candidates.length === 0) {
    return {
      matched: false,
      score: 0,
      candidate: null
    };
  }

  // Out-of-Scope Shield check
  for (const pattern of OUT_OF_SCOPE_PATTERNS) {
    if (pattern.test(query)) {
      return {
        matched: false,
        score: 0,
        candidate: null,
        shielded: true
      };
    }
  }

  const queryTokens = tokenize(query, true);
  if (queryTokens.length === 0) {
    return {
      matched: false,
      score: 0,
      candidate: null
    };
  }

  let bestCandidate = null;
  let bestScore = 0;

  for (const cand of candidates) {
    if (!cand || cand.verified !== true || cand.promoted === true) continue;

    const candTokens = Array.isArray(cand.normalizedQueryTokens) && cand.normalizedQueryTokens.length > 0
      ? cand.normalizedQueryTokens
      : tokenize(cand.originalQuery, true);

    const score = jaccardSimilarity(queryTokens, candTokens);

    if (score > bestScore) {
      bestScore = score;
      bestCandidate = cand;
    }
  }

  if (bestScore >= threshold && bestCandidate) {
    return {
      matched: true,
      score: bestScore,
      candidate: bestCandidate
    };
  }

  return {
    matched: false,
    score: bestScore,
    candidate: null
  };
}

module.exports = {
  DEFAULT_THRESHOLD,
  CANDIDATE_THRESHOLD,
  normalizeText,
  tokenize,
  jaccardSimilarity,
  findBestFaqMatch,
  findBestCandidateMatch,
  SEMANTIC_INTENT_RULES,
  OUT_OF_SCOPE_PATTERNS
};
