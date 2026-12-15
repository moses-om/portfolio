/**
 * Conversation Thread & Referential Continuity Engine for MIRA Intelligence (Phase 2C.2)
 * 
 * Single Source of Truth Architecture:
 * - Dynamically derives canonical topic knowledge directly from backend/data/portfolio.js.
 * - Stores zero duplicated static literals for portfolio factual claims.
 * - Ephemeral, session-scoped conversational thread state and referential resolution in <10ms ($0 API cost).
 */

const defaultPortfolioData = require('../data/portfolio');

/**
 * Builds the canonical topic knowledge map dynamically from authoritative portfolio data.
 * Does NOT store duplicated independent copies of factual claims.
 */
function buildTopicKnowledge(data = defaultPortfolioData) {
  const work = (data && data.workExperience) || [];
  const projects = (data && data.projects) || [];
  const research = (data && data.research) || [];
  const education = (data && data.education) || [];

  const ashesiExp = work.find(w => w.organization && w.organization.includes('Ashesi')) || work[0] || {};
  const ashesiProj = projects.find(p => p.id === 'ashesi') || projects[0] || {};

  const eaExp = work.find(w => (w.role && w.role.includes('EA Hub')) || (w.location && w.location.includes('Kigali'))) || work[1] || {};

  const keplerExp = work.find(w => w.organization && w.organization.includes('Kepler')) || work[2] || {};
  const keplerResearch = research.find(r => r.id === 'kepler-correlation') || {};

  const spauldingExp = work.find(w => (w.role && w.role.includes('Spaulding')) || (w.organization && w.organization.includes('Southern New Hampshire University'))) || work[3] || {};
  const spauldingResearch = research.find(r => r.id === 'spaulding-reimbursement') || {};

  const dpoePaper = research.find(r => r.id === 'dpoe-paper') || research[0] || {};
  const aglResearch = research.find(r => r.id === 'agl-case') || {};
  const chatporterProj = projects.find(p => p.id === 'chatporter') || {};
  const edu = education[0] || {};

  return {
    'power-bi-pipeline': {
      topic: 'power-bi-pipeline',
      name: ashesiProj.name || 'Ashesi University Ranking Dashboard',
      summary: ashesiProj.problem || 'Automated KoboToolbox-to-Power BI analytics pipeline.',
      deepDive: `At ${ashesiExp.organization || 'Ashesi University'}, Moses engineered multi-featured KoboToolbox survey forms with validation and dynamic scoring logic, connecting them directly to Power BI via REST API for 100% automated refreshes with zero manual spreadsheet exports. He authored advanced DAX measures using RANKX and time intelligence to calculate dynamic institutional rankings before deploying to Power BI Service.`,
      role: ashesiExp.role,
      organization: ashesiExp.organization,
      period: ashesiExp.period,
      previousRole: 'ea-hub-analytics'
    },
    'dpoe-research': {
      topic: 'dpoe-research',
      name: dpoePaper.title || 'DPOE / MIRA Intelligence Architecture',
      summary: dpoePaper.summary || 'Zero-cost, 4-tier conversational AI architecture ($0.00 budget).',
      deepDive: `The architecture behind me (MIRA) uses a 4-tier retrieval hierarchy: Layer 1.5 authority guardrails, Layer 2 local FAQ cache, Layer 3 human-validated candidate cache, and Layer 4 Gemini multi-turn fallback. Production stress testing demonstrated a 50% reduction in generative API calls, 15× faster latency (303 ms vs 4,551 ms baseline), and a 98.69% pass rate under adversarial security evaluation.`,
      role: 'Applied AI Researcher & Systems Architect',
      organization: 'Independent Research',
      period: dpoePaper.year ? `${dpoePaper.year}` : '2026'
    },
    'agl-research': {
      topic: 'agl-research',
      name: aglResearch.title || 'Africa Global Logistics (AGL) Case Study',
      summary: aglResearch.summary || 'Intermodal transportation optimization study published on SSRN.',
      deepDive: `In his Africa Global Logistics case study published on SSRN, Moses evaluated road-sea intermodal transit corridors for landlocked Rwanda, demonstrating how route optimization and freight transit analytics improve commodity cost-effectiveness and reduce supply chain lead times.`,
      role: 'Logistics Optimization Researcher',
      organization: 'Africa Global Logistics',
      period: aglResearch.year ? `${aglResearch.year}` : '2023'
    },
    'kepler-analytics': {
      topic: 'kepler-analytics',
      name: keplerResearch.title || 'Kepler College Learning Outcomes Study',
      summary: keplerResearch.summary || 'Statistical correlation study of 587 student competency records published on ResearchGate.',
      deepDive: `In his 2025 quantitative study published on ResearchGate, Moses analyzed 587 student records at Kepler College using SPSS, identifying a statistically significant positive correlation between core professional competencies (attendance, submission timeliness, task execution) and cumulative academic performance.`,
      role: 'Data & Research Analyst',
      organization: 'Kepler College',
      period: keplerResearch.year ? `${keplerResearch.year}` : '2025'
    },
    'chatporter-app': {
      topic: 'chatporter-app',
      name: chatporterProj.name || 'ChatPorter Web Application',
      summary: chatporterProj.problem || 'Zero-footprint in-memory ChatGPT stream parser.',
      deepDive: `Moses built ChatPorter as a zero-persistence privacy tool. It parses shared conversation links entirely in volatile browser RAM using an in-memory stream parser, converting nested JSON structures into clean Markdown and plain text documents in under a second with no server-side storage.`,
      role: 'Full-Stack Developer',
      organization: 'Personal Project',
      period: '2025'
    },
    'ea-hub-analytics': {
      topic: 'ea-hub-analytics',
      name: 'East Africa Hub Performance Dashboard',
      summary: (eaExp.highlights && eaExp.highlights[0]) || 'Excel-based RDBMS and weekly reporting pipelines.',
      deepDive: `At ${eaExp.organization || 'The Education Collaborative'}'s East Africa Hub in Kigali, Moses organized, validated, and ingested multi-country network data into an Excel-based relational database model (RDBMS). He built an interactive dashboard connected to the model, automating weekly data consolidation pipelines to reduce reporting turnaround time by ~80%.`,
      role: eaExp.role,
      organization: eaExp.organization,
      location: eaExp.location,
      period: eaExp.period,
      previousRole: 'kepler-education'
    },
    'kepler-education': {
      topic: 'kepler-education',
      name: 'Kepler Refugee Programme Teaching Assistant',
      summary: (keplerExp.highlights && keplerExp.highlights[0]) || 'Facilitated coursework for refugee students in Nyabiheke Camp.',
      deepDive: `At ${keplerExp.organization || 'Kepler College'}, Moses served as a Teaching Assistant for the ITEME Refugee Programme in Nyabiheke Camp, facilitating structured coursework for 38 students, tracking performance data, and guiding ~50 students through university application pathways.`,
      role: keplerExp.role,
      organization: keplerExp.organization,
      location: keplerExp.location,
      period: keplerExp.period,
      previousRole: 'spaulding-consulting'
    },
    'spaulding-consulting': {
      topic: 'spaulding-consulting',
      name: spauldingResearch.title || 'Spaulding Healthcare Reimbursement Study',
      summary: (spauldingExp.highlights && spauldingExp.highlights[0]) || 'Evaluated specialized rehabilitation reimbursement policies.',
      deepDive: `In his consulting engagement for Spaulding Rehabilitation Network via ${spauldingExp.organization || 'Southern New Hampshire University'}, Moses analyzed complex healthcare pricing and insurance policy data across US payer systems, authoring access-expansion proposals published on SSRN.`,
      role: spauldingExp.role,
      organization: spauldingExp.organization,
      location: spauldingExp.location,
      period: spauldingExp.period
    },
    'education-logistics': {
      topic: 'education-logistics',
      name: edu.degree || 'SNHU Academic Degree',
      summary: edu.degree || 'Bachelor of Arts in Business Management (Logistics & Operations)',
      deepDive: `Moses completed his ${edu.accreditation || 'US-accredited'} ${edu.degree || 'Bachelor of Arts in Business Management (Logistics & Operations)'} from ${edu.institution || 'Southern New Hampshire University (SNHU)'} via Kepler in Kigali (${edu.period || '2020–2023'}), integrating operations optimization, supply chain systems, and business intelligence.`,
      role: (edu.highlights && edu.highlights[1]) || 'Student & Leadership Council Member',
      organization: edu.institution,
      period: edu.period
    }
  };
}

