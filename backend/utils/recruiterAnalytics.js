/**
 * Recruiter Intent & Topic Telemetry Analytics Engine
 * Analyzes visitor queries across competency heatmaps, recruiter personas,
 * and portfolio documentation blindspots.
 */

const fs = require('fs');
const path = require('path');
const { getMetrics } = require('./metrics');
const { getEnrichedCandidates } = require('../scripts/review-candidates');

const CANDIDATES_PATH = path.join(__dirname, '..', 'data', 'candidate-cache.json');
const FAQ_PATH = path.join(__dirname, '..', 'data', 'faq-cache.json');

// Competency taxonomy definition
const COMPETENCY_TAXONOMY = [
  {
    id: 'applied_ai',
    name: 'Applied AI & MIRA Architecture',
    color: '#8B5CF6',
    regex: /\b(ai|artificial intelligence|llm(s)?|gemini|claude|chatgpt|agentic|prompt(ing)?|dpoe|mira|retrieval cache|orchestration)\b/i,
    description: 'Inquiries regarding conversational AI architectures, LLM orchestration, and MIRA DPOE engine'
  },
  {
    id: 'academic_research',
    name: 'Academic & Applied Research',
    color: '#EC4899',
    regex: /\b(research|paper(s)?|publication(s)?|study|studies|ssrn|researchgate|transit|intermodal|spaulding|manuscript|academic)\b/i,
    description: 'Inquiries about published papers on SSRN/ResearchGate, transit corridors, and student analytics'
  },
  {
    id: 'bi_powerbi',
    name: 'Power BI & Visual Analytics',
    color: '#F59E0B',
    regex: /\b(power\s*bi|dax|dashboard(s)?|tableau|power query|bi tool(s)?|visual(s|ization)?|kpi(s)?|reports|reporting)\b/i,
    description: 'Inquiries on Power BI dashboards, advanced DAX measures, Power BI Service, and Tableau visuals'
  },
  {
    id: 'data_engineering',
    name: 'Data Engineering & SQL',
    color: '#3B82F6',
    regex: /\b(sql|mysql|postgres|postgresql|database(s)?|schema(s)?|etl|pipeline(s)?|ingestion|warehouse|airflow|fabric|data engineering)\b/i,
    description: 'Inquiries regarding relational schemas, automated ETL pipelines, data cleaning, and warehousing'
  },
  {
    id: 'education_credentials',
    name: 'Education & Qualifications',
    color: '#10B981',
    regex: /\b(degree(s)?|education|university|college|snhu|kepler|gpa|cbe|credential(s)?|qualification(s)?|bachelor|associate|wqu|worldquant)\b/i,
    description: 'Inquiries on US-accredited SNHU CBE degrees, Kepler College, and WorldQuant Applied AI'
  },
  {
    id: 'consulting_simulations',
    name: 'Consulting & Simulations',
    color: '#6366F1',
    regex: /\b(ashesi|ranking|collaborative|heesa|forage|pwc|deloitte|accenture|simulation(s)?|british airways|tata)\b/i,
    description: 'Inquiries on the Ashesi ranking system and enterprise job simulations (PwC, Deloitte, Accenture)'
  },
  {
    id: 'leadership_problem_solving',
    name: 'Leadership & Problem Solving',
    color: '#14B8A6',
    regex: /\b(team|leader(ship)?|mentor|solve|problem|organisation|organization|impact|stress|culture|collaborat(e|ion))\b/i,
    description: 'Inquiries assessing team collaboration, mentoring, high-stress problem solving, and culture add'
  }
];

