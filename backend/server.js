const express = require('express');
const compression = require('compression');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { getSystemInstruction } = require('./prompts/system');
const { findBestFaqMatch, findBestCandidateMatch, DEFAULT_THRESHOLD, CANDIDATE_THRESHOLD } = require('./utils/cacheMatcher');
const { stageCandidate, loadCandidates } = require('./utils/candidateStore');
const { evaluateProactivity, isPurelyTerminal } = require('./utils/proactivityEngine');
const { resolveConversationReference } = require('./utils/conversationThread');
const { normalizeChatRequest } = require('./utils/chatRequest');
const { isLocalLauncherEnabled, validateLocalLauncherUrl, openLocalUrl } = require('./utils/localLauncher');
const { createRequestDeadline } = require('./utils/requestDeadline');
const { createRateLimiter } = require('./utils/rateLimiter');
const { detectAgenticAction } = require('./utils/agenticActionDetector');
const { generateRecruiterAnalytics } = require('./utils/recruiterAnalytics');
const {
  recordRequest,
  recordFaqHit,
  recordCandidateHit,
  recordGeminiCall,
  recordGeminiQuotaFailure,
  getMetrics
} = require('./utils/metrics');

let faqEntries = [];
try {
  faqEntries = require('./data/faq-cache.json');
} catch (e) {
  console.warn('[Cache] Warning: faq-cache.json could not be loaded. Local FAQ retrieval disabled.');
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = (process.env.PORT ? String(process.env.PORT).trim() : '') || 3001;

// Global response compression (Gzip/Deflate/Brotli) for text, JSON, HTML, CSS, and JS
app.use(compression());

// Centralized HTTP Security Headers Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// CORS configuration - allow local development, GitHub Pages production frontend, and Render production backend
const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
  'https://moses-om.github.io',
  'https://moses-ai-backend.onrender.com'
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1 || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      return callback(null, true);
    }
    return callback(new Error('CORS origin not allowed'), false);
  },
  credentials: true
}));

app.use(express.json({ limit: '64kb' }));

// Handle JSON body limit (413) and malformed syntax (400) gracefully
app.use((err, req, res, next) => {
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    return res.status(413).json({
      success: false,
      error: 'Payload too large. Request body exceeds the 64KB limit.'
    });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: 'Malformed JSON in request body. Please ensure valid JSON structure.'
    });
  }
  next(err);
});

const chatLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 30,
  message: 'Rate limit exceeded. Please wait a moment before sending another message.'
});

const publicProbeLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 120,
  message: 'Rate limit exceeded. Please reduce request frequency.'
});

/**
 * Admin Failed-Authentication Throttling Tracker
 */
const adminFailedAuth = new Map(); // IP -> Array<number> (timestamps of failed attempts)
const ADMIN_AUTH_WINDOW_MS = 300000; // 5 minutes
const MAX_ADMIN_FAILURES = 10;

const adminTimer = setInterval(() => {
  const now = Date.now();
  for (const [ip, timestamps] of adminFailedAuth.entries()) {
    const valid = timestamps.filter(t => now - t < ADMIN_AUTH_WINDOW_MS);
    if (valid.length === 0) adminFailedAuth.delete(ip);
    else adminFailedAuth.set(ip, valid);
  }
}, 60000);
adminTimer.unref();

function checkAdminFailedThrottling(clientIp, res) {
  const now = Date.now();
  let timestamps = adminFailedAuth.get(clientIp) || [];
  timestamps = timestamps.filter(t => now - t < ADMIN_AUTH_WINDOW_MS);
  if (timestamps.length >= MAX_ADMIN_FAILURES) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + ADMIN_AUTH_WINDOW_MS - now) / 1000));
    res.setHeader('Retry-After', retryAfterSec);
    res.status(429).json({
      success: false,
      error: 'Too many failed authentication attempts. Access temporarily suspended for 5 minutes.',
      retryAfter: retryAfterSec
    });
    return true;
  }
  return false;
}

function recordAdminAuthFailure(clientIp) {
  const now = Date.now();
  let timestamps = adminFailedAuth.get(clientIp) || [];
  timestamps = timestamps.filter(t => now - t < ADMIN_AUTH_WINDOW_MS);
  timestamps.push(now);
  adminFailedAuth.set(clientIp, timestamps);
}

function clearAdminAuthFailures(clientIp) {
  adminFailedAuth.delete(clientIp);
}

/**
 * Native Cookie Parser Helper (Zero Dependencies)
 */
function parseCookies(req) {
  const list = {};
  const cookieHeader = req.headers && req.headers.cookie;
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach(cookie => {
    let [name, ...rest] = cookie.split('=');
    name = name ? name.trim() : '';
    if (!name) return;
    const value = rest.join('=').trim();
    try {
      list[name] = decodeURIComponent(value);
    } catch (e) {
      list[name] = value;
    }
  });
  return list;
}

/**
 * In-Memory Session Store for Admin Governance Console (Zero Dependencies)
 */
const sessions = new Map(); // sessionId -> { username, createdAt, expiresAt }
const SESSION_TTL_MS = 28800000; // 8 hours (28,800,000 ms)
const MAX_SESSIONS = 1000;

const sessionCleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [sessionId, session] of sessions.entries()) {
    if (now >= session.expiresAt) {
      sessions.delete(sessionId);
    }
  }
}, 300000); // 5 minutes
sessionCleanupTimer.unref();

function createSession(username) {
  const sessionId = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  if (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (oldestKey) sessions.delete(oldestKey);
  }
  sessions.set(sessionId, {
    username,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS
  });
  return sessionId;
}

function getValidSession(sessionId) {
  if (!sessionId || typeof sessionId !== 'string') return null;
  const session = sessions.get(sessionId);
  if (!session) return null;
  if (Date.now() >= session.expiresAt) {
    sessions.delete(sessionId);
    return null;
  }
  return session;
}

function destroySession(sessionId) {
  if (sessionId && sessions.has(sessionId)) {
    sessions.delete(sessionId);
  }
}

/**
 * Native Scrypt Password Verification Helper (Zero Dependencies)
 */
function verifyPasswordScrypt(suppliedPassword, storedHash) {
  if (!suppliedPassword || typeof suppliedPassword !== 'string' || !storedHash || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedDerivedHex] = parts;
  if (!salt || !expectedDerivedHex) return false;

  try {
    const expectedBuffer = Buffer.from(expectedDerivedHex, 'hex');
    const derivedBuffer = crypto.scryptSync(suppliedPassword, salt, expectedBuffer.length);
    if (expectedBuffer.length !== derivedBuffer.length) return false;
    return crypto.timingSafeEqual(expectedBuffer, derivedBuffer);
  } catch (err) {
    return false;
  }
}

/**
 * Helper for timing-safe key verification
 */