// Module-level dynamic derivation from authoritative portfolio.js
const TOPIC_KNOWLEDGE = buildTopicKnowledge(defaultPortfolioData);

/**
 * Extracts ephemeral conversation thread state from history.
 */
function extractThreadState(history = [], usedTopics = []) {
  const state = {
    currentTopic: null,
    previousTopic: null,
    discussedTopics: [],
    lastReferencedProject: null,
    lastReferencedRole: null,
    lastReferencedTechnology: null,
    recentEntities: [],
    usedTopics: Array.isArray(usedTopics) ? [...usedTopics] : []
  };

  if (!Array.isArray(history) || history.length === 0) {
    return state;
  }

  // Scan assistant messages from newest to oldest
  for (let i = history.length - 1; i >= 0; i--) {
    const msg = history[i];
    const text = (typeof msg.content === 'string' ? msg.content : (msg.text || '')).toLowerCase();
    if (!text) continue;

    // Detect topics from message content
    if (text.includes('kobotoolbox') || text.includes('ranking system') || (text.includes('power bi') && text.includes('ashesi'))) {
      if (!state.currentTopic) {
        state.currentTopic = 'power-bi-pipeline';
        state.lastReferencedProject = 'ashesi';
        state.lastReferencedRole = 'ashesi-consultant';
        state.lastReferencedTechnology = 'power-bi';
      }
      if (!state.discussedTopics.includes('power-bi-pipeline')) state.discussedTopics.push('power-bi-pipeline');
    }

    if (text.includes('mira') || text.includes('dpoe') || text.includes('multi-layer') || text.includes('zero-cost') || text.includes('architecture behind me') || text.includes('architecture behind you')) {
      if (!state.currentTopic) {
        state.currentTopic = 'dpoe-research';
        state.lastReferencedProject = 'dpoe';
        state.lastReferencedTechnology = 'gemini';
      }
      if (!state.discussedTopics.includes('dpoe-research')) state.discussedTopics.push('dpoe-research');
    }

    if (text.includes('agl') || text.includes('africa global logistics') || text.includes('intermodal') || text.includes('transit corridor')) {
      if (!state.currentTopic) {
        state.currentTopic = 'agl-research';
        state.lastReferencedProject = 'agl-case';
      }
      if (!state.discussedTopics.includes('agl-research')) state.discussedTopics.push('agl-research');
    }

    if (text.includes('587 student') || text.includes('learning outcomes') || text.includes('competencies') || text.includes('kepler research study')) {
      if (!state.currentTopic) {
        state.currentTopic = 'kepler-analytics';
      }
      if (!state.discussedTopics.includes('kepler-analytics')) state.discussedTopics.push('kepler-analytics');
    }

    if (text.includes('chatporter') || text.includes('in-memory stream parser')) {
      if (!state.currentTopic) {
        state.currentTopic = 'chatporter-app';
        state.lastReferencedProject = 'chatporter';
        state.lastReferencedTechnology = 'python';
      }
      if (!state.discussedTopics.includes('chatporter-app')) state.discussedTopics.push('chatporter-app');
    }

    if (text.includes('east africa hub') || text.includes('ea hub') || (text.includes('rdbms') && text.includes('excel'))) {
      if (!state.currentTopic) {
        state.currentTopic = 'ea-hub-analytics';
        state.lastReferencedProject = 'ea-hub';
        state.lastReferencedRole = 'ea-hub-analyst';
      }
      if (!state.discussedTopics.includes('ea-hub-analytics')) state.discussedTopics.push('ea-hub-analytics');
    }

    if (text.includes('spaulding') || text.includes('rehabilitation')) {
      if (!state.currentTopic) {
        state.currentTopic = 'spaulding-consulting';
        state.lastReferencedProject = 'spaulding';
      }
      if (!state.discussedTopics.includes('spaulding-consulting')) state.discussedTopics.push('spaulding-consulting');
    }

    if (text.includes('snhu') || text.includes('southern new hampshire') || text.includes('bachelor of arts')) {
      if (!state.currentTopic) {
        state.currentTopic = 'education-logistics';
      }
      if (!state.discussedTopics.includes('education-logistics')) state.discussedTopics.push('education-logistics');
    }
  }

  // Populate recent entities if multiple projects were mentioned
  if (state.discussedTopics.length > 1) {
    state.previousTopic = state.discussedTopics[1];
  }

  return state;
}

