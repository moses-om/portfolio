/**
 * Dynamic HTML Portfolio Parser for MIRA Intelligence
 * Extracts live portfolio content directly from index.html in real time.
 * Caches in-memory and automatically re-parses whenever index.html is modified.
 */

const fs = require('fs');
const path = require('path');
const baselinePortfolio = require('../data/portfolio');

// Resolve path to root index.html
const possibleIndexPaths = [
  path.join(__dirname, '../../index.html'),
  path.join(__dirname, '../index.html'),
  path.join(__dirname, '../public/index.html'),
  path.join(process.cwd(), 'index.html'),
  path.join(process.cwd(), '../index.html')
];

let cachedData = null;
let lastMtime = 0;
let resolvedPath = null;

function getIndexPath() {
  if (resolvedPath && fs.existsSync(resolvedPath)) return resolvedPath;
  for (const p of possibleIndexPaths) {
    if (fs.existsSync(p)) {
      resolvedPath = p;
      return p;
    }
  }
  return null;
}

function decodeHtml(html) {
  if (!html) return '';
  return html
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/<br\s*[\/]?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSection(html, sectionId) {
  const regex = new RegExp(`<section[^>]*id=["']${sectionId}["'][^>]*>([\\s\\S]*?)<\\/section>`, 'i');
  const match = html.match(regex);
  return match ? match[1] : '';
}

function parseExperienceTimeline(expHtml) {
  if (!expHtml) return [];
  const items = [];
  const itemRegex = /<div class="timeline-item[^"]*">([\s\S]*?)<\/div>(?=\s*(?:<!--[\s\S]*?-->\s*)*<(?:div class="timeline-item|\/div))/gi;
  let match;

  while ((match = itemRegex.exec(expHtml)) !== null) {
    const block = match[1];
    
    const dateMatch = block.match(/<div class="timeline-date">([\s\S]*?)<\/div>/i);
    const roleMatch = block.match(/<div class="timeline-role">([\s\S]*?)<\/div>/i);
    const orgMatch = block.match(/<div class="timeline-org">([\s\S]*?)<\/div>/i);
    const leadMatch = block.match(/<div class="timeline-lead">([\s\S]*?)<\/div>/i);

    const points = [];
    const pointRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
    let pMatch;
    while ((pMatch = pointRegex.exec(block)) !== null) {
      const cleanPoint = decodeHtml(pMatch[1]);
      if (cleanPoint) points.push(cleanPoint);
    }

    const role = decodeHtml(roleMatch ? roleMatch[1] : '');
    const org = decodeHtml(orgMatch ? orgMatch[1] : '');
    const date = decodeHtml(dateMatch ? dateMatch[1] : '');
    const lead = decodeHtml(leadMatch ? leadMatch[1] : '');

    // Exclude education / certification entries from professional experience array
    if (role && !role.toLowerCase().includes('bachelor') && !role.toLowerCase().includes('associate') && !role.toLowerCase().includes('degree') && !role.toLowerCase().includes('train-the-trainer') && !role.toLowerCase().includes('graduate certificate') && !role.toLowerCase().includes('applied ai')) {
      items.push({
        role,
        organization: org,
        period: date,
        lead,
        highlights: points
      });
    }
  }

  return items;
}

function parseEducationTimeline(expHtml) {
  if (!expHtml) return [];
  const eduItems = [];
  const itemRegex = /<div class="timeline-item[^"]*">([\s\S]*?)<\/div>(?=\s*(?:<!--[\s\S]*?-->\s*)*<(?:div class="timeline-item|\/div))/gi;
  let match;

  while ((match = itemRegex.exec(expHtml)) !== null) {
    const block = match[1];
    const roleMatch = block.match(/<div class="timeline-role">([\s\S]*?)<\/div>/i);
    const role = decodeHtml(roleMatch ? roleMatch[1] : '');

    if (role && (role.toLowerCase().includes('bachelor') || role.toLowerCase().includes('business management') || role.toLowerCase().includes('degree') || role.toLowerCase().includes('graduate certificate') || role.toLowerCase().includes('applied ai'))) {
      const dateMatch = block.match(/<div class="timeline-date">([\s\S]*?)<\/div>/i);
      const orgMatch = block.match(/<div class="timeline-org">([\s\S]*?)<\/div>/i);

      const points = [];
      const pointRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
      let pMatch;
      while ((pMatch = pointRegex.exec(block)) !== null) {
        const cleanPoint = decodeHtml(pMatch[1]);
        if (cleanPoint) points.push(cleanPoint);
      }

      eduItems.push({
        degree: role,
        institution: decodeHtml(orgMatch ? orgMatch[1] : ''),
        period: decodeHtml(dateMatch ? dateMatch[1] : ''),
        highlights: points
      });
    }
  }

  return eduItems;
}