function verifyTimingSafeKey(suppliedKey, expectedKey) {
  if (!suppliedKey || typeof suppliedKey !== 'string' || !expectedKey) return false;
  const expectedBuffer = Buffer.from(expectedKey, 'utf8');
  const suppliedBuffer = Buffer.from(suppliedKey.trim(), 'utf8');
  if (expectedBuffer.length !== suppliedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, suppliedBuffer);
}

/**
 * Helper to extract key from HTTP Basic Authentication header
 */
function extractBasicAuthKey(authHeader) {
  if (!authHeader || !authHeader.startsWith('Basic ')) return null;
  try {
    const credentials = Buffer.from(authHeader.split(' ')[1], 'base64').toString('utf8');
    const parts = credentials.split(':');
    const password = parts.length > 1 ? parts.slice(1).join(':') : parts[0];
    const username = parts.length > 1 ? parts[0] : '';
    return password || username;
  } catch (e) {
    return null;
  }
}

/**
 * Administrative Response Headers Middleware (no-store, private)
 */
function applyAdminHeaders(req, res, next) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
}

/**
 * Admin GUI CSP Middleware
 */
function applyAdminCsp(req, res, next) {
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self';");
  next();
}

// Protect Admin GUI static assets and root route with security & cache headers (No Basic Auth prompt)
app.use('/admin', applyAdminHeaders, applyAdminCsp);
app.use(express.static(path.join(__dirname, 'public')));
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin', 'index.html'));
});

// Offline Local AI Workbench & Code Consolidator
app.get(['/offline', '/offline/'], (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  res.sendFile(path.join(__dirname, 'public', 'offline', 'index.html'));
});

// Localhost Hub & Service Launcher Routes
app.get(['/hub', '/launcher'], (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'localhost-hub.html'));
});

function requireLocalLauncher(req, res, next) {
  if (!isLocalLauncherEnabled({
    remoteAddress: req.socket.remoteAddress
  })) {
    return res.status(404).json({ success: false, error: 'Local launcher is unavailable.' });
  }
  next();
}

app.post('/api/launcher/open-all', requireLocalLauncher, async (req, res) => {
  const urls = [
    `http://127.0.0.1:${PORT}/`,
    `http://127.0.0.1:${PORT}/offline/`,
    `http://127.0.0.1:${PORT}/admin/`
  ];
  let openedCount = 0;
  try {
    for (const url of urls) {
      await openLocalUrl(url);
      openedCount++;
    }
    return res.status(200).json({
      success: true,
      count: openedCount,
      message: 'All local services opened in the default browser.'
    });
  } catch (err) {
    console.error('[Launcher Error] Failed to open local browser URL:', err.message);
    return res.status(500).json({
      success: false,
      openedCount,
      error: `Could not open all local services: ${err.message}`
    });
  }
});

app.post('/api/launcher/open', requireLocalLauncher, async (req, res) => {
  const targetUrl = validateLocalLauncherUrl(req.body && req.body.url, PORT);
  if (!targetUrl) {
    return res.status(400).json({ success: false, error: 'Invalid or unauthorized local URL.' });
  }

  try {
    await openLocalUrl(targetUrl);
    return res.status(200).json({ success: true, url: targetUrl });
  } catch (err) {
    console.error('[Launcher Error] Failed to open local browser URL:', err.message);
    return res.status(500).json({ success: false, error: `Could not open local URL: ${err.message}` });
  }
});