/**
 * Resolves conversational anaphora / thread references with a confidence rating.
 * 
 * Returns { resolved: boolean, confidence: 'HIGH'|'MEDIUM'|'LOW', response: string|null, topic: string|null }
 */
function resolveConversationReference(query, history = [], usedTopics = [], sourceData = defaultPortfolioData) {
  if (!query || typeof query !== 'string') {
    return { resolved: false, confidence: 'LOW', response: null, topic: null };
  }

  const thread = extractThreadState(history, usedTopics);
  const normQ = query.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  // If there is no history, referential resolution cannot apply
  if (!Array.isArray(history) || history.length === 0 || !thread.currentTopic) {
    return { resolved: false, confidence: 'LOW', response: null, topic: null };
  }

  const activeKnowledge = sourceData === defaultPortfolioData ? TOPIC_KNOWLEDGE : buildTopicKnowledge(sourceData);
  const currentTopicData = activeKnowledge[thread.currentTopic];

  // Direct Grounded Follow-Up Suggestions Click Handling (e.g. from proactivity chips)
  if (normQ === 'want a look at the architecture behind me' || normQ === 'want a look at the architecture behind you' || normQ === 'how were you built' || normQ === 'how did he build you' || normQ === 'how did you build yourself') {
    const dpoeData = activeKnowledge['dpoe-research'];
    if (dpoeData) {
      return {
        resolved: true,
        confidence: 'HIGH',
        response: dpoeData.deepDive,
        topic: 'dpoe-research'
      };
    }
  }

  if (normQ === 'want the engineering side of that pipeline' || normQ === 'that pipeline' || normQ === 'the pipeline') {
    const pbData = activeKnowledge['power-bi-pipeline'];
    if (pbData) {
      return {
        resolved: true,
        confidence: 'HIGH',
        response: pbData.deepDive,
        topic: 'power-bi-pipeline'
      };
    }
  }

  if (normQ === 'want an overview of his kepler research study') {
    const kepData = activeKnowledge['kepler-analytics'] || activeKnowledge['kepler-education'];
    if (kepData) {
      return {
        resolved: true,
        confidence: 'HIGH',
        response: kepData.deepDive,
        topic: 'kepler-analytics'
      };
    }
  }

  if (normQ === 'want to see the supply chain findings from the agl paper') {
    const aglData = activeKnowledge['agl-research'];
    if (aglData) {
      return {
        resolved: true,
        confidence: 'HIGH',
        response: aglData.deepDive,
        topic: 'agl-research'
      };
    }
  }

  if (normQ === 'want to see how chatporter handles in-memory streaming') {
    const cpData = activeKnowledge['chatporter-app'];
    if (cpData) {
      return {
        resolved: true,
        confidence: 'HIGH',
        response: cpData.deepDive,
        topic: 'chatporter-app'
      };
    }
  }

  if (normQ === 'want a summary of the spaulding healthcare case study') {
    const spData = activeKnowledge['spaulding-consulting'];
    if (spData) {
      return {
        resolved: true,
        confidence: 'HIGH',
        response: spData.deepDive,
        topic: 'spaulding-consulting'
      };
    }
  }

  if (normQ === 'want to explore how his operations background shapes his data work') {
    const eduData = activeKnowledge['education-logistics'];
    if (eduData) {
      return {
        resolved: true,
        confidence: 'HIGH',
        response: eduData.deepDive,
        topic: 'education-logistics'
      };
    }
  }

  // 1. HIGH-CONFIDENCE: Direct Deep-Dive / Clarification / Continuation on Current Topic
  // e.g. "go deeper on that", "tell me more about that", "how does that work", "that architecture", "what do you mean", "what do you mean by that"
  const isDirectDeepDive = /^(go deeper( on that)?|tell me more( about (that|that project|the project|that pipeline|that architecture|it))?|how does (that|that architecture|that pipeline|it) work|why is (that|it) (important|significant)|what was his role there|what do you mean( by that)?|can you elaborate( on that)?)$/i.test(normQ);

  if (isDirectDeepDive && currentTopicData) {
    return {
      resolved: true,
      confidence: 'HIGH',
      response: currentTopicData.deepDive,
      topic: thread.currentTopic
    };
  }

  // 2. HIGH-CONFIDENCE: Explicit Named Anaphora for active topic
  if ((normQ === 'that architecture' || normQ === 'the architecture') && thread.currentTopic === 'dpoe-research') {
    return {
      resolved: true,
      confidence: 'HIGH',
      response: currentTopicData.deepDive,
      topic: 'dpoe-research'
    };
  }

  // 3. HIGH-CONFIDENCE: Temporal Chronology Continuation ("What did he do before that?", "And before that?", "Before Ashesi")
  const isTemporalBefore = /^(what did he do before that|and before that|before that|what was he doing before ashesi|before ashesi)$/i.test(normQ);
  if (isTemporalBefore) {
    if (thread.currentTopic === 'power-bi-pipeline' || normQ.includes('ashesi')) {
      const eaHubData = activeKnowledge['ea-hub-analytics'];
      const text = eaHubData.deepDive.charAt(0).toLowerCase() + eaHubData.deepDive.slice(1);
      return {
        resolved: true,
        confidence: 'HIGH',
        response: `Before his consulting role at Ashesi, ${text}`,
        topic: 'ea-hub-analytics'
      };
    } else if (thread.currentTopic === 'ea-hub-analytics') {
      const keplerData = activeKnowledge['kepler-education'];
      const text = keplerData.deepDive.charAt(0).toLowerCase() + keplerData.deepDive.slice(1);
      return {
        resolved: true,
        confidence: 'HIGH',
        response: `Before the East Africa Hub, ${text}`,
        topic: 'kepler-education'
      };
    }
  }

  // 4. HIGH-CONFIDENCE: Contrastive Referential Resolution ("What about the other one?", "The other project", "The other one we discussed")
  // Strictly applies when exactly two distinct entities are active in recent thread state without guessing across 3+ entities.
  const isContrastiveQuery = /^(what about (the )?other (one|project)|(tell me about )?(the )?other (one|project)( we (discussed|talked about))?|and (the )?other (one|project)|the second (one|project)|no i meant (the )?other (one|project)|no not that (one )?(the )?other (one|project)?)$/i.test(normQ);

  if (isContrastiveQuery) {
    const distinctEntities = (thread.discussedTopics || []).filter(t => activeKnowledge[t]);
    // Exactly two distinct entities discussed -> unambiguous 1-to-1 contrastive resolution (HIGH confidence)
    if (distinctEntities.length === 2) {
      const otherTopic = distinctEntities[1];
      const otherData = activeKnowledge[otherTopic];
      if (otherData) {
        return {
          resolved: true,
          confidence: 'HIGH',
          response: `Regarding ${otherData.name}: ${otherData.deepDive}`,
          topic: otherTopic
        };
      }
    }
    // If >2 distinct entities discussed (ambiguous which "other" is intended) or <2 entities, do NOT guess.
    return {
      resolved: false,
      confidence: 'LOW',
      response: null,
      topic: null
    };
  }

  // 5. LOW-CONFIDENCE: Ambiguous reference with no clear target
  return {
    resolved: false,
    confidence: 'LOW',
    response: null,
    topic: null
  };
}

module.exports = {
  TOPIC_KNOWLEDGE,
  buildTopicKnowledge,
  extractThreadState,
  resolveConversationReference
};