// Persona classification definitions
const PERSONA_DEFINITIONS = [
  {
    id: 'tech_lead',
    name: 'Technical Hiring Manager',
    subtitle: 'Lead Engineers & Architects',
    badge: 'TECHNICAL LEAD',
    badgeClass: 'badge-purple',
    regex: /\b(dax|sql|schema|pipeline|etl|api|measure(s)?|rls|rankx|python|pandas|script|code|architecture|data engineering|backend|postgres|mysql|query|algorithm)\b/i
  },
  {
    id: 'hr_recruiter',
    name: 'Talent Acquisition',
    subtitle: 'HR Recruiters & Sourcers',
    badge: 'HR / RECRUITER',
    badgeClass: 'badge-blue',
    regex: /\b(degree|education|credentials|qualification(s)?|certif(icate|ication)|resume|cv|location|nairobi|experience|hire|hiring|contact|email|available|work with|notice period)\b/i
  },
  {
    id: 'executive',
    name: 'Executive / Client',
    subtitle: 'Directors & Stakeholders',
    badge: 'EXECUTIVE / STAKEHOLDER',
    badgeClass: 'badge-amber',
    regex: /\b(impact|roi|cost|business|strategic|leadership|manage|stakeholder|institutional|benchmarking|deliverable(s)?|consulting|client|value add)\b/i
  },
  {
    id: 'academic',
    name: 'Academic / Researcher',
    subtitle: 'Research Reviewers & Scholars',
    badge: 'ACADEMIC / SCHOLAR',
    badgeClass: 'badge-pink',
    regex: /\b(methodology|peer-reviewed|ssrn|researchgate|sample size|spss|hypothesis|regression|survey|statistical|paper|citation(s)?|preprint)\b/i
  }
];

// Blindspot thematic cluster rules
const BLINDSPOT_CLUSTERS = [
  {
    id: 'cloud_infra',
    topic: 'Cloud Infrastructure & Lakehouse (Fabric / AWS)',
    keywords: ['fabric', 'azure', 'aws', 'cloud', 'lakehouse', 'spark', 'snowflake', 'databricks'],
    recommendation: 'Add documentation on Microsoft Fabric ingestion pipelines and cloud database connectors.'
  },
  {
    id: 'cert_roadmap',
    topic: 'Active Certification Timelines (PL-300 / WQU)',
    keywords: ['pl-300', 'certification', 'exam', 'timeline', 'completion date', 'worldquant graduate'],
    recommendation: 'Highlight expected completion dates and syllabus scope for WorldQuant Applied AI and PL-300.'
  },
  {
    id: 'team_leadership',
    topic: 'Cross-Functional Team Collaboration & Remote Agility',
    keywords: ['team', 'lead', 'stress', 'mentor', 'remote', 'timezone', 'agile', 'scrum'],
    recommendation: 'Provide explicit case study examples of leading data sprints across distributed cohorts.'
  },
  {
    id: 'python_stack',
    topic: 'Python Machine Learning Libraries (scikit-learn / stats)',
    keywords: ['python', 'scikit', 'machine learning', 'model', 'pandas', 'numpy', 'forecast'],
    recommendation: 'Include dedicated code architecture snippets of predictive models in the #skills section.'
  }
];

function loadJsonSafely(filePath, fallback = []) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (err) {
    console.warn(`[RecruiterAnalytics] Could not load ${filePath}:`, err.message);
  }
  return fallback;
}

/**
 * Generates comprehensive Recruiter Intent and Telemetry Analytics
 */