function parseResearchCards(researchHtml) {
  if (!researchHtml) return [];
  const cards = [];
  const cardRegex = /<div class="research-card[^"]*">([\s\S]*?)<\/div>\s*<\/div>/gi;
  let match;

  while ((match = cardRegex.exec(researchHtml)) !== null) {
    const block = match[1];
    const titleMatch = block.match(/<h3 class="research-card-title">([\s\S]*?)<\/h3>/i);
    const typeMatch = block.match(/<span class="research-card-type">([\s\S]*?)<\/span>/i);
    const descMatch = block.match(/<p class="research-card-desc">([\s\S]*?)<\/p>/i);
    const yearMatch = block.match(/<span class="research-card-year">([\s\S]*?)<\/span>/i);

    const title = decodeHtml(titleMatch ? titleMatch[1] : '');
    if (title) {
      cards.push({
        title,
        type: decodeHtml(typeMatch ? typeMatch[1] : ''),
        summary: decodeHtml(descMatch ? descMatch[1] : ''),
        year: decodeHtml(yearMatch ? yearMatch[1] : '2023')
      });
    }
  }

  return cards;
}

function loadResearchPapersJson() {
  const candidates = [
    path.join(__dirname, '../../data/research-papers.json'),
    path.join(__dirname, '../data/research-papers.json'),
    path.join(__dirname, 'data/research-papers.json'),
    path.join(process.cwd(), 'data/research-papers.json'),
    path.join(process.cwd(), '../data/research-papers.json')
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
      } catch (e) { }
    }
  }
  return null;
}

function parseSkills(skillsHtml) {
  if (!skillsHtml) return null;
  const categories = [];
  const cardRegex = /<div class="skill-card[^"]*">([\s\S]*?)<\/div>\s*<\/div>/gi;
  let match;

  while ((match = cardRegex.exec(skillsHtml)) !== null) {
    const block = match[1];
    const nameMatch = block.match(/<div class="skill-name">([\s\S]*?)<\/div>/i);
    const descMatch = block.match(/<div class="skill-desc">([\s\S]*?)<\/div>/i);

    const pills = [];
    const pillRegex = /<span class="skill-pill">([\s\S]*?)<\/span>/gi;
    let pMatch;
    while ((pMatch = pillRegex.exec(block)) !== null) {
      const pill = decodeHtml(pMatch[1]);
      if (pill) pills.push(pill);
    }

    const name = decodeHtml(nameMatch ? nameMatch[1] : '');
    if (name) {
      categories.push({
        name,
        description: decodeHtml(descMatch ? descMatch[1] : ''),
        tools: pills
      });
    }
  }

  return categories.length > 0 ? categories : null;
}

function parseHtmlPortfolio(htmlContent) {
  try {
    const expHtml = extractSection(htmlContent, 'experience');
    const researchHtml = extractSection(htmlContent, 'research');
    const skillsHtml = extractSection(htmlContent, 'skills');

    const liveExperience = parseExperienceTimeline(expHtml);
    const liveEducation = parseEducationTimeline(expHtml);
    const liveResearch = parseResearchCards(researchHtml);
    const liveSkills = parseSkills(skillsHtml);
    const researchPapersData = loadResearchPapersJson();

    // Deep merge with baseline structure
    const merged = structuredClone(baselinePortfolio);

    if (liveExperience.length > 0) {
      merged.experience = liveExperience;
    }
    if (liveEducation.length > 0) {
      merged.education = liveEducation;
    }
    if (liveResearch.length > 0) {
      merged.research = liveResearch;
    }
    if (researchPapersData) {
      merged.researchPapersDetailed = researchPapersData;
    }
    if (liveSkills) {
      merged.parsedSkills = liveSkills;
    }

    return merged;
  } catch (err) {
    console.warn('[HTML Parser] Error parsing index.html, falling back to portfolio.js:', err.message);
    return baselinePortfolio;
  }
}

/**
 * Returns the live portfolio data.
 * Re-parses automatically if index.html was modified on disk.
 */
function getLivePortfolioData() {
  const indexPath = getIndexPath();
  if (!indexPath) {
    return baselinePortfolio;
  }

  try {
    const stats = fs.statSync(indexPath);
    if (!cachedData || stats.mtimeMs !== lastMtime) {
      const content = fs.readFileSync(indexPath, 'utf8');
      cachedData = parseHtmlPortfolio(content);
      lastMtime = stats.mtimeMs;
      console.log(`[HTML Parser] Successfully parsed live portfolio knowledge from ${path.basename(indexPath)} (${stats.mtime.toLocaleTimeString()})`);
    }
    return cachedData;
  } catch (err) {
    console.warn('[HTML Parser] Could not read index.html, using baseline portfolio.js:', err.message);
    return baselinePortfolio;
  }
}

module.exports = {
  getLivePortfolioData,
  parseHtmlPortfolio
};
