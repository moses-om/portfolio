/**
 * Agentic Action Detector for MIRA Intelligence
 *
 * Detects whether a visitor's prompt or the assistant's factual response implies
 * an interactive UI action on the portfolio frontend (e.g., opening a project modal,
 * opening a research paper, highlighting specific skills, or scrolling to a section).
 */

const PROJECT_MAP = [
  { id: 'ashesi', patterns: [/\b(ashesi|benchmarking system|education collaborative|ranking system|ashesi university)\b/i] },
  { id: 'tec', patterns: [/\b(tec|east africa hub|institutional ranking|education collaborative hub)\b/i] },
  { id: 'mira', patterns: [/\b(mira|mira intelligence|dpoe assistant|decoupled portfolio|conversational agent)\b/i] },
  { id: 'kepler', patterns: [/\b(kepler|student competencies|kepler college|spss study)\b/i] },
  { id: 'chatporter', patterns: [/\b(chatporter|chatgpt export|conversation extractor|privacy pipeline)\b/i] },
  { id: 'pwc', patterns: [/\b(pwc|power bi simulation|call centre|customer retention|diversity analysis)\b/i] },
  { id: 'deloitte', patterns: [/\b(deloitte|technology consulting|da visual analytics)\b/i] },
  { id: 'accenture', patterns: [/\b(accenture|social media trends|content categories|sentiment)\b/i] },
  { id: 'ba', patterns: [/\b(british airways|ba simulation|customer reviews|flight predictive)\b/i] },
  { id: 'tata', patterns: [/\b(tata|tata iq|retail insights|ecommerce dashboard)\b/i] }
];

const RESEARCH_MAP = [
  { id: 'dpoe-paper', patterns: [/\b(dpoe paper|dpoe research|portfolio orchestration engine paper|zero-cost ai paper)\b/i] },
  { id: 'kepler-paper', patterns: [/\b(kepler paper|kepler study|587 student|learning outcomes paper)\b/i] },
  { id: 'agl-case', patterns: [/\b(agl paper|agl case|africa global logistics|transit corridor paper)\b/i] },
  { id: 'spaulding-reimbursement', patterns: [/\b(spaulding case|spaulding paper|reimbursement dynamics|payer systems)\b/i] },
  { id: 'mayhem-market', patterns: [/\b(mayhem|market commentary|mayhem in the market)\b/i] },
  { id: 'competency-education', patterns: [/\b(competency education paper|cbe commentary|competency-based)\b/i] }
];

const EXPLICIT_OPEN_TRIGGERS = [
  /\b(show me|open|view|take me to|navigate to|display|launch|explore|highlight|spotlight)\b/i
];

/**
 * Detects an agentic UI action based on user query and response context.
 *
 * @param {string} query - The raw user query
 * @param {string} response - The assistant's response text
 * @returns {object|null} - Action descriptor or null
 */
function detectAgenticAction(query, response) {
  if (!query || typeof query !== 'string') return null;
  const q = query.trim();

  const isExplicitNav = EXPLICIT_OPEN_TRIGGERS.some(trigger => trigger.test(q));

  // 1. Project modal open action
  for (const proj of PROJECT_MAP) {
    const matchesQuery = proj.patterns.some(p => p.test(q));
    if (matchesQuery) {
      if (isExplicitNav || /\b(project|dashboard|system|tool)\b/i.test(q)) {
        return {
          type: 'open_project',
          projectId: proj.id,
          source: 'query_explicit'
        };
      }
    }
  }

  // 2. Research publication open action
  for (const res of RESEARCH_MAP) {
    const matchesQuery = res.patterns.some(p => p.test(q));
    if (matchesQuery) {
      if (isExplicitNav || /\b(paper|research|publication|study|case study)\b/i.test(q)) {
        return {
          type: 'open_research',
          paperId: res.id,
          source: 'query_explicit'
        };
      }
    }
  }

  // 3. Highlight skills action
  if (/\b(what (are his )?skills|highlight (his )?skills|technical stack|what tools|power bi|dax|sql|python)\b/i.test(q) && isExplicitNav) {
    const skills = [];
    if (/power bi|dax/i.test(q)) skills.push('Power BI', 'DAX');
    if (/sql/i.test(q)) skills.push('SQL', 'PostgreSQL');
    if (/python/i.test(q)) skills.push('Python');
    if (/etl|data engineering/i.test(q)) skills.push('ETL', 'Data Pipelines');
    return {
      type: 'highlight_skills',
      skills: skills.length > 0 ? skills : ['Power BI', 'SQL', 'Python', 'DAX'],
      source: 'query_explicit'
    };
  }

  // 4. Section scroll navigation action
  if (isExplicitNav) {
    if (/\b(contact|reach out|get in touch|email)\b/i.test(q)) {
      return { type: 'scroll_to', section: 'contact', source: 'query_explicit' };
    }
    if (/\b(experience|work history|career|roles)\b/i.test(q)) {
      return { type: 'scroll_to', section: 'experience', source: 'query_explicit' };
    }
    if (/\b(research|publications|papers)\b/i.test(q)) {
      return { type: 'scroll_to', section: 'research', source: 'query_explicit' };
    }
    if (/\b(projects|portfolio|case studies)\b/i.test(q)) {
      return { type: 'scroll_to', section: 'projects', source: 'query_explicit' };
    }
    if (/\b(skills|competencies|tech stack)\b/i.test(q)) {
      return { type: 'scroll_to', section: 'skills', source: 'query_explicit' };
    }
  }

  return null;
}

module.exports = {
  detectAgenticAction,
  PROJECT_MAP,
  RESEARCH_MAP
};