function generateRecruiterAnalytics() {
  let candidates = [];
  try {
    candidates = getEnrichedCandidates();
  } catch (err) {
    candidates = loadJsonSafely(CANDIDATES_PATH, []);
  }
  const faqs = loadJsonSafely(FAQ_PATH, []);
  const liveMetrics = getMetrics();

  const totalQueries = candidates.length;

  // 1. Competency Demand Frequency
  const competencyCounts = {};
  COMPETENCY_TAXONOMY.forEach(c => {
    competencyCounts[c.id] = 0;
  });
  let generalProfileCount = 0;

  candidates.forEach(cand => {
    const q = cand.originalQuery || '';
    let matched = false;
    COMPETENCY_TAXONOMY.forEach(comp => {
      if (comp.regex.test(q)) {
        competencyCounts[comp.id]++;
        matched = true;
      }
    });
    if (!matched) generalProfileCount++;
  });

  const competencyHeatmap = COMPETENCY_TAXONOMY.map(c => {
    const count = competencyCounts[c.id];
    const percentage = totalQueries > 0 ? Number(((count / totalQueries) * 100).toFixed(1)) : 0;
    return {
      id: c.id,
      name: c.name,
      color: c.color,
      description: c.description,
      count,
      percentage
    };
  }).sort((a, b) => b.count - a.count);

  // 2. Recruiter Persona Profiling
  const personaCounts = {
    tech_lead: 0,
    hr_recruiter: 0,
    executive: 0,
    academic: 0,
    general_visitor: 0
  };

  candidates.forEach(cand => {
    const q = cand.originalQuery || '';
    let matchedPersona = false;
    for (const p of PERSONA_DEFINITIONS) {
      if (p.regex.test(q)) {
        personaCounts[p.id]++;
        matchedPersona = true;
        break;
      }
    }
    if (!matchedPersona) personaCounts.general_visitor++;
  });

  const personaBreakdown = PERSONA_DEFINITIONS.map(p => {
    const count = personaCounts[p.id];
    const percentage = totalQueries > 0 ? Number(((count / totalQueries) * 100).toFixed(1)) : 0;
    return {
      id: p.id,
      name: p.name,
      subtitle: p.subtitle,
      badge: p.badge,
      badgeClass: p.badgeClass,
      count,
      percentage
    };
  }).concat([
    {
      id: 'general_visitor',
      name: 'General Explorer',
      subtitle: 'Exploratory & Background Visitors',
      badge: 'EXPLORER',
      badgeClass: 'badge-gray',
      count: personaCounts.general_visitor,
      percentage: totalQueries > 0 ? Number(((personaCounts.general_visitor / totalQueries) * 100).toFixed(1)) : 0
    }
  ]).sort((a, b) => b.count - a.count);

  // 3. Blindspots & Gap Clustering
  const ungroundedOrReviewQueries = candidates.filter(c => {
    return c.classification === 'REQUIRES_REVIEW' ||
           c.classification === 'OUT_OF_SCOPE' ||
           (typeof c.confidenceScore === 'number' && c.confidenceScore < 0.75);
  });

  const blindspotClusters = BLINDSPOT_CLUSTERS.map(cluster => {
    const matchedItems = ungroundedOrReviewQueries.filter(c => {
      const q = (c.originalQuery || '').toLowerCase();
      return cluster.keywords.some(kw => q.includes(kw));
    });

    return {
      id: cluster.id,
      topic: cluster.topic,
      matchedQueriesCount: matchedItems.length,
      sampleQueries: matchedItems.slice(0, 4).map(c => c.originalQuery),
      recommendation: cluster.recommendation
    };
  }).filter(c => c.matchedQueriesCount > 0)
    .sort((a, b) => b.matchedQueriesCount - a.matchedQueriesCount);

  // 4. Recent Queries Sample with Persona & Competency Tagging
  const recentTaggedQueries = candidates.slice(-25).reverse().map(cand => {
    const q = cand.originalQuery || '';

    // Detect persona
    let assignedPersona = 'General Explorer';
    for (const p of PERSONA_DEFINITIONS) {
      if (p.regex.test(q)) {
        assignedPersona = p.name;
        break;
      }
    }

    // Detect competencies
    const matchedCompetencies = [];
    COMPETENCY_TAXONOMY.forEach(comp => {
      if (comp.regex.test(q)) matchedCompetencies.push(comp.name);
    });

    return {
      id: cand.id,
      query: q,
      persona: assignedPersona,
      competencies: matchedCompetencies.length > 0 ? matchedCompetencies : ['General Career Profile'],
      source: cand.source || 'gemini-fallback',
      confidenceScore: cand.confidenceScore || 0.85,
      createdAt: cand.createdAt || new Date().toISOString()
    };
  });

  return {
    summary: {
      totalAnalyzedQueries: totalQueries,
      totalVerifiedFaqs: faqs.length,
      topCompetency: competencyHeatmap[0] ? competencyHeatmap[0].name : 'Applied AI & MIRA',
      topPersona: personaBreakdown[0] ? personaBreakdown[0].name : 'General Explorer',
      totalBlindspotQueries: ungroundedOrReviewQueries.length,
      cacheHitRatio: liveMetrics.cacheHitRatio || '95.0%',
      geminiAvoidanceRatio: liveMetrics.geminiAvoidanceRatio || '95.0%'
    },
    competencyHeatmap,
    personaBreakdown,
    blindspotClusters,
    recentTaggedQueries
  };
}

module.exports = {
  generateRecruiterAnalytics,
  COMPETENCY_TAXONOMY,
  PERSONA_DEFINITIONS
};