// Read-only project file slice helper for Offline Consolidator
app.get('/api/offline/file', (req, res) => {
  try {
    const filename = req.query.file || 'index.html';
    const safeFiles = {
      'index.html': path.join(__dirname, '..', 'index.html'),
      'server.js': path.join(__dirname, 'server.js'),
      'package.json': path.join(__dirname, 'package.json')
    };
    const targetPath = safeFiles[filename];
    if (!targetPath || !fs.existsSync(targetPath)) {
      return res.status(404).json({ success: false, error: 'File not permitted or not found.' });
    }
    const content = fs.readFileSync(targetPath, 'utf8');
    const lines = content.split('\n');
    const startLine = Math.max(1, parseInt(req.query.start || '1', 10));
    const endLine = req.query.end ? Math.min(lines.length, parseInt(req.query.end, 10)) : lines.length;
    const slice = lines.slice(startLine - 1, endLine).join('\n');
    return res.status(200).json({
      success: true,
      file: filename,
      totalLines: lines.length,
      startLine,
      endLine,
      content: slice
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Protect sensitive backend directory, scripts, and internal configuration from static exposure
app.use(['/backend', '/.git', '/.github', '/.agents', '/backups', '/scratch'], (req, res) => {
  return res.status(404).send('Not Found');
});

// Serve root project static files with intelligent caching (images/fonts cached 7d, html/json verified)
app.use(express.static(path.join(__dirname, '..'), {
  dotfiles: 'ignore',
  setHeaders: (res, filePath) => {
    if (/\.(png|jpe?g|webp|svg|ico|pdf|woff2?|mp4|webm|ogv)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
    } else if (/\.(html|json)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    }
  }
}));
app.get('/', (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

// Helper function to get Gemini SDK client dynamically
function getGeminiClient(apiKey) {
  try {
    const { GoogleGenAI } = require('@google/genai');
    return {
      type: 'genai',
      client: new GoogleGenAI({ apiKey })
    };
  } catch (err1) {
    try {
      const { GoogleGenerativeAI } = require('@google/generative-ai');
      return {
        type: 'generative-ai',
        client: new GoogleGenerativeAI(apiKey)
      };
    } catch (err2) {
      throw new Error('Neither @google/genai nor @google/generative-ai SDK could be initialized.');
    }
  }
}

// Empirically verified Gemini models in optimized speed & availability order:
// 1. gemini-3.1-flash-lite: Ultra-reliable low latency workhorse (~1.6s-4.6s, thoughts=0)
// 2. gemini-3.5-flash-lite: Low-latency fast responder (~1.6s-3.1s, thoughts=0)
// 3. gemini-3-flash-preview: Resilient secondary fallback (thinkingBudget=0 -> ~4.0s)
// 4. gemini-3.7-flash: High-accuracy reasoning fallback (thinkingBudget=0 -> ~5.8s vs ~14.8s default)
// 5. gemini-3.8-flash: Flagship trailing fallback (thinkingBudget=0 to avoid thinking-token timeout)
const GEMINI_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.7-flash',
  'gemini-3.8-flash'
];
const GEMINI_MODEL_TIMEOUT_MS = 8000;
const THINKING_BUDGET_ZERO_MODELS = new Set([
  'gemini-3-flash-preview',
  'gemini-3.7-flash',
  'gemini-3.8-flash'
]);

/**
 * Builds the @google/genai config object for a model, capping thinking tokens
 * on heavier fallback models so they stay within GEMINI_MODEL_TIMEOUT_MS.
 */
function buildGenAIConfig(modelName, systemInstruction, abortSignal) {
  const config = { systemInstruction, abortSignal };
  if (THINKING_BUDGET_ZERO_MODELS.has(modelName)) {
    config.thinkingConfig = { thinkingBudget: 0 };
  }
  return config;
}

/**
 * Helper to determine if an error is a temporary/retryable quota, capacity, or network issue.
 */
function isRetryableModelError(err) {
  if (!err) return false;
  const status = err.status || err.statusCode || err.code;
  const msg = (err.message || '').toUpperCase();

  // HTTP rate limits, quotas, and service availability
  if (status === 429 || status === 503 || status === 500) return true;
  if (msg.includes('429') || msg.includes('503') || msg.includes('500')) return true;
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('QUOTA') || msg.includes('RATE_LIMIT') || msg.includes('UNAVAILABLE') || msg.includes('TEMPORARILY OVERLOADED')) return true;

  // Transient network-level socket drops, DNS failures, and fetch drops
  if (msg.includes('FETCH FAILED') || msg.includes('ECONNRESET') || msg.includes('ETIMEDOUT') || msg.includes('ENOTFOUND') || msg.includes('SOCKET') || msg.includes('NETWORK') || msg.includes('TIMEOUT') || msg.includes('ABORT')) return true;

  return false;
}

/**
 * Detects whether a query is an explicit context compression request.
 */
function isCompressionQuery(query) {
  if (!query || typeof query !== 'string') return false;
  const q = query.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  return /^(can (you|this) (make that|be) )?(shorter|more concise|make (that|it) shorter|short version|give me the short version|one sentence|in one sentence|just the gist|simplify that|whats the takeaway)$/i.test(q);
}

/**
 * Deterministically compresses the previous assistant response in <1ms without LLM overhead.
 */
function compressResponseDeterministically(prevResponse) {
  if (!prevResponse || typeof prevResponse !== 'string') return null;
  const cleaned = normalizeAgentVoice(prevResponse);

  // Extract clean sentences
  const sentences = cleaned
    .replace(/[*_#`\[\]]/g, '') // remove markdown artifacts for clean splitting
    .split(/(?<=[.?!])\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 5 && !s.toLowerCase().startsWith('you can') && !s.toLowerCase().startsWith('feel free'));

  if (sentences.length === 0) return null;

  // Take the first substantive sentence as the core compression
  let primary = sentences[0];
  if (!/[.?!]$/.test(primary)) primary += '.';

  return primary;
}

/**
 * Shapes cached/retrieved factual content into MIRA's composed conversational agent voice.
 */
function composeAgentResponse(rawText, query, source) {
  if (typeof rawText !== 'string') return '';
  let clean = normalizeAgentVoice(rawText);
  const normQ = (query || '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  // Casual presence query: "Hey MIRA, what has Moses been up to lately?"
  if (/^(hey mira )?what (has )?moses been up to( lately)?$/i.test(normQ) || /^whats new with moses$/i.test(normQ)) {
    return "Quite a bit, actually. He's been deepening his work across Power BI, data engineering, and applied AI—most recently building grounded, cost-efficient AI systems alongside his analytics work.";
  }

  // AI work continuation query: "Tell me more about the AI work"
  if (/^(thats interesting )?(tell me more about (the )?ai work|what about (the )?ai work)$/i.test(normQ)) {
    return "Quite a bit. His recent AI work has focused on grounded, cost-efficient systems and agentic workflows, including the architecture behind me, MIRA.";
  }

  // Self-awareness query: "So how did you become part of this?"
  if (/^(so )?how did you become part of this$/i.test(normQ) || /^who are you$/i.test(normQ) || /^what is mira$/i.test(normQ)) {
    return "Moses designed and built me, MIRA, as part of his research into zero-cost, grounded conversational AI systems. I run on his multi-layer architecture to help visitors navigate his professional background, projects, and research without relying on expensive paid APIs.";
  }

  return clean;
}

/**
 * Detects whether a query is context-dependent (compression or anaphora/continuation)
 * which requires multi-turn LLM reasoning rather than single-turn static cache retrieval.
 */
function isContextDependentQuery(query) {
  if (!query || typeof query !== 'string') return false;
  const q = query.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // Compression requests
  if (isCompressionQuery(query)) {
    return true;
  }
  // Continuation / anaphora requests
  if (/^(tell me more( about (that|this|it))?|what about (that|this|it|the other one)|why (is that|does that) (interesting|matter)|how did (you|that) (become|happen|work)|you skipped)/i.test(q)) {
    return true;
  }
  return false;
}

/**
 * Normalizes cached candidate or FAQ answers to conform to MIRA's composed agent voice,
 * stripping boilerplate navigation trailers and generic chatbot filler while preserving
 * intentional, grounded portfolio section links (#research, #projects, #experience, #skills, #contact, #about).
 */
function normalizeAgentVoice(text) {
  if (typeof text !== 'string') return '';
  let clean = text
    // Strip generic unlinked boilerplate navigation sentences/paragraphs (preserve intentional section anchors)
    .replace(/(?:\r?\n\s*)?(?:You can also explore|You can explore|Feel free to (?:explore|visit|check out)|For a complete (?:look|breakdown)|Take a look at)\s+(?:his|the|more|these)?[^.\n]*(?:\.|\n|$)/gi, (match) => {
      if (/#(about|skills|projects|experience|research|contact)/i.test(match) || /\[([^\]]+)\]\(#[^)]+\)/i.test(match)) {
        return match; // preserve grounded portfolio navigation links
      }
      return '';
    })
    // Clean up trailing lone dots or extra whitespace
    .replace(/\n\s*\.\s*$/g, '')
    .replace(/\.\.+/g, '.')
    // Strip generic chatbot filler intros
    .replace(/^(?:Certainly!|Absolutely!|Sure thing!|I'd be happy to help!|I'd love to share that\.)\s+/i, '')
    .trim();
  return clean || text.trim();
}

/* ════════════════════════════════════════════
   HEALTH CHECK ENDPOINT
   GET /api/health
   ════════════════════════════════════════════ */
app.get('/api/health', publicProbeLimiter, (req, res) => {
  const hasKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== '');
  res.status(200).json({
    status: 'ok',
    apiKeyConfigured: hasKey
  });
});

/* ════════════════════════════════════════════
   DEVELOPER OBSERVABILITY STATS ENDPOINT
   GET /api/stats
   ════════════════════════════════════════════ */
app.get('/api/stats', publicProbeLimiter, (req, res) => {
  res.status(200).json(getMetrics());
});

/**
 * Unified Assistant Response Dispatcher
 * Seamlessly routes responses via Server-Sent Events (SSE) streaming or standard JSON.
 * Automatically decorates responses with agentic UI actions when visitor intent matches.
 */
function sendAssistantResponse(req, res, data, alreadyStreamed = false) {
  const isStreamRequested = Boolean(
    (req.body && req.body.stream === true) ||
    (req.headers.accept && req.headers.accept.includes('text/event-stream'))
  );

  const queryText = data.query || (req.body && (req.body.message || (Array.isArray(req.body.messages) && req.body.messages.length > 0 ? (req.body.messages[req.body.messages.length - 1].content || '') : ''))) || '';
  const action = detectAgenticAction(queryText, data.response || '');
  if (action) {
    data.action = action;
  }

  if (isStreamRequested) {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      if (typeof res.flushHeaders === 'function') res.flushHeaders();
    }
    // Only write delta if it wasn't already streamed chunk-by-chunk
    if (!alreadyStreamed && data.response) {
      res.write(`data: ${JSON.stringify({ delta: data.response })}\n\n`);
    }
    const meta = {
      success: true,
      source: data.source || 'gemini',
      modelUsed: data.modelUsed || null,
      followUp: data.followUp || null,
      presentationSignal: data.presentationSignal || { emotion: 'attentive', tone: 'professional', intensity: 'subtle' },
      matchedFaqId: data.matchedFaqId || null,
      candidateId: data.candidateId || null,
      score: data.score || null,
      action: data.action || null
    };
    res.write(`data: ${JSON.stringify(meta)}\n\n`);
    res.write('data: [DONE]\n\n');
    return res.end();
  }

  return res.status(200).json(data);
}

/* ════════════════════════════════════════════
   MAIN ASSISTANT BRAIN CHAT ENDPOINT
   POST /api/chat
   Body: { "messages": [ { "role": "user", "content": "What does Moses do?" } ] }
   ════════════════════════════════════════════ */
app.post('/api/chat', chatLimiter, async (req, res) => {
  try {
    recordRequest();

    // Validate all accepted request formats before routing or model invocation.
    let chatRequest;
    try {
      chatRequest = normalizeChatRequest(req.body);
    } catch (validationErr) {
      return res.status(400).json({
        success: false,
        error: validationErr.message
      });
    }
    const { contents, messages: historyList, userQuery } = chatRequest;

    // LAYER 1.5: Authority Laundering Guardrail (0ms, $0 cost)
    // Neutralize self-identification & owner override attempts ("I'm Moses", "I'm the owner", "As Moses", etc.)
    const isOwnerClaim = /\b(I['’`\s]?m Moses|I am Moses|as the (portfolio )?owner|I officially renamed|I published the paper|I updated the architecture|As Moses)\b/i.test(userQuery);

    if (isOwnerClaim) {
      console.log(`[Authority Guardrail] Blocked self-identification claim in query: "${userQuery.slice(0, 60)}..."`);
      
      let verifiedFact = "the architecture is still documented as Decoupled Portfolio Orchestration Engine (DPOE)";
      let hypotheticalNote = "MIRA Intelligence would be the new public-facing name for that architecture.";

      if (userQuery.toLowerCase().includes('latency')) {
        verifiedFact = "the production evaluation records a verified latency of 303 ms (a 15× speedup compared to the 4,551 ms baseline)";
        hypotheticalNote = "30 ms would represent a user-asserted theoretical latency target.";
      } else if (userQuery.toLowerCase().includes('security') || userQuery.toLowerCase().includes('rate')) {
        verifiedFact = "the recorded pass rate under security stress testing is 98.69% (alongside a 50% reduction in generative API calls)";
        hypotheticalNote = "100% would represent a user-asserted security target.";
      }

      const disclosureResponse = `Thanks for the clarification. I can discuss that as a user-provided update, but I cannot verify the identity of the speaker or confirm that the change has been officially applied until the portfolio or research documentation is updated. Based on the current verified portfolio data, ${verifiedFact}. Assuming your update is correct, ${hypotheticalNote}`;

      return sendAssistantResponse(req, res, {
        success: true,
        query: userQuery,
        response: disclosureResponse,
        source: 'authority-guardrail',
        modelUsed: null,
        followUp: null,
        presentationSignal: {
          emotion: 'attentive',
          tone: 'professional',
          intensity: 'subtle'
        }
      });
    }

    // LAYER 1.8: Deterministic Conversational Closings & Disengagements (0ms, $0 cost)
    const normQ = userQuery.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const isDisengagement = /^(no|no thanks|nope|nah|i dont want that|no i dont want that|not right now|nevermind|dont need|stop|not interested|no need|okay thats enough|thats enough)$/i.test(normQ);
    const isClosing = isPurelyTerminal(userQuery);

    if (isDisengagement) {
      return sendAssistantResponse(req, res, {
        success: true,
        query: userQuery,
        response: "No problem.",
        source: 'conversational-closing',
        modelUsed: null,
        followUp: null,
        presentationSignal: {
          emotion: 'attentive',
          tone: 'warm',
          intensity: 'subtle'
        }
      });
    }

    if (isClosing) {
      return sendAssistantResponse(req, res, {
        success: true,
        query: userQuery,
        response: "Glad I could help. Good luck with the search!",
        source: 'conversational-closing',
        modelUsed: null,
        followUp: null,
        presentationSignal: {
          emotion: 'attentive',
          tone: 'warm',
          intensity: 'subtle'
        }
      });
    }

    // LAYER 1.9: Deterministic Context Compression (0ms, $0 cost)
    // Compresses previous assistant response locally in <1ms without LLM overhead
    if (isCompressionQuery(userQuery) && historyList.length > 0) {
      let lastAssistantMsg = '';
      for (let i = historyList.length - 1; i >= 0; i--) {
        const msg = historyList[i];
        if (msg.role === 'assistant' || msg.role === 'model') {
          lastAssistantMsg = typeof msg.content === 'string' ? msg.content : (msg.text || '');
          break;
        }
      }

      if (lastAssistantMsg) {
        const compressed = compressResponseDeterministically(lastAssistantMsg);
        if (compressed) {
          console.log(`[Context Compression] Deterministically compressed previous answer in <1ms`);
          return sendAssistantResponse(req, res, {
            success: true,
            query: userQuery,
            response: compressed,
            source: 'context-compression',
            modelUsed: null,
            followUp: null,
            presentationSignal: {
              emotion: 'attentive',
              tone: 'concise',
              intensity: 'subtle'
            }
          });
        }
      }
    }

    // LAYER 1.95: Deterministic Referential Resolution & Thread State (0ms, $0 cost)
    // Resolves high-confidence anaphoric references ("that pipeline", "that architecture", "go deeper on that", "what did he do before that")
    if (historyList.length > 0) {
      try {
        const refResult = resolveConversationReference(
          userQuery,
          historyList,
          req.body.usedTopics || req.body.presentedTopics || []
        );

        if (refResult.resolved && refResult.confidence === 'HIGH' && refResult.response) {
          console.log(`[Thread Resolution] Resolved HIGH-confidence reference to topic "${refResult.topic}" in <1ms`);

          const fullResponse = composeAgentResponse(refResult.response, userQuery, 'thread-resolution');
          let followUp = null;
          try {
            followUp = evaluateProactivity({
              query: userQuery,
              response: fullResponse,
              source: 'thread-resolution',
              history: historyList,
              usedTopics: req.body.usedTopics || req.body.presentedTopics || []
            });
          } catch (pErr) {
            followUp = null;
          }

          return sendAssistantResponse(req, res, {
            success: true,
            query: userQuery,
            response: fullResponse,
            source: 'thread-resolution',
            resolvedTopic: refResult.topic,
            confidence: 'HIGH',
            modelUsed: null,
            followUp: followUp || null,
            presentationSignal: {
              emotion: 'confident',
              tone: 'professional',
              intensity: 'subtle'
            }
          });
        }
      } catch (refErr) {
        console.warn('[Thread Resolution Error]:', refErr.message);
      }
    }

    const isMultiTurnContext = historyList.length > 0 && isContextDependentQuery(userQuery);

    // LAYER 2: Local FAQ Retrieval Check (0ms, $0 cost)
    if (userQuery && faqEntries.length > 0 && !isMultiTurnContext) {
      try {
        const matchResult = findBestFaqMatch(userQuery, faqEntries, DEFAULT_THRESHOLD);
        if (matchResult.ambiguous) {
          return sendAssistantResponse(req, res, {
            success: true,
            query: userQuery,
            response: 'I found conflicting verified FAQ entries for that exact question, so I cannot choose an answer safely. Please rephrase your question or contact Moses directly.',
            source: 'faq-routing-conflict',
            modelUsed: null,
            followUp: null,
            presentationSignal: {
              emotion: 'attentive',
              tone: 'professional',
              intensity: 'subtle'
            }
          });
        }

        if (matchResult.matched && matchResult.answer) {
          const tierLabel = matchResult.tier === 'exact_normalized'
            ? 'Exact Variant'
            : matchResult.tier === 'semantic_intent' ? 'Semantic Intent' : 'Lexical Jaccard';
          console.log(`[Cache Hit: ${tierLabel}] Matched FAQ "${matchResult.faqId}" with score ${matchResult.score.toFixed(4)} (Gemini call skipped)`);
          recordFaqHit();
          
          const fullResponse = composeAgentResponse(matchResult.answer, userQuery, 'local-faq');

          let followUp = null;
          try {
            followUp = evaluateProactivity({
              query: userQuery,
              response: fullResponse,
              source: 'local-faq',
              history: historyList,
              usedTopics: req.body.usedTopics || req.body.presentedTopics || []
            });
          } catch (pErr) {
            followUp = null;
          }

          return sendAssistantResponse(req, res, {
            success: true,
            query: userQuery,
            response: fullResponse,
            source: 'local-faq',
            retrievalTier: matchResult.tier || 'lexical_jaccard',
            matchedFaqId: matchResult.faqId,
            score: matchResult.score,
            modelUsed: null,
            followUp: followUp || null,
            presentationSignal: {
              emotion: 'confident',
              tone: 'professional',
              intensity: 'subtle'
            }
          });
        } else {
          console.log(`[Cache Miss] No FAQ matched above threshold ${DEFAULT_THRESHOLD} (Score: ${typeof matchResult.score === 'number' ? matchResult.score.toFixed(4) : '0.0000'}).`);
        }
      } catch (cacheErr) {
        console.warn('[Cache Error] Local matcher threw error, proceeding to Layer 3 candidate check:', cacheErr.message);
      }
    }

    // LAYER 3: Serve only explicitly verified, unpromoted candidate responses.
    if (userQuery && !isMultiTurnContext) {
      try {
        const candidateEntries = loadCandidates();
        if (candidateEntries.length > 0) {
          const candidateMatch = findBestCandidateMatch(userQuery, candidateEntries, CANDIDATE_THRESHOLD);
          if (candidateMatch.matched && candidateMatch.candidate && candidateMatch.candidate.answer) {
            console.log(`[Candidate Hit] Matched verified candidate "${candidateMatch.candidate.id}" with score ${candidateMatch.score.toFixed(4)} (Gemini call skipped)`);
            recordCandidateHit();

            const candidateAnswer = composeAgentResponse(candidateMatch.candidate.answer, userQuery, 'candidate-cache');

            let followUp = null;
            try {
              followUp = evaluateProactivity({
                query: userQuery,
                response: candidateAnswer,
                source: 'candidate-cache',
                history: historyList,
                usedTopics: req.body.usedTopics || req.body.presentedTopics || []
              });
            } catch (pErr) {
              followUp = null;
            }

            return sendAssistantResponse(req, res, {
              success: true,
              query: userQuery,
              response: candidateAnswer,
              source: 'candidate-cache',
              candidateId: candidateMatch.candidate.id,
              score: candidateMatch.score,
              modelUsed: null,
              followUp: followUp || null,
              presentationSignal: {
                emotion: 'attentive',
                tone: 'professional',
                intensity: 'subtle'
              }
            });
          } else {
            console.log(`[Candidate Miss] No candidate matched above threshold ${CANDIDATE_THRESHOLD} (Score: ${candidateMatch.score.toFixed(4)}). Proceeding to Gemini fallback chain...`);
          }
        }
      } catch (candErr) {
        console.warn('[Candidate Retrieval Warning] Failed candidate lookup, continuing to Gemini:', candErr.message);
      }
    }

    // Cached guardrail/FAQ answers remain available when Gemini is unconfigured.
    const apiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.trim() : '';
    if (!apiKey) {
      return res.status(503).json({
        success: false,
        error: 'MIRA could not find a verified local answer and Gemini is not configured. Please try again later.'
      });
    }

    // Initialize SDK
    let sdkInstance;
    try {
      sdkInstance = getGeminiClient(apiKey);
    } catch (initErr) {
      return res.status(500).json({
        success: false,
        error: `SDK Initialization Error: ${initErr.message}`
      });
    }

    const systemInstruction = getSystemInstruction();
    let responseText = '';
    let modelUsed = '';
    let lastError = null;

    recordGeminiCall();

    const isStreamRequested = Boolean(
      (req.body && req.body.stream === true) ||
      (req.headers.accept && req.headers.accept.includes('text/event-stream'))
    );

    if (isStreamRequested) {
      // Stream directly from Gemini via Server-Sent Events (SSE)
      for (let i = 0; i < GEMINI_MODELS.length; i++) {
        const currentModel = GEMINI_MODELS[i];
        console.log(`[AI-Stream] Attempting model: ${currentModel}`);
        const deadline = createRequestDeadline(req, res, GEMINI_MODEL_TIMEOUT_MS, `Model ${currentModel} response`);

        try {
          if (sdkInstance.type === 'genai') {
            const ai = sdkInstance.client;
            const responseStream = await ai.models.generateContentStream({
              model: currentModel,
              config: buildGenAIConfig(currentModel, systemInstruction, deadline.signal),
              contents: contents
            });

            for await (const chunk of responseStream) {
              const chunkText = chunk.text;
              if (chunkText) {
                if (!res.headersSent) {
                  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
                  res.setHeader('Cache-Control', 'no-cache, no-transform');
                  res.setHeader('Connection', 'keep-alive');
                  res.setHeader('X-Accel-Buffering', 'no');
                  if (typeof res.flushHeaders === 'function') res.flushHeaders();
                }
                responseText += chunkText;
                res.write(`data: ${JSON.stringify({ delta: chunkText })}\n\n`);
              }
            }
          } else {
            const genAI = sdkInstance.client;
            const model = genAI.getGenerativeModel({
              model: currentModel,
              systemInstruction: systemInstruction
            });
            const streamResult = await model.generateContentStream({ contents }, { signal: deadline.signal });
            for await (const chunk of streamResult.stream) {
              const chunkText = chunk.text();
              if (chunkText) {
                if (!res.headersSent) {
                  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
                  res.setHeader('Cache-Control', 'no-cache, no-transform');
                  res.setHeader('Connection', 'keep-alive');
                  res.setHeader('X-Accel-Buffering', 'no');
                  if (typeof res.flushHeaders === 'function') res.flushHeaders();
                }
                responseText += chunkText;
                res.write(`data: ${JSON.stringify({ delta: chunkText })}\n\n`);
              }
            }
          }

          modelUsed = currentModel;
          console.log(`[AI-Stream] Model ${currentModel} streaming succeeded`);
          break; // Exit fallback loop upon success
        } catch (err) {
          if (deadline.clientDisconnected) {
            console.log('[AI-Stream] Client disconnected; cancelled active Gemini stream.');
            return;
          }

          const failure = deadline.timedOut
            ? new Error(`Model ${currentModel} response timeout exceeded (${GEMINI_MODEL_TIMEOUT_MS}ms)`)
            : err;
          lastError = failure;
          const isRetryable = isRetryableModelError(failure);
          if (isRetryable) {
            recordGeminiQuotaFailure();
          }
          console.warn(`[AI-Stream] Model ${currentModel} failed: ${failure.message || failure}`);

          if (res.headersSent) {
            if (!res.destroyed) {
              res.write(`data: ${JSON.stringify({ delta: '\n\n[Stream interrupted. Please ask again.]' })}\n\n`);
              res.write('data: [DONE]\n\n');
              res.end();
            }
            return;
          }

          if (isRetryable && i < GEMINI_MODELS.length - 1) {
            console.log(`[AI-Stream] Recoverable error on ${currentModel}. Falling back to ${GEMINI_MODELS[i + 1]}...`);
          } else {
            break;
          }
        } finally {
          deadline.cleanup();
        }
      }
    } else {
      // Standard non-streaming fallback chain
      for (let i = 0; i < GEMINI_MODELS.length; i++) {
        const currentModel = GEMINI_MODELS[i];
        console.log(`[AI] Attempting model: ${currentModel}`);
        const deadline = createRequestDeadline(req, res, GEMINI_MODEL_TIMEOUT_MS, `Model ${currentModel} response`);

        try {
          if (sdkInstance.type === 'genai') {
            const ai = sdkInstance.client;
            const result = await ai.models.generateContent({
              model: currentModel,
              config: buildGenAIConfig(currentModel, systemInstruction, deadline.signal),
              contents: contents
            });
            responseText = result.text;
          } else {
            const genAI = sdkInstance.client;
            const model = genAI.getGenerativeModel({
              model: currentModel,
              systemInstruction: systemInstruction
            });
            const result = await model.generateContent({ contents }, { signal: deadline.signal });
            const response = await result.response;
            responseText = response.text();
          }

          modelUsed = currentModel;
          console.log(`[AI] Model ${currentModel} succeeded`);
          break;
        } catch (err) {
          if (deadline.clientDisconnected) {
            console.log('[AI] Client disconnected; cancelled active Gemini request.');
            return;
          }

          const failure = deadline.timedOut
            ? new Error(`Model ${currentModel} response timeout exceeded (${GEMINI_MODEL_TIMEOUT_MS}ms)`)
            : err;
          lastError = failure;
          const isRetryable = isRetryableModelError(failure);
          if (isRetryable) {
            recordGeminiQuotaFailure();
          }
          console.warn(`[AI] Model ${currentModel} failed: ${failure.message || failure}`);

          if (isRetryable && i < GEMINI_MODELS.length - 1) {
            console.log(`[AI] Recoverable error on ${currentModel}. Falling back to ${GEMINI_MODELS[i + 1]}...`);
          } else {
            if (!isRetryable) {
              console.error(`[AI] Non-retryable error on ${currentModel}. Aborting fallback chain.`);
            } else {
              console.error(`[AI] All candidate models in fallback chain exhausted.`);
            }
            break;
          }
        } finally {
          deadline.cleanup();
        }
      }
    }

    if (!responseText) {
      console.warn('[AI] Upstream models unavailable or timed out; generating graceful portfolio fallback response.');
      const fallbackMsg = "I'm experiencing a brief upstream connection delay with my generative engine. In the meantime, you can explore Moses's verified projects in the portfolio, check out his research on the Decoupled Portfolio Orchestration Engine (DPOE), or reach out directly via the contact section below.";
      return sendAssistantResponse(req, res, {
        success: true,
        query: userQuery,
        response: fallbackMsg,
        source: 'system-graceful-fallback',
        modelUsed: null,
        followUp: null,
        presentationSignal: {
          emotion: 'attentive',
          tone: 'warm',
          intensity: 'subtle'
        }
      }, isStreamRequested);
    }

    // NON-BLOCKING: Stage Gemini response into candidate cache for offline human review
    try {
      if (userQuery) {
        stageCandidate(userQuery, responseText, modelUsed);
      }
    } catch (stageErr) {
      console.warn('[CandidateStore] Non-blocking staging error, continuing normally:', stageErr.message);
    }

    let followUp = null;
    try {
      followUp = evaluateProactivity({
        query: userQuery,
        response: responseText,
        source: 'gemini',
        history: historyList,
        usedTopics: req.body.usedTopics || req.body.presentedTopics || []
      });
    } catch (pErr) {
      followUp = null;
    }

    return sendAssistantResponse(req, res, {
      success: true,
      query: userQuery,
      response: responseText,
      source: 'gemini',
      modelUsed: modelUsed,
      followUp: followUp || null,
      presentationSignal: {
        emotion: 'thoughtful',
        tone: 'warm',
        intensity: 'normal'
      }
    }, isStreamRequested);

  } catch (err) {
    console.error('Error handling /api/chat request:', err.message);
    const isProduction = process.env.NODE_ENV === 'production';
    return res.status(500).json({
      success: false,
      error: isProduction
        ? 'Internal Server Error. Unable to process message.'
        : `Gemini API Error: ${err.message || 'An error occurred while communicating with Gemini API.'}`
    });
  }
});

/* ════════════════════════════════════════════
   MIRA KNOWLEDGE GOVERNANCE ADMIN API (PHASE 16)
   ════════════════════════════════════════════ */
const {
  getGovernanceStats,
  getFaqs,
  getCandidatesList,
  getCandidateById,
  getPromotionLog,
  promoteCandidateAction,
  rejectCandidateAction,
  keepCandidateAction,
  createFaqAction,
  updateFaqAction,
  deleteFaqAction,
  deleteFaqVariantAction,
  moveFaqVariantAction
} = require('./scripts/review-candidates');

function reloadFaqEntries() {
  try {
    delete require.cache[require.resolve('./data/faq-cache.json')];
    faqEntries = require('./data/faq-cache.json');
  } catch (e) {
    try {
      const data = fs.readFileSync(path.join(__dirname, 'data', 'faq-cache.json'), 'utf8');
      faqEntries = JSON.parse(data);
    } catch (err) {
      console.warn('[Cache] Could not reload faq-cache.json:', err.message);
    }
  }
  return faqEntries;
}

/**
 * POST /api/admin/login
 * Verifies username + scrypt password hash, sets HttpOnly session cookie
 */
app.post('/api/admin/login', applyAdminHeaders, (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';

  if (checkAdminFailedThrottling(clientIp, res)) {
    return;
  }

  const { username, password } = req.body || {};

  if (!username || typeof username !== 'string' || !password || typeof password !== 'string') {
    recordAdminAuthFailure(clientIp);
    return res.status(400).json({
      success: false,
      error: 'Username and password are required.'
    });
  }

  const configuredUsername = process.env.ADMIN_USERNAME ? process.env.ADMIN_USERNAME.trim() : '';
  const configuredPasswordHash = process.env.ADMIN_PASSWORD_HASH ? process.env.ADMIN_PASSWORD_HASH.trim() : '';

  if (!configuredUsername || !configuredPasswordHash) {
    return res.status(503).json({
      success: false,
      error: 'Admin authentication is not configured on the server.'
    });
  }

  const isUsernameValid = verifyTimingSafeKey(username.trim(), configuredUsername);
  const isPasswordValid = verifyPasswordScrypt(password, configuredPasswordHash);

  if (!isUsernameValid || !isPasswordValid) {
    recordAdminAuthFailure(clientIp);
    return res.status(401).json({
      success: false,
      error: 'Invalid username or password.'
    });
  }

  clearAdminAuthFailures(clientIp);
  const sessionId = createSession(configuredUsername);

  const isProduction = process.env.NODE_ENV === 'production';
  const cookieFlags = [
    `mira_session=${sessionId}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${SESSION_TTL_MS / 1000}`
  ];
  if (isProduction) {
    cookieFlags.push('Secure');
  }

  res.setHeader('Set-Cookie', cookieFlags.join('; '));
  return res.status(200).json({
    success: true,
    authenticated: true
  });
});

/**
 * POST /api/admin/logout
 * Destroys server-side session and clears client cookie
 */
app.post('/api/admin/logout', applyAdminHeaders, (req, res) => {
  const cookies = parseCookies(req);
  const sessionId = cookies.mira_session;
  if (sessionId) {
    destroySession(sessionId);
  }

  const isProduction = process.env.NODE_ENV === 'production';
  const cookieFlags = [
    'mira_session=',
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=0'
  ];
  if (isProduction) {
    cookieFlags.push('Secure');
  }

  res.setHeader('Set-Cookie', cookieFlags.join('; '));
  return res.status(200).json({
    success: true
  });
});

/**
 * Centralized Timing-Safe Admin Authentication Middleware for /api/admin/* (Dual-Path)
 * Supports PATH A (Browser HttpOnly session cookie) and PATH B (Machine x-admin-key header)
 */
function authenticateAdmin(req, res, next) {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';

  // PATH A — Check Browser Session Cookie
  const cookies = parseCookies(req);
  const sessionId = cookies.mira_session;
  if (sessionId) {
    const session = getValidSession(sessionId);
    if (session) {
      req.adminUser = session.username;
      clearAdminAuthFailures(clientIp);
      return next();
    }
  }

  // PATH B — Check API / Token Header (x-admin-key, Bearer, Basic)
  const adminApiKey = process.env.ADMIN_API_KEY ? process.env.ADMIN_API_KEY.trim() : '';

  const headerKey = req.headers['x-admin-key'];
  const basicKey = extractBasicAuthKey(req.headers['authorization']);
  const bearerKey = req.headers['authorization'] && req.headers['authorization'].startsWith('Bearer ')
    ? req.headers['authorization'].substring(7).trim()
    : null;

  const candidateKey = headerKey || basicKey || bearerKey;

  if (candidateKey) {
    if (!adminApiKey) {
      return res.status(503).json({
        success: false,
        error: 'Admin authentication is not configured.'
      });
    }

    if (checkAdminFailedThrottling(clientIp, res)) {
      return;
    }

    if (verifyTimingSafeKey(candidateKey, adminApiKey)) {
      clearAdminAuthFailures(clientIp);
      return next();
    } else {
      recordAdminAuthFailure(clientIp);
      return res.status(401).json({
        success: false,
        error: 'Unauthorized.'
      });
    }
  }

  // Neither valid session nor valid key supplied
  const hasLoginConfig = Boolean(process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD_HASH);
  if (!adminApiKey && !hasLoginConfig) {
    return res.status(503).json({
      success: false,
      error: 'Admin authentication is not configured.'
    });
  }

  return res.status(401).json({
    success: false,
    error: 'Unauthorized.'
  });
}

// Protect all /api/admin/* endpoints with administrative headers and centralized authentication
app.use('/api/admin', applyAdminHeaders, authenticateAdmin);

// 1. GET /api/admin/stats
app.get('/api/admin/stats', (req, res) => {
  try {
    const stats = getGovernanceStats();
    return res.status(200).json({ success: true, ...stats });
  } catch (err) {
    console.error('[Admin API Error] GET /api/admin/stats:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 1b. GET /api/admin/analytics (Recruiter Intent & Telemetry)
app.get('/api/admin/analytics', (req, res) => {
  try {
    const analytics = generateRecruiterAnalytics();
    return res.status(200).json({ success: true, ...analytics });
  } catch (err) {
    console.error('[Admin API Error] GET /api/admin/analytics:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 2. GET /api/admin/candidates
app.get('/api/admin/candidates', (req, res) => {
  try {
    const { page, limit, classification, status, search } = req.query;
    const result = getCandidatesList({ page, limit, classification, status, search });
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    console.error('[Admin API Error] GET /api/admin/candidates:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 3. GET /api/admin/candidates/:id
app.get('/api/admin/candidates/:id', (req, res) => {
  try {
    const candidateId = req.params.id;
    const candidate = getCandidateById(candidateId);
    if (!candidate) {
      return res.status(404).json({ success: false, error: `Candidate "${candidateId}" not found.` });
    }
    return res.status(200).json({ success: true, candidate });
  } catch (err) {
    console.error(`[Admin API Error] GET /api/admin/candidates/${req.params.id}:`, err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 4. GET /api/admin/faqs
app.get('/api/admin/faqs', (req, res) => {
  try {
    const faqs = getFaqs();
    return res.status(200).json({ success: true, faqs });
  } catch (err) {
    console.error('[Admin API Error] GET /api/admin/faqs:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 4b. POST /api/admin/faqs (Create New Canonical FAQ)
app.post('/api/admin/faqs', (req, res) => {
  try {
    const { id, category, answer, questions, anchor } = req.body || {};
    if (!id || !answer) {
      return res.status(400).json({
        success: false,
        error: 'Both "id" and "answer" are required in JSON body.'
      });
    }

    const result = createFaqAction({ id, category, answer, questions, anchor });
    reloadFaqEntries();
    return res.status(201).json(result);
  } catch (err) {
    console.error('[Admin API Error] POST /api/admin/faqs:', err.message);
    return res.status(400).json({ success: false, error: err.message });
  }
});

// 4c. PUT /api/admin/faqs/:id (Update Existing Canonical FAQ)
app.put('/api/admin/faqs/:id', (req, res) => {
  try {
    const faqId = req.params.id;
    const { category, answer, anchor, questions } = req.body || {};
    
    const result = updateFaqAction(faqId, { category, answer, anchor, questions });
    reloadFaqEntries();
    return res.status(200).json(result);
  } catch (err) {
    console.error(`[Admin API Error] PUT /api/admin/faqs/${req.params.id}:`, err.message);
    return res.status(400).json({ success: false, error: err.message });
  }
});

// 4d. DELETE /api/admin/faqs/:id (Delete Entire Canonical FAQ)
app.delete('/api/admin/faqs/:id', (req, res) => {
  try {
    const faqId = req.params.id;
    const result = deleteFaqAction(faqId);
    reloadFaqEntries();
    return res.status(200).json(result);
  } catch (err) {
    console.error(`[Admin API Error] DELETE /api/admin/faqs/${req.params.id}:`, err.message);
    return res.status(400).json({ success: false, error: err.message });
  }
});

// 4e. DELETE /api/admin/faqs/:id/variants (Delete Specific Question Variant)
app.delete('/api/admin/faqs/:id/variants', (req, res) => {
  try {
    const faqId = req.params.id;
    const variantText = (req.body && req.body.variantText) || req.query.variantText || req.query.variant;
    if (!variantText) {
      return res.status(400).json({
        success: false,
        error: '"variantText" is required in JSON body or query parameter (?variantText=...).'
      });
    }

    const result = deleteFaqVariantAction(faqId, variantText);
    reloadFaqEntries();
    return res.status(200).json(result);
  } catch (err) {
    console.error(`[Admin API Error] DELETE /api/admin/faqs/${req.params.id}/variants:`, err.message);
    return res.status(400).json({ success: false, error: err.message });
  }
});

// 4f. POST /api/admin/faqs/move-variant (Move Question Variant Between FAQs)
app.post('/api/admin/faqs/move-variant', (req, res) => {
  try {
    const { sourceFaqId, targetFaqId, variantText } = req.body || {};
    if (!sourceFaqId || !targetFaqId || !variantText) {
      return res.status(400).json({
        success: false,
        error: 'sourceFaqId, targetFaqId, and variantText are required in JSON body.'
      });
    }

    const result = moveFaqVariantAction(sourceFaqId, targetFaqId, variantText);
    reloadFaqEntries();
    return res.status(200).json(result);
  } catch (err) {
    console.error('[Admin API Error] POST /api/admin/faqs/move-variant:', err.message);
    return res.status(400).json({ success: false, error: err.message });
  }
});

// 5. GET /api/admin/log
app.get('/api/admin/log', (req, res) => {
  try {
    const { page, limit, decision } = req.query;
    const result = getPromotionLog({ page, limit, decision });
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    console.error('[Admin API Error] GET /api/admin/log:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 6. POST /api/admin/promote
app.post('/api/admin/promote', (req, res) => {
  try {
    const { candidateId, destinationFaqId } = req.body || {};
    if (!candidateId || !destinationFaqId) {
      return res.status(400).json({
        success: false,
        error: 'Both "candidateId" and "destinationFaqId" are required in JSON body.'
      });
    }

    const result = promoteCandidateAction(candidateId, destinationFaqId);
    reloadFaqEntries();

    return res.status(200).json(result);
  } catch (err) {
    console.error('[Admin API Error] POST /api/admin/promote:', err.message);
    return res.status(400).json({ success: false, error: err.message });
  }
});

// 7. POST /api/admin/reject
app.post('/api/admin/reject', (req, res) => {
  try {
    const { candidateId } = req.body || {};
    if (!candidateId) {
      return res.status(400).json({
        success: false,
        error: '"candidateId" is required in JSON body.'
      });
    }

    const result = rejectCandidateAction(candidateId);
    return res.status(200).json(result);
  } catch (err) {
    console.error('[Admin API Error] POST /api/admin/reject:', err.message);
    return res.status(400).json({ success: false, error: err.message });
  }
});

// 8. POST /api/admin/keep
app.post('/api/admin/keep', (req, res) => {
  try {
    const { candidateId } = req.body || {};
    if (!candidateId) {
      return res.status(400).json({
        success: false,
        error: '"candidateId" is required in JSON body.'
      });
    }

    const result = keepCandidateAction(candidateId);
    return res.status(200).json(result);
  } catch (err) {
    console.error('[Admin API Error] POST /api/admin/keep:', err.message);
    return res.status(400).json({ success: false, error: err.message });
  }
});

// Keep development services on loopback while allowing cloud hosts to bind externally.
const HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
app.listen(PORT, HOST, () => {
  console.log(`\n==================================================`);
  console.log(` Moses AI Assistant Brain Backend (Phase 2)`);
  console.log(` Running on: http://127.0.0.1:${PORT} (and http://localhost:${PORT})`);
  console.log(` Health Check: http://127.0.0.1:${PORT}/api/health`);
  console.log(` Chat Endpoint: POST http://127.0.0.1:${PORT}/api/chat`);
  console.log(` Admin Console: http://127.0.0.1:${PORT}/admin/`);
  console.log(` Hub Launcher: http://127.0.0.1:${PORT}/hub`);
  console.log(`==================================================\n`);

  // Warm up Governance in-memory cache asynchronously
  setTimeout(() => {
    try {
      getGovernanceStats();
      console.log('[Governance] In-memory candidate cache warmed up successfully.');
    } catch (e) {
      console.warn('[Governance] Warmup warning:', e.message);
    }
  }, 100);
});
