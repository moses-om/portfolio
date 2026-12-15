/**
 * MIRA KNOWLEDGE GOVERNANCE CONSOLE — CLIENT JAVASCRIPT
 * Zero dependencies, Vanilla ES6+, Fetch API.
 */

// Application State
const state = {
  isAuthenticated: false,
  activeTab: 'queue',
  stats: null,
  faqs: [],
  candidates: [],
  currentCandidate: null,
  pagination: {
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1
  },
  filters: {
    status: 'ALL',
    classification: 'ALL',
    search: ''
  },
  batch: {
    queue: [],
    currentIndex: 0,
    size: 25,
    customSize: 25,
    stats: {
      promoted: 0,
      rejected: 0,
      kept: 0
    }
  },
  logs: [],
  logFilter: 'ALL',
  pendingAction: null
};

// Authentication helper for Governance API (Phase 3B Session Cookie)
async function authFetch(url, options = {}) {
  const opts = {
    ...options,
    credentials: 'same-origin',
    headers: {
      ...(options.headers || {})
    }
  };

  const res = await fetch(url, opts);
  if (res.status === 401) {
    if (state.isAuthenticated) {
      state.isAuthenticated = false;
      showLogin('Your session has expired. Please sign in again.');
    } else {
      showLogin(); // Clean login screen for initial unauthenticated state
    }
    throw new Error('HTTP 401: Unauthorized');
  }
  if (res.status === 429) {
    const retryAfter = res.headers.get('Retry-After') || 300;
    showToast(`Rate limit reached. Please wait ${retryAfter}s before retrying.`, 'warning');
    throw new Error('HTTP 429: Too Many Requests');
  }
  if (res.status === 503) {
    showLogin('Admin authentication is not configured on the server.');
    throw new Error('HTTP 503: Admin authentication not configured.');
  }
  return res;
}

// API Client
const api = {
  async getStats() {
    const res = await authFetch('/api/admin/stats');
    if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch stats`);
    return await res.json();
  },

  async getFaqs() {
    const res = await authFetch('/api/admin/faqs');
    if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch FAQs`);
    const data = await res.json();
    return data.faqs || [];
  },

  async createFaq(faqData) {
    const res = await authFetch('/api/admin/faqs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(faqData)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to create canonical FAQ.');
    }
    return data;
  },

  async updateFaq(faqId, updateData) {
    const res = await authFetch(`/api/admin/faqs/${encodeURIComponent(faqId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updateData)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to update canonical FAQ.');
    }
    return data;
  },

  async deleteFaq(faqId) {
    const res = await authFetch(`/api/admin/faqs/${encodeURIComponent(faqId)}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to delete canonical FAQ.');
    }
    return data;
  },

  async deleteFaqVariant(faqId, variantText) {
    const res = await authFetch(`/api/admin/faqs/${encodeURIComponent(faqId)}/variants?variantText=${encodeURIComponent(variantText)}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to delete variant.');
    }
    return data;
  },

  async moveFaqVariant(sourceFaqId, targetFaqId, variantText) {
    const res = await authFetch('/api/admin/faqs/move-variant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceFaqId, targetFaqId, variantText })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to move variant.');
    }
    return data;
  },

  async getCandidates(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await authFetch(`/api/admin/candidates?${query}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch candidates`);
    return await res.json();
  },

  async getCandidateById(id) {
    const res = await authFetch(`/api/admin/candidates/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch candidate ${id}`);
    const data = await res.json();
    return data.candidate;
  },

  async getLogs(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await authFetch(`/api/admin/log?${query}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch audit logs`);
    return await res.json();
  },

  async getAnalytics() {
    const res = await authFetch('/api/admin/analytics');
    if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch analytics`);
    return await res.json();
  },

  async promote(candidateId, destinationFaqId) {
    const res = await authFetch('/api/admin/promote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateId, destinationFaqId })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Promotion failed.');
    }
    return data;
  },

  async reject(candidateId) {
    const res = await authFetch('/api/admin/reject', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateId })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Rejection failed.');
    }
    return data;
  },

  async keep(candidateId) {
    const res = await authFetch('/api/admin/keep', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidateId })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Keep for review failed.');
    }
    return data;
  }
};

// UI Elements
const el = {
  // Login & Session Elements (Phase 3B)
  loginOverlay: document.getElementById('loginOverlay'),
  appContainer: document.getElementById('appContainer'),
  loginForm: document.getElementById('loginForm'),
  loginUsername: document.getElementById('loginUsername'),
  loginPassword: document.getElementById('loginPassword'),
  loginSubmitBtn: document.getElementById('loginSubmitBtn'),
  loginErrorMessage: document.getElementById('loginErrorMessage'),
  togglePasswordBtn: document.getElementById('togglePasswordBtn'),
  eyeIcon: document.getElementById('eyeIcon'),
  logoutBtn: document.getElementById('logoutBtn'),

  statusText: document.getElementById('statusText'),
  refreshAllBtn: document.getElementById('refreshAllBtn'),

  // Tabs
  navTabs: document.querySelectorAll('.nav-tab'),
  panes: {
    queue: document.getElementById('paneQueue'),
    batch: document.getElementById('paneBatch'),
    faqs: document.getElementById('paneFaqs'),
    provenance: document.getElementById('paneProvenance'),
    analytics: document.getElementById('paneAnalytics')
  },

  // Tab Badges
  queueTabCount: document.getElementById('queueTabCount'),
  batchTabCount: document.getElementById('batchTabCount'),
  faqsTabCount: document.getElementById('faqsTabCount'),
  logTabCount: document.getElementById('logTabCount'),

  // KPIs
  kpiCandidates: document.getElementById('kpiCandidates'),
  kpiFaqs: document.getElementById('kpiFaqs'),
  kpiVariants: document.getElementById('kpiVariants'),
  kpiDecisions: document.getElementById('kpiDecisions'),
  kpiEligible: document.getElementById('kpiEligible'),

  // Classification Strip
  clsCountDuplicate: document.getElementById('clsCountDuplicate'),
  clsCountSynthesis: document.getElementById('clsCountSynthesis'),
  clsCountReview: document.getElementById('clsCountReview'),
  clsCountGuardrail: document.getElementById('clsCountGuardrail'),
  clsCountScope: document.getElementById('clsCountScope'),

  // Queue Controls
  statusFilterControl: document.getElementById('statusFilterControl'),
  classificationFilterSelect: document.getElementById('classificationFilterSelect'),
  queueSearchInput: document.getElementById('queueSearchInput'),
  queueSearchClearBtn: document.getElementById('queueSearchClearBtn'),
  candidateTableBody: document.getElementById('candidateTableBody'),
  paginationInfo: document.getElementById('paginationInfo'),
  pageIndicator: document.getElementById('pageIndicator'),
  prevPageBtn: document.getElementById('prevPageBtn'),
  nextPageBtn: document.getElementById('nextPageBtn'),

  // Batch Workstation
  batchHeading: document.getElementById('batchHeading'),
  batchSizeControl: document.getElementById('batchSizeControl'),
  customBatchSizeInput: document.getElementById('customBatchSizeInput'),
  batchRestartBtn: document.getElementById('batchRestartBtn'),
  batchProgressLabel: document.getElementById('batchProgressLabel'),
  batchProgressFill: document.getElementById('batchProgressFill'),
  workstationContainer: document.getElementById('workstationContainer'),
  batchCompleteScreen: document.getElementById('batchCompleteScreen'),
  batchCompleteDesc: document.getElementById('batchCompleteDesc'),
  completeBatchSizeControl: document.getElementById('completeBatchSizeControl'),
  completeCustomBatchSizeInput: document.getElementById('completeCustomBatchSizeInput'),

  wsCandidateStatus: document.getElementById('wsCandidateStatus'),
  wsCandidateId: document.getElementById('wsCandidateId'),
  wsConfidenceScore: document.getElementById('wsConfidenceScore'),
  wsModelUsed: document.getElementById('wsModelUsed'),
  wsOriginalQuery: document.getElementById('wsOriginalQuery'),
  wsCandidateAnswer: document.getElementById('wsCandidateAnswer'),
  wsClassificationTag: document.getElementById('wsClassificationTag'),
  wsQueryNature: document.getElementById('wsQueryNature'),
  wsRecommendation: document.getElementById('wsRecommendation'),
  wsReason: document.getElementById('wsReason'),
  wsGroundingEvidence: document.getElementById('wsGroundingEvidence'),
  wsCurrentRoute: document.getElementById('wsCurrentRoute'),
  wsFaqSelect: document.getElementById('wsFaqSelect'),
  wsFaqPreviewTitle: document.getElementById('wsFaqPreviewTitle'),
  wsFaqPreviewAnswer: document.getElementById('wsFaqPreviewAnswer'),
  wsFaqVariantsCount: document.getElementById('wsFaqVariantsCount'),

  wsPrevBtn: document.getElementById('wsPrevBtn'),
  wsRejectBtn: document.getElementById('wsRejectBtn'),
  wsKeepBtn: document.getElementById('wsKeepBtn'),
  wsPromoteBtn: document.getElementById('wsPromoteBtn'),
  wsNextBtn: document.getElementById('wsNextBtn'),

  batchStatPromoted: document.getElementById('batchStatPromoted'),
  batchStatRejected: document.getElementById('batchStatRejected'),
  batchStatKept: document.getElementById('batchStatKept'),
  batchStatRemaining: document.getElementById('batchStatRemaining'),
  batchReviewRemainingBtn: document.getElementById('batchReviewRemainingBtn'),
  batchReturnQueueBtn: document.getElementById('batchReturnQueueBtn'),

  // FAQs Tab & Modals
  faqSearchInput: document.getElementById('faqSearchInput'),
  openAddFaqModalBtn: document.getElementById('openAddFaqModalBtn'),
  faqsContainer: document.getElementById('faqsContainer'),

  faqEditModal: document.getElementById('faqEditModal'),
  faqModalBadge: document.getElementById('faqModalBadge'),
  faqModalTitle: document.getElementById('faqModalTitle'),
  faqModalCloseBtn: document.getElementById('faqModalCloseBtn'),
  faqModalCancelBtn: document.getElementById('faqModalCancelBtn'),
  faqModalSaveBtn: document.getElementById('faqModalSaveBtn'),
  faqFormId: document.getElementById('faqFormId'),
  faqFormCategory: document.getElementById('faqFormCategory'),
  faqFormAnchor: document.getElementById('faqFormAnchor'),
  faqFormAnswer: document.getElementById('faqFormAnswer'),
  faqFormVariants: document.getElementById('faqFormVariants'),

  faqDeleteModal: document.getElementById('faqDeleteModal'),
  faqDeleteModalCloseBtn: document.getElementById('faqDeleteModalCloseBtn'),
  faqDeleteModalCancelBtn: document.getElementById('faqDeleteModalCancelBtn'),
  faqDeleteModalConfirmBtn: document.getElementById('faqDeleteModalConfirmBtn'),
  faqDeleteModalPreview: document.getElementById('faqDeleteModalPreview'),

  // Logs
  logFilterControl: document.getElementById('logFilterControl'),
  logSearchInput: document.getElementById('logSearchInput'),
  logTableBody: document.getElementById('logTableBody'),

  // Modal
  actionModal: document.getElementById('actionModal'),
  modalActionBadge: document.getElementById('modalActionBadge'),
  modalTitle: document.getElementById('modalTitle'),
  modalPreview: document.getElementById('modalPreview'),
  modalAlert: document.getElementById('modalAlert'),
  modalCloseBtn: document.getElementById('modalCloseBtn'),
  modalCancelBtn: document.getElementById('modalCancelBtn'),
  modalConfirmBtn: document.getElementById('modalConfirmBtn'),

  // Toasts
  toastContainer: document.getElementById('toastContainer')
};

// Toast Helper
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span>${message}</span>
  `;
  el.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Initial Data Load
async function initApp() {
  try {
    if (el.statusText) el.statusText.textContent = 'Connecting...';
    updateClassificationFilter(state.filters.classification);
    updateBatchSizeSelection(state.batch.size);
    await loadStats();
    state.isAuthenticated = true;
    await Promise.all([
      loadFaqs(),
      loadCandidates(),
      loadLogs()
    ]);
    if (el.statusText) el.statusText.textContent = 'System Active';
    showConsole();
  } catch (err) {
    if (el.statusText) el.statusText.textContent = 'Error';
    if (err.message && err.message.includes('401')) {
      if (state.isAuthenticated) {
        state.isAuthenticated = false;
        showLogin('Your session has expired. Please sign in again.');
      } else {
        showLogin(); // Clean login screen for initial unauthenticated visit
      }
    } else if (err.message && err.message.includes('503')) {
      showLogin('Admin authentication is not configured on the server.');
    } else {
      console.error('Initialization Error:', err);
      showToast(`Connection failed: ${err.message}`, 'error');
    }
  }
}

// Load KPIs & Stats
async function loadStats() {
  const data = await api.getStats();
  state.stats = data;

  if (el.kpiCandidates) el.kpiCandidates.textContent = data.totalCandidates || 0;
  if (el.kpiFaqs) el.kpiFaqs.textContent = data.totalVerifiedFaqs || 0;
  if (el.kpiVariants) el.kpiVariants.textContent = data.totalQuestionVariants || 0;
  if (el.kpiDecisions) el.kpiDecisions.textContent = data.totalLoggedDecisions || 0;
  if (el.kpiEligible) el.kpiEligible.textContent = data.eligibleForReview || 0;

  if (el.queueTabCount) el.queueTabCount.textContent = data.totalCandidates || 0;
  if (el.batchTabCount) el.batchTabCount.textContent = data.eligibleForReview || 0;
  if (el.faqsTabCount) el.faqsTabCount.textContent = data.totalVerifiedFaqs || 0;
  if (el.logTabCount) el.logTabCount.textContent = data.totalLoggedDecisions || 0;

  const cb = data.classificationBreakdown || {};
  if (el.clsCountDuplicate) el.clsCountDuplicate.textContent = cb.CANONICAL_DUPLICATE || 0;
  if (el.clsCountSynthesis) el.clsCountSynthesis.textContent = cb.CANONICAL_SUPPORTED_SYNTHESIS || 0;
  if (el.clsCountReview) el.clsCountReview.textContent = cb.REQUIRES_REVIEW || 0;
  if (el.clsCountGuardrail) el.clsCountGuardrail.textContent = cb.GUARDRAIL_RESPONSE || 0;
  if (el.clsCountScope) el.clsCountScope.textContent = cb.OUT_OF_SCOPE || 0;
}

// Load Canonical FAQs
async function loadFaqs() {
  const faqs = await api.getFaqs();
  state.faqs = faqs;
  renderFaqs(faqs);
  populateFaqDropdown(faqs);
}

function renderFaqs(faqs) {
  if (!el.faqsContainer) return;
  if (!faqs || faqs.length === 0) {
    el.faqsContainer.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-muted);">No canonical FAQs found. Click "+ Add Canonical FAQ" above to create one.</div>`;
    return;
  }

  el.faqsContainer.innerHTML = faqs.map(f => `
    <div class="faq-card" data-id="${escapeHtml(f.id)}" data-drop-faq-id="${escapeHtml(f.id)}">
      <div class="faq-header">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span class="faq-id-badge">${escapeHtml(f.id)}</span>
          <span class="faq-category-badge">${escapeHtml(f.category || 'General')}</span>
        </div>
        <div class="faq-card-actions">
          <button class="faq-btn-icon" data-action="edit-faq" data-faq-id="${escapeHtml(f.id)}" title="Edit canonical answer or variants">
            ✏️ Edit
          </button>
          <button class="faq-btn-icon faq-btn-delete" data-action="delete-faq" data-faq-id="${escapeHtml(f.id)}" title="Permanently delete FAQ entry">
            🗑️ Delete
          </button>
        </div>
      </div>
      ${f.anchor ? `<div style="font-size: 11px; color: var(--text-muted); font-weight: 500;">Section Anchor: <span style="color: var(--navy); font-weight: 600;">${escapeHtml(f.anchor)}</span></div>` : ''}
      <div class="faq-canonical-answer">
        ${escapeHtml(f.answer || '')}
      </div>
      <div class="faq-variants-list" data-drop-faq-id="${escapeHtml(f.id)}">
        <div class="faq-variants-title">
          <span>Question Variants (${(f.questions || []).length})</span>
          <span class="faq-drag-hint" style="font-size: 11px; color: var(--text-muted); font-weight: 400; text-transform: none; margin-left: auto; margin-right: 8px;">⇄ Drag variant to move category</span>
          <button class="faq-btn-icon" style="padding: 2px 6px; font-size: 10px;" data-action="edit-faq" data-faq-id="${escapeHtml(f.id)}">
            + Add Variant
          </button>
        </div>
        <div class="faq-variants-tags" data-drop-faq-id="${escapeHtml(f.id)}">
          ${(f.questions || []).map(q => `
            <div class="variant-tag draggable-variant" draggable="true" data-action="drag-variant" data-faq-id="${escapeHtml(f.id)}" data-variant="${escapeHtml(q)}" title="Drag & drop onto another FAQ card to move category">
              <span class="variant-drag-handle" aria-hidden="true" title="Drag to reassign category">⋮⋮</span>
              <span class="variant-text">${escapeHtml(q)}</span>
              <button class="variant-remove-btn" data-action="delete-variant" data-faq-id="${escapeHtml(f.id)}" data-variant="${escapeHtml(q)}" title="Delete this variant">✕</button>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `).join('');
}

// FAQ Modal State & Handlers
let currentFaqModalMode = 'CREATE'; // 'CREATE' | 'EDIT'
let currentDeleteFaqId = null;

function openCreateFaqModal() {
  currentFaqModalMode = 'CREATE';
  el.faqModalTitle.textContent = 'Create New Canonical FAQ';
  el.faqModalBadge.textContent = 'NEW CANONICAL ENTRY';
  el.faqModalBadge.style.background = 'var(--text-green)';

  el.faqFormId.value = '';
  el.faqFormId.readOnly = false;
  el.faqFormId.style.opacity = '1';
  el.faqFormCategory.value = '';
  el.faqFormAnchor.value = '';
  el.faqFormAnswer.value = '';
  el.faqFormVariants.value = '';

  el.faqEditModal.style.display = 'flex';
  el.faqFormId.focus();
}

function openEditFaqModal(faqId) {
  const faq = state.faqs.find(f => f.id === faqId);
  if (!faq) {
    showToast(`FAQ "${faqId}" not found.`, 'error');
    return;
  }

  currentFaqModalMode = 'EDIT';
  el.faqModalTitle.textContent = `Edit Canonical FAQ: ${faq.id}`;
  el.faqModalBadge.textContent = 'EDIT CANONICAL ENTRY';
  el.faqModalBadge.style.background = 'var(--maroon)';

  el.faqFormId.value = faq.id;
  el.faqFormId.readOnly = true;
  el.faqFormId.style.opacity = '0.7';
  el.faqFormCategory.value = faq.category || '';
  el.faqFormAnchor.value = faq.anchor || '';
  el.faqFormAnswer.value = faq.answer || '';
  el.faqFormVariants.value = (faq.questions || []).join('\n');

  el.faqEditModal.style.display = 'flex';
  el.faqFormAnswer.focus();
}

function closeFaqModal() {
  if (el.faqEditModal) el.faqEditModal.style.display = 'none';
}

async function saveFaqModal() {
  const id = el.faqFormId.value.trim();
  const category = el.faqFormCategory.value.trim();
  const anchor = el.faqFormAnchor.value.trim();
  const answer = el.faqFormAnswer.value.trim();
  const variantsRaw = el.faqFormVariants.value.trim();

  if (!id && currentFaqModalMode === 'CREATE') {
    showToast('FAQ Identifier (Key) is required.', 'error');
    el.faqFormId.focus();
    return;
  }

  if (!answer) {
    showToast('Canonical Answer is required.', 'error');
    el.faqFormAnswer.focus();
    return;
  }

  const questions = variantsRaw ? variantsRaw.split('\n').map(q => q.trim()).filter(Boolean) : [];

  el.faqModalSaveBtn.disabled = true;
  el.faqModalSaveBtn.textContent = 'Saving...';

  try {
    if (currentFaqModalMode === 'CREATE') {
      await api.createFaq({ id, category, anchor, answer, questions });
      showToast(`Canonical FAQ "${id}" created successfully!`, 'success');
    } else {
      await api.updateFaq(id, { category, anchor, answer, questions });
      showToast(`Canonical FAQ "${id}" updated successfully!`, 'success');
    }

    closeFaqModal();
    await Promise.all([loadStats(), loadFaqs()]);
  } catch (err) {
    showToast(`Failed to save FAQ: ${err.message}`, 'error');
  } finally {
    el.faqModalSaveBtn.disabled = false;
    el.faqModalSaveBtn.textContent = 'Save Canonical FAQ';
  }
}

function openDeleteFaqModal(faqId) {
  const faq = state.faqs.find(f => f.id === faqId);
  if (!faq) return;

  currentDeleteFaqId = faqId;
  el.faqDeleteModalPreview.innerHTML = `
    <div><b>FAQ Identifier:</b> <span class="font-mono text-orange">${escapeHtml(faq.id)}</span></div>
    <div style="margin-top: 6px;"><b>Category:</b> ${escapeHtml(faq.category || 'General')}</div>
    <div style="margin-top: 6px;"><b>Question Variants:</b> ${(faq.questions || []).length} registered matchers</div>
    <div style="margin-top: 8px;"><b>Canonical Answer:</b></div>
    <div style="font-size: 12px; color: var(--text-secondary); background: rgba(0,0,0,0.04); padding: 8px 10px; border-radius: 4px; margin-top: 4px;">
      ${escapeHtml(faq.answer)}
    </div>
  `;

  el.faqDeleteModal.style.display = 'flex';
}

function closeFaqDeleteModal() {
  if (el.faqDeleteModal) el.faqDeleteModal.style.display = 'none';
  currentDeleteFaqId = null;
}

async function confirmDeleteFaq() {
  if (!currentDeleteFaqId) return;

  el.faqDeleteModalConfirmBtn.disabled = true;
  el.faqDeleteModalConfirmBtn.textContent = 'Deleting...';

  try {
    await api.deleteFaq(currentDeleteFaqId);
    showToast(`Canonical FAQ "${currentDeleteFaqId}" deleted successfully.`, 'info');
    closeFaqDeleteModal();
    await Promise.all([loadStats(), loadFaqs()]);
  } catch (err) {
    showToast(`Deletion failed: ${err.message}`, 'error');
  } finally {
    el.faqDeleteModalConfirmBtn.disabled = false;
    el.faqDeleteModalConfirmBtn.textContent = 'Delete FAQ';
  }
}

async function deleteFaqVariant(faqId, variantText) {
  if (!confirm(`Remove question variant "${variantText}" from ${faqId}?`)) {
    return;
  }

  try {
    await api.deleteFaqVariant(faqId, variantText);
    showToast(`Variant "${variantText}" removed from ${faqId}.`, 'info');
    await Promise.all([loadStats(), loadFaqs()]);
  } catch (err) {
    showToast(`Failed to remove variant: ${err.message}`, 'error');
  }
}

// Global exposure for inline onclick handlers
window.openEditFaqModal = openEditFaqModal;
window.openDeleteFaqModal = openDeleteFaqModal;
window.deleteFaqVariant = deleteFaqVariant;

function populateFaqDropdown(faqs) {
  if (!el.wsFaqSelect) return;
  el.wsFaqSelect.innerHTML = `
    <option value="">-- Select Destination FAQ --</option>
    ${faqs.map(f => `<option value="${escapeHtml(f.id)}">${escapeHtml(f.id)} (${(f.questions || []).length} variants)</option>`).join('')}
  `;
}

let activeCandidateReqId = 0;

// Helper to synchronize classification strip and select
function updateClassificationFilter(cls) {
  state.filters.classification = cls || 'ALL';
  if (el.classificationFilterSelect) {
    el.classificationFilterSelect.value = state.filters.classification;
  }
  document.querySelectorAll('.strip-item').forEach(item => {
    const itemCls = item.getAttribute('data-cls');
    if (state.filters.classification === itemCls) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });
}

// Load Candidates Queue
async function loadCandidates() {
  const currentSearch = state.filters.search;
  const thisReqId = ++activeCandidateReqId;

  const params = {
    page: state.pagination.page,
    limit: state.pagination.limit,
    status: state.filters.status,
    classification: state.filters.classification,
    search: currentSearch
  };

  try {
    const data = await api.getCandidates(params);
    if (thisReqId !== activeCandidateReqId) return; // Prevent race conditions
    state.candidates = data.candidates || [];
    state.pagination = data.pagination || state.pagination;
    renderCandidateTable(state.candidates);
  } catch (err) {
    if (thisReqId !== activeCandidateReqId) return;
    console.error('Failed to load candidates:', err);
    if (el.candidateTableBody) {
      el.candidateTableBody.innerHTML = `
        <tr>
          <td colspan="6" class="text-center py-5 text-danger">
            ⚠️ Error loading candidates: ${escapeHtml(err.message)}
          </td>
        </tr>
      `;
    }
  }
}

function renderCandidateTable(candidates) {
  if (candidates.length === 0) {
    el.candidateTableBody.innerHTML = `
      <tr>
        <td colspan="6" class="text-center py-5 text-muted" style="animation: rowFadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;">No candidates found matching the current filters.</td>
      </tr>
    `;
    updatePaginationUI();
    return;
  }

  el.candidateTableBody.innerHTML = candidates.map((c, idx) => `
    <tr class="clickable" style="animation-delay: ${Math.min(idx * 0.025, 0.22)}s;" data-candidate-id="${escapeHtml(c.id)}">
      <td class="font-mono" style="font-size: 12px; color: var(--text-orange); text-align: left; padding: 14px 8px 14px 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHtml(c.id)}">${escapeHtml(c.id)}</td>
      <td style="overflow: hidden; padding-left: 10px;">
        <div style="font-weight: 600; font-size: 15.5px; color: var(--text-primary); margin-bottom: 4px; line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHtml(c.originalQuery || '')}">${escapeHtml(c.originalQuery || '')}</div>
        <div style="font-size: 13.5px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.45;" title="${escapeHtml(c.answer || '')}">${escapeHtml((c.answer || '').substring(0, 110))}...</div>
      </td>
      <td style="text-align: center;">${getClassificationBadge(c.classification)}</td>
      <td style="text-align: center;">
        <span style="font-weight: 600; font-size: 12px; color: ${getRecommendationColor(c.recommendation)};">
          ${escapeHtml(c.recommendation || '-')}
        </span>
      </td>
      <td style="text-align: center;">
        ${getStatusPill(c.status)}
      </td>
      <td style="text-align: center; width: 125px; min-width: 125px; padding: 10px 18px 10px 8px; white-space: nowrap;">
        <button class="btn btn-secondary btn-sm" data-action="inspect-candidate" data-candidate-id="${escapeHtml(c.id)}" style="min-width: 88px; display: inline-flex; align-items: center; justify-content: center; white-space: nowrap;">
          Inspect ↗
        </button>
      </td>
    </tr>
  `).join('');

  updatePaginationUI();
}

function updatePaginationUI() {
  const p = state.pagination;
  el.paginationInfo.textContent = `Showing ${(p.page - 1) * p.limit + (state.candidates.length > 0 ? 1 : 0)}–${(p.page - 1) * p.limit + state.candidates.length} of ${p.total} candidates`;
  el.pageIndicator.textContent = `Page ${p.page} of ${p.totalPages}`;
  el.prevPageBtn.disabled = p.page <= 1;
  el.nextPageBtn.disabled = p.page >= p.totalPages;
}

// Helpers for badges and pills
function getClassificationBadge(cls) {
  switch (cls) {
    case 'CANONICAL_DUPLICATE':
      return `<span class="cls-tag tag-duplicate">CANONICAL_DUPLICATE</span>`;
    case 'CANONICAL_SUPPORTED_SYNTHESIS':
      return `<span class="cls-tag tag-synthesis">SUPPORTED_SYNTHESIS</span>`;
    case 'REQUIRES_REVIEW':
      return `<span class="cls-tag tag-review">REQUIRES_REVIEW</span>`;
    case 'GUARDRAIL_RESPONSE':
      return `<span class="cls-tag tag-guardrail">GUARDRAIL_RESPONSE</span>`;
    case 'OUT_OF_SCOPE':
      return `<span class="cls-tag tag-scope">OUT_OF_SCOPE</span>`;
    default:
      return `<span class="cls-tag">${escapeHtml(cls || '-')}</span>`;
  }
}

function getStatusPill(status) {
  switch (status) {
    case 'PENDING':
      return `<span class="status-pill pill-pending">PENDING</span>`;
    case 'PROMOTED':
      return `<span class="status-pill pill-promoted">VARIANT PROMOTED</span>`;
    case 'REJECTED':
      return `<span class="status-pill pill-rejected">REJECTED</span>`;
    case 'KEEP_FOR_REVIEW':
      return `<span class="status-pill pill-keep">KEEP REVIEW</span>`;
    default:
      return `<span class="status-pill pill-neutral">${escapeHtml(status || 'PENDING')}</span>`;
  }
}

function getRecommendationColor(rec) {
  switch (rec) {
    case 'PROMOTE': return 'var(--text-green)';
    case 'REJECT': return 'var(--text-red)';
    case 'KEEP FOR REVIEW': return 'var(--text-yellow)';
    default: return 'var(--text-secondary)';
  }
}

// Load Audit Logs
async function loadLogs() {
  const params = {
    decision: state.logFilter,
    limit: 100
  };
  const data = await api.getLogs(params);
  state.logs = data.logs || [];
  renderLogs(state.logs);
}

function renderLogs(logs) {
  if (!el.logTableBody) return;
  if (logs.length === 0) {
    el.logTableBody.innerHTML = `
      <tr>
        <td colspan="6" class="text-center py-5 text-muted">No audit logs found.</td>
      </tr>
    `;
    return;
  }

  el.logTableBody.innerHTML = logs.map((l, idx) => `
    <tr style="animation-delay: ${Math.min(idx * 0.025, 0.22)}s;">
      <td class="font-mono" style="font-size: 11px; color: var(--text-muted); text-align: left; padding-left: 16px; white-space: nowrap;">${escapeHtml(new Date(l.reviewerDecisionTimestamp).toLocaleString())}</td>
      <td style="text-align: center;">${getStatusPill(l.decision)}</td>
      <td class="font-mono" style="font-size: 12px; color: var(--text-orange); text-align: left; padding: 14px 8px 14px 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHtml(l.candidateId || '')}">${escapeHtml(l.candidateId || '-')}</td>
      <td style="overflow: hidden; padding-left: 10px;">
        <div style="font-weight: 500; font-size: 14px; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHtml(l.originalQuery || '')}">${escapeHtml(l.originalQuery || '')}</div>
      </td>
      <td class="font-mono" style="font-size: 12px; color: var(--text-blue); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHtml(l.destinationFaqId || '')}">${escapeHtml(l.destinationFaqId || '—')}</td>
      <td style="text-align: center;">${getClassificationBadge(l.classification)}</td>
    </tr>
  `).join('');
}

// ══════════════════════════════════════════════════════════
// BATCH WORKSTATION LOGIC
// ══════════════════════════════════════════════════════════

function getActiveBatchSize() {
  if (state.batch.size === 'custom') {
    const customVal = parseInt(state.batch.customSize, 10);
    return (!isNaN(customVal) && customVal > 0) ? Math.min(customVal, 100) : 25;
  }
  const val = parseInt(state.batch.size, 10);
  return (!isNaN(val) && val > 0) ? val : 25;
}

function updateBatchSizeSelection(size, customVal = null) {
  state.batch.size = size;
  if (customVal != null && !isNaN(customVal)) {
    state.batch.customSize = customVal;
  }

  // Sync top bar controls
  if (el.batchSizeControl) {
    el.batchSizeControl.querySelectorAll('.seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-size') === String(size));
    });
  }
  if (el.customBatchSizeInput) {
    el.customBatchSizeInput.style.display = size === 'custom' ? 'inline-block' : 'none';
    if (size === 'custom') el.customBatchSizeInput.value = state.batch.customSize;
  }

  // Sync complete screen controls
  if (el.completeBatchSizeControl) {
    el.completeBatchSizeControl.querySelectorAll('.seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-size') === String(size));
    });
  }
  if (el.completeCustomBatchSizeInput) {
    el.completeCustomBatchSizeInput.style.display = size === 'custom' ? 'inline-block' : 'none';
    if (size === 'custom') el.completeCustomBatchSizeInput.value = state.batch.customSize;
  }

  // Update complete button text
  const remaining = state.stats ? state.stats.eligibleForReview : 0;
  if (el.batchReviewRemainingBtn) {
    if (remaining === 0) {
      el.batchReviewRemainingBtn.disabled = true;
      el.batchReviewRemainingBtn.classList.add('btn-disabled');
      el.batchReviewRemainingBtn.textContent = 'All Eligible Candidates Reviewed ✓';
    } else {
      el.batchReviewRemainingBtn.disabled = false;
      el.batchReviewRemainingBtn.classList.remove('btn-disabled');
      const effSize = getActiveBatchSize();
      const nextCount = Math.min(effSize, remaining);
      el.batchReviewRemainingBtn.textContent = `Review Next ${nextCount} Candidate${nextCount === 1 ? '' : 's'}`;
    }
  }
}

async function startBatchReview(batchType = 'eligible') {
  try {
    const batchSize = getActiveBatchSize();
    const params = {
      page: 1,
      limit: batchSize,
      status: 'PENDING',
      classification: batchType === 'eligible' ? 'ELIGIBLE' : 'ALL'
    };

    const data = await api.getCandidates(params);
    const queue = data.candidates || [];

    if (queue.length === 0) {
      switchTab('batch');
      el.workstationContainer.style.display = 'none';
      el.batchCompleteScreen.style.display = 'flex';
      showToast('No eligible pending candidates available for batch review.', 'info');
      await loadStats();
      showBatchCompleteScreen();
      return;
    }

    state.batch.queue = queue;
    state.batch.currentIndex = 0;
    state.batch.stats = { promoted: 0, rejected: 0, kept: 0 };

    el.batchCompleteScreen.style.display = 'none';
    el.workstationContainer.style.display = 'grid';

    switchTab('batch');
    renderCurrentBatchCandidate();
  } catch (err) {
    showToast(`Failed to load batch: ${err.message}`, 'error');
  }
}

async function openWorkstationForCandidate(candidateId) {
  try {
    const candidate = await api.getCandidateById(candidateId);
    if (!candidate) throw new Error('Candidate not found.');

    if (state.candidates && state.candidates.length > 0) {
      const idx = state.candidates.findIndex(c => c.id === candidateId);
      if (idx !== -1) {
        state.batch.queue = [...state.candidates];
        state.batch.currentIndex = idx;
      } else {
        state.batch.queue = [candidate];
        state.batch.currentIndex = 0;
      }
    } else {
      state.batch.queue = [candidate];
      state.batch.currentIndex = 0;
    }

    el.batchCompleteScreen.style.display = 'none';
    el.workstationContainer.style.display = 'grid';

    switchTab('batch');
    renderCurrentBatchCandidate();
  } catch (err) {
    showToast(`Failed to inspect candidate: ${err.message}`, 'error');
  }
}

function renderCurrentBatchCandidate() {
  const q = state.batch.queue;
  const idx = state.batch.currentIndex;

  if (idx >= q.length) {
    showBatchCompleteScreen();
    return;
  }

  const c = q[idx];
  state.currentCandidate = c;

  // Header & Progress
  el.batchHeading.textContent = `Batch Review — Candidate ${idx + 1} of ${q.length}`;
  el.batchProgressLabel.textContent = `Candidate ${idx + 1} of ${q.length} (${Math.round(((idx + 1) / q.length) * 100)}%)`;
  el.batchProgressFill.style.width = `${((idx + 1) / q.length) * 100}%`;

  const candStatus = c.status || 'PENDING';
  el.wsCandidateStatus.textContent = candStatus === 'PROMOTED'
    ? 'VARIANT PROMOTED'
    : candStatus === 'KEEP_FOR_REVIEW' ? 'KEEP REVIEW' : candStatus;
  el.wsCandidateStatus.className = `status-pill ${candStatus === 'PROMOTED' ? 'pill-promoted' : candStatus === 'REJECTED' ? 'pill-rejected' : candStatus === 'KEEP_FOR_REVIEW' ? 'pill-keep' : 'pill-pending'}`;

  el.wsCandidateId.textContent = c.id;
  const scoreNum = c.confidenceScore != null ? Number(c.confidenceScore) : 0.85;
  el.wsConfidenceScore.textContent = `${Math.round(scoreNum <= 1 ? scoreNum * 100 : scoreNum)}%`;
  el.wsModelUsed.textContent = c.modelUsed || 'gemini-3.6-flash';
  el.wsOriginalQuery.textContent = c.originalQuery;
  el.wsCandidateAnswer.textContent = c.answer;

  // Classification & Evidence
  el.wsClassificationTag.innerHTML = getClassificationBadge(c.classification);
  el.wsQueryNature.textContent = c.queryNature || 'semantic paraphrase';
  el.wsRecommendation.textContent = c.recommendation || 'KEEP FOR REVIEW';
  el.wsRecommendation.style.color = getRecommendationColor(c.recommendation);
  el.wsReason.textContent = c.reason || 'Candidate evaluated for canonical consistency.';
  el.wsGroundingEvidence.textContent = c.groundingEvidence || 'portfolio.identity / portfolio.skills';
  if (el.wsCurrentRoute) {
    const route = c.routeIntegrity;
    if (!route) {
      el.wsCurrentRoute.textContent = 'Not promoted to a canonical FAQ variant.';
    } else if (route.status === 'RESOLVES_TO_DESTINATION') {
      el.wsCurrentRoute.textContent = `Resolves to selected FAQ: ${route.matchedFaqId} (${route.retrievalTier}).`;
    } else if (route.status === 'RESOLVES_ELSEWHERE') {
      el.wsCurrentRoute.textContent = `Mismatch: selected ${route.destinationFaqId || 'no FAQ'}, but current matching selects ${route.matchedFaqId} (${route.retrievalTier}).`;
    } else if (route.status === 'AMBIGUOUS') {
      el.wsCurrentRoute.textContent = `Ambiguous exact match for selected FAQ ${route.destinationFaqId || 'unknown'}; MIRA will not choose one automatically.`;
    } else {
      el.wsCurrentRoute.textContent = `No current verified FAQ match for selected FAQ ${route.destinationFaqId || 'unknown'}.`;
    }
  }

  // Destination FAQ Selector Pre-selection
  if (c.destinationFaqId) {
    el.wsFaqSelect.value = c.destinationFaqId;
  } else {
    el.wsFaqSelect.value = '';
  }
  updateFaqPreview();

  // Navigation Buttons
  el.wsPrevBtn.disabled = idx <= 0;
  el.wsNextBtn.disabled = idx >= q.length - 1;

  // Active Decision State Highlight
  el.wsPromoteBtn.classList.toggle('btn-active-decision', candStatus === 'PROMOTED');
  el.wsRejectBtn.classList.toggle('btn-active-decision', candStatus === 'REJECTED');
  el.wsKeepBtn.classList.toggle('btn-active-decision', candStatus === 'KEEP_FOR_REVIEW');
}

function updateFaqPreview() {
  const selectedFaqId = el.wsFaqSelect.value;
  const faq = state.faqs.find(f => f.id === selectedFaqId);

  if (faq) {
    el.wsFaqPreviewTitle.textContent = `Target FAQ: ${faq.id}`;
    el.wsFaqPreviewAnswer.textContent = faq.answer;
    el.wsFaqVariantsCount.textContent = `${(faq.questions || []).length} existing query variants in cache`;
  } else {
    el.wsFaqPreviewTitle.textContent = `Target FAQ: Not Selected`;
    el.wsFaqPreviewAnswer.textContent = `Select an FAQ above to inspect canonical answer.`;
    el.wsFaqVariantsCount.textContent = `0 existing variants`;
  }
  el.wsFaqSelect.blur();
}

function showBatchCompleteScreen() {
  el.workstationContainer.style.display = 'none';
  el.batchCompleteScreen.style.display = 'flex';

  el.batchStatPromoted.textContent = state.batch.stats.promoted;
  el.batchStatRejected.textContent = state.batch.stats.rejected;
  el.batchStatKept.textContent = state.batch.stats.kept;

  const remaining = state.stats ? state.stats.eligibleForReview : 0;
  el.batchStatRemaining.textContent = remaining;

  if (remaining === 0) {
    el.batchReviewRemainingBtn.disabled = true;
    el.batchReviewRemainingBtn.classList.add('btn-disabled');
    el.batchReviewRemainingBtn.textContent = 'All Eligible Candidates Reviewed ✓';
    if (el.batchCompleteDesc) {
      el.batchCompleteDesc.textContent = 'Queue cleared! All eligible candidates in the repository have been reviewed.';
    }
  } else {
    el.batchReviewRemainingBtn.disabled = false;
    el.batchReviewRemainingBtn.classList.remove('btn-disabled');
    const effSize = getActiveBatchSize();
    const nextCount = Math.min(effSize, remaining);
    el.batchReviewRemainingBtn.textContent = `Review Next ${nextCount} Candidate${nextCount === 1 ? '' : 's'}`;
    if (el.batchCompleteDesc) {
      el.batchCompleteDesc.textContent = `You have reviewed all candidates in this batch. ${remaining} eligible candidate${remaining === 1 ? '' : 's'} remain in queue.`;
    }
  }
}

// ══════════════════════════════════════════════════════════
// DRY-RUN SAFETY CONFIRMATION MODAL & ACTIONS
// ══════════════════════════════════════════════════════════

function promptPromoteCurrent() {
  const c = state.currentCandidate;
  if (!c) return;

  const targetFaqId = el.wsFaqSelect.value;
  if (!targetFaqId) {
    showToast('Please select a Destination FAQ before promoting.', 'error');
    el.wsFaqSelect.focus();
    return;
  }

  const targetFaq = state.faqs.find(f => f.id === targetFaqId);

  state.pendingAction = {
    type: 'PROMOTE',
    candidateId: c.id,
    destinationFaqId: targetFaqId
  };

  el.modalActionBadge.textContent = 'PROPOSED ACTION: PROMOTE';
  el.modalActionBadge.style.background = 'var(--text-green)';
  el.modalTitle.textContent = 'Confirm Candidate Promotion';

  el.modalPreview.innerHTML = `
    <div><b>Candidate ID:</b> <span class="font-mono text-orange">${escapeHtml(c.id)}</span></div>
    <div style="margin-top: 8px;"><b>Question Variant to Add:</b></div>
    <div style="font-size: 14px; font-weight: 600; color: #fff; background: rgba(255,255,255,0.05); padding: 8px 12px; border-radius: 6px; margin: 4px 0 10px 0;">
      "${escapeHtml(c.originalQuery)}"
    </div>
    <div><b>Destination Canonical FAQ:</b> <span class="font-mono text-blue">${escapeHtml(targetFaqId)}</span></div>
    <div style="margin-top: 8px;"><b>Effect:</b> Adds this question as a variant for the selected canonical FAQ in Layer 2.</div>
    <div><b>Generated response:</b> Remains unverified and is not served directly.</div>
    <div><b>Canonical Answer Text:</b> <span class="text-green font-semibold">100% UNCHANGED</span></div>
    <div><b>Provenance Log:</b> Will append permanent record with timestamp.</div>
  `;

  el.modalAlert.innerHTML = `
    ⚠️ <b>Safety Notice:</b> Only the question variant is promoted. MIRA answers with the selected FAQ's canonical answer; the generated candidate response and portfolio facts are not promoted or modified.
  `;

  el.modalConfirmBtn.className = 'btn btn-success';
  el.modalConfirmBtn.textContent = 'Confirm Promotion';
  el.actionModal.style.display = 'flex';
}

function promptRejectCurrent() {
  const c = state.currentCandidate;
  if (!c) return;

  state.pendingAction = {
    type: 'REJECT',
    candidateId: c.id
  };

  el.modalActionBadge.textContent = 'PROPOSED ACTION: REJECT';
  el.modalActionBadge.style.background = 'var(--text-red)';
  el.modalTitle.textContent = 'Confirm Candidate Rejection';

  el.modalPreview.innerHTML = `
    <div><b>Candidate ID:</b> <span class="font-mono text-orange">${escapeHtml(c.id)}</span></div>
    <div style="margin-top: 8px;"><b>Visitor Query:</b></div>
    <div style="font-size: 14px; font-weight: 600; color: #fff; background: rgba(255,255,255,0.05); padding: 8px 12px; border-radius: 6px; margin: 4px 0 10px 0;">
      "${escapeHtml(c.originalQuery)}"
    </div>
    <div><b>Classification:</b> ${escapeHtml(c.classification)}</div>
    <div><b>Effect:</b> Candidate will be marked as REJECTED in governance provenance.</div>
    <div><b>FAQ Ground Truth:</b> <span class="text-green font-semibold">100% UNCHANGED</span></div>
  `;

  el.modalAlert.innerHTML = `
    ℹ️ <b>Governance Record:</b> Rejection logs a human decision to reject this query from ever entering canonical FAQ knowledge.
  `;

  el.modalConfirmBtn.className = 'btn btn-danger';
  el.modalConfirmBtn.textContent = 'Confirm Rejection';
  el.actionModal.style.display = 'flex';
}

function promptKeepCurrent() {
  const c = state.currentCandidate;
  if (!c) return;

  state.pendingAction = {
    type: 'KEEP',
    candidateId: c.id
  };

  el.modalActionBadge.textContent = 'PROPOSED ACTION: KEEP FOR REVIEW';
  el.modalActionBadge.style.background = 'var(--text-yellow)';
  el.modalTitle.textContent = 'Keep Candidate For Review';

  el.modalPreview.innerHTML = `
    <div><b>Candidate ID:</b> <span class="font-mono text-orange">${escapeHtml(c.id)}</span></div>
    <div style="margin-top: 8px;"><b>Visitor Query:</b> "${escapeHtml(c.originalQuery)}"</div>
    <div style="margin-top: 8px;"><b>Effect:</b> Marks candidate as retained for deeper human review.</div>
    <div><b>Status:</b> Stays in candidate cache with <span class="font-mono">verified: false</span>.</div>
  `;

  el.modalAlert.innerHTML = `
    ℹ️ <b>Retention Notice:</b> The candidate remains in the governance store for later review. Because its answer is unverified, it is not served from Layer 3 and is not added to the canonical FAQ.
  `;

  el.modalConfirmBtn.className = 'btn btn-warning';
  el.modalConfirmBtn.textContent = 'Keep for Review';
  el.actionModal.style.display = 'flex';
}

// Quick Direct Decision (Bypasses verification modal on Ctrl+Key)
async function quickExecuteAction(type) {
  const c = state.currentCandidate;
  if (!c) return;

  if (type === 'PROMOTE') {
    const targetFaqId = el.wsFaqSelect.value;
    if (!targetFaqId) {
      showToast('Please select a Destination FAQ before promoting.', 'error');
      el.wsFaqSelect.focus();
      return;
    }
    state.pendingAction = {
      type: 'PROMOTE',
      candidateId: c.id,
      destinationFaqId: targetFaqId
    };
  } else if (type === 'REJECT') {
    state.pendingAction = {
      type: 'REJECT',
      candidateId: c.id
    };
  } else if (type === 'KEEP') {
    state.pendingAction = {
      type: 'KEEP',
      candidateId: c.id
    };
  }

  await executePendingAction();
}

// Execute Confirmed Action
async function executePendingAction() {
  if (!state.pendingAction) return;

  const { type, candidateId, destinationFaqId } = state.pendingAction;
  el.modalConfirmBtn.disabled = true;
  el.modalConfirmBtn.textContent = 'Applying...';

  try {
    const newStatus = type === 'PROMOTE' ? 'PROMOTED' : (type === 'REJECT' ? 'REJECTED' : 'KEEP_FOR_REVIEW');

    if (type === 'PROMOTE') {
      const res = await api.promote(candidateId, destinationFaqId);
      showToast(`Candidate ${candidateId} promoted to ${destinationFaqId}!`, 'success');
      state.batch.stats.promoted++;
    } else if (type === 'REJECT') {
      const res = await api.reject(candidateId);
      showToast(`Candidate ${candidateId} rejected.`, 'info');
      state.batch.stats.rejected++;
    } else if (type === 'KEEP') {
      const res = await api.keep(candidateId);
      showToast(`Candidate ${candidateId} retained for review.`, 'info');
      state.batch.stats.kept++;
    }

    // 1. Immediately update status in active batch review queue
    const batchItem = state.batch.queue.find(item => item.id === candidateId);
    if (batchItem) {
      batchItem.status = newStatus;
      if (type === 'PROMOTE') {
        batchItem.destinationFaqId = destinationFaqId;
      }
    }

    // 2. Update current candidate reference if active
    if (state.currentCandidate && state.currentCandidate.id === candidateId) {
      state.currentCandidate.status = newStatus;
      if (type === 'PROMOTE') {
        state.currentCandidate.destinationFaqId = destinationFaqId;
      }
    }

    // 3. Update candidate queue cache
    const qItem = state.candidates.find(item => item.id === candidateId);
    if (qItem) {
      qItem.status = newStatus;
      if (type === 'PROMOTE') {
        qItem.destinationFaqId = destinationFaqId;
      }
    }

    closeModal();

    // Refresh background stats, FAQs & audit logs
    await Promise.all([loadStats(), loadFaqs(), loadLogs()]);

    // Advance to next candidate in batch
    state.batch.currentIndex++;
    renderCurrentBatchCandidate();

  } catch (err) {
    showToast(`Action failed: ${err.message}`, 'error');
  } finally {
    el.modalConfirmBtn.disabled = false;
  }
}

function closeModal() {
  el.actionModal.style.display = 'none';
  state.pendingAction = null;
}

// ══════════════════════════════════════════════════════════
// TAB SWITCHING & EVENT LISTENERS
// ══════════════════════════════════════════════════════════

function switchTab(tabName) {
  state.activeTab = tabName;

  el.navTabs.forEach(t => {
    if (t.getAttribute('data-tab') === tabName) {
      t.classList.add('active');
    } else {
      t.classList.remove('active');
    }
  });

  Object.keys(el.panes).forEach(paneKey => {
    if (paneKey === tabName) {
      el.panes[paneKey].classList.add('active');
    } else {
      el.panes[paneKey].classList.remove('active');
    }
  });

  if (tabName === 'queue') {
    loadCandidates();
  } else if (tabName === 'faqs') {
    loadFaqs();
  } else if (tabName === 'provenance') {
    loadLogs();
  } else if (tabName === 'analytics') {
    loadAnalytics();
  }
}

// ══════════════════════════════════════════════════
// RECRUITER INTENT ANALYTICS — Load & Render
// ══════════════════════════════════════════════════
let analyticsData = null;

async function loadAnalytics() {
  const containers = [
    document.getElementById('competencyHeatmapContainer'),
    document.getElementById('personaBreakdownContainer'),
    document.getElementById('blindspotClustersContainer'),
    document.getElementById('recentQueriesContainer')
  ];
  containers.forEach(c => { if (c) c.innerHTML = '<div class="analytics-loading">Loading data...</div>'; });

  try {
    const data = await api.getAnalytics();
    analyticsData = data;
    renderAnalyticsSummary(data.summary || {});
    renderCompetencyHeatmap(data.competencyHeatmap || []);
    renderPersonaBreakdown(data.personaBreakdown || []);
    renderBlindspotClusters(data.blindspotClusters || []);
    renderRecentQueryFeed(data.recentTaggedQueries || []);
  } catch (err) {
    console.error('[Analytics] Failed to load:', err);
    containers.forEach(c => { if (c) c.innerHTML = '<div class="analytics-loading" style="color:#b91c1c">Failed to load analytics. Check server logs.</div>'; });
  }
}

function renderAnalyticsSummary(summary) {
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('akpiTotalQueries', summary.totalAnalyzedQueries ?? '—');
  set('akpiTopCompetency', summary.topCompetency ?? '—');
  set('akpiTopPersona', summary.topPersona ?? '—');
  set('akpiBlindspots', summary.totalBlindspotQueries ?? '—');
  set('akpiCacheHit', summary.cacheHitRatio ?? '—');
}

function renderCompetencyHeatmap(items) {
  const container = document.getElementById('competencyHeatmapContainer');
  if (!container) return;
  if (!items.length) {
    container.innerHTML = '<div class="analytics-loading">No query data available yet. Queries will appear as visitors interact with MIRA.</div>';
    return;
  }
  const maxCount = Math.max(...items.map(i => i.count), 1);
  container.innerHTML = items.map(item => {
    const barWidth = maxCount > 0 ? Math.round((item.count / maxCount) * 100) : 0;
    return `
      <div class="comp-row">
        <div class="comp-dot" style="background:${escapeHtml(item.color)}"></div>
        <div class="comp-label" title="${escapeHtml(item.description)}">${escapeHtml(item.name)}</div>
        <div class="comp-bar-track">
          <div class="comp-bar-fill" style="width:${barWidth}%;background:${escapeHtml(item.color)}30;border:1px solid ${escapeHtml(item.color)}60"></div>
        </div>
        <div class="comp-pct">${item.percentage}%</div>
        <div class="comp-count">${item.count}</div>
      </div>`;
  }).join('');
  // Animate bars after paint
  requestAnimationFrame(() => {
    container.querySelectorAll('.comp-bar-fill').forEach((bar, i) => {
      const target = items[i];
      const maxC = Math.max(...items.map(x => x.count), 1);
      const w = maxC > 0 ? Math.round((target.count / maxC) * 100) : 0;
      bar.style.width = '0%';
      setTimeout(() => { bar.style.width = w + '%'; }, 60);
    });
  });
}

function renderPersonaBreakdown(items) {
  const container = document.getElementById('personaBreakdownContainer');
  if (!container) return;
  if (!items.length) {
    container.innerHTML = '<div class="analytics-loading">No persona data yet.</div>';
    return;
  }
  const PERSONA_COLORS = {
    tech_lead: '#7c3aed',
    hr_recruiter: '#0284c7',
    executive: '#b45309',
    academic: '#be185d',
    general_visitor: '#6b7280'
  };
  container.innerHTML = '<div class="persona-list">' + items.map(p => {
    const color = PERSONA_COLORS[p.id] || '#6b7280';
    return `
      <div class="persona-row">
        <div class="persona-meta">
          <span class="persona-name">${escapeHtml(p.name)}</span>
          <span class="persona-pct-val">${p.percentage}%</span>
        </div>
        <div class="persona-sub">${escapeHtml(p.subtitle || '')} &nbsp;·&nbsp; ${p.count} queries</div>
        <div class="persona-track">
          <div class="persona-fill" data-pct="${p.percentage}" style="width:0%;background:${color}"></div>
        </div>
      </div>`;
  }).join('') + '</div>';
  // Animate fills
  requestAnimationFrame(() => {
    container.querySelectorAll('.persona-fill').forEach(fill => {
      const pct = parseFloat(fill.getAttribute('data-pct') || '0');
      setTimeout(() => { fill.style.width = pct + '%'; }, 80);
    });
  });
}

function renderBlindspotClusters(clusters) {
  const container = document.getElementById('blindspotClustersContainer');
  if (!container) return;
  if (!clusters.length) {
    container.innerHTML = '<div class="blindspot-empty">✅ No blindspot clusters detected. All visitor queries are well-grounded in portfolio content.</div>';
    return;
  }
  container.innerHTML = '<div class="blindspot-grid">' + clusters.map(c => {
    const samples = (c.sampleQueries || []).slice(0, 3).map(q =>
      `<button type="button" class="blindspot-sample blindspot-review-link" data-review-query="${escapeHtml(q)}" aria-label="Review this query in Candidate Queue: ${escapeHtml(q)}" title="Find this query in the Candidate Queue"><span class="blindspot-review-query">"${escapeHtml(q)}"</span><span class="blindspot-review-action">Review query <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 8h9M8 4l4 4-4 4"/></svg></span></button>`
    ).join('');
    return `
      <div class="blindspot-card">
        <div class="blindspot-header">
          <div class="blindspot-topic">${escapeHtml(c.topic)}</div>
          <div class="blindspot-count-badge">${c.matchedQueriesCount} queries</div>
        </div>
        ${samples ? `<div class="blindspot-samples">${samples}</div>` : ''}
        <div class="blindspot-rec"><strong>Recommendation:</strong> ${escapeHtml(c.recommendation)}</div>
      </div>`;
  }).join('') + '</div>';
}

function openBlindspotQueryForReview(query) {
  if (!query) return;

  state.filters.status = 'ALL';
  state.filters.classification = 'ALL';
  state.filters.search = query;
  state.pagination.page = 1;

  if (el.queueSearchInput) el.queueSearchInput.value = query;
  if (el.queueSearchClearBtn) el.queueSearchClearBtn.style.display = 'inline-flex';
  if (el.statusFilterControl) {
    el.statusFilterControl.querySelectorAll('.seg-btn').forEach(button => {
      button.classList.toggle('active', button.getAttribute('data-val') === 'ALL');
    });
  }
  updateClassificationFilter('ALL');
  switchTab('queue');
  document.querySelector('#paneQueue .toolbar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderRecentQueryFeed(queries) {
  const container = document.getElementById('recentQueriesContainer');
  if (!container) return;
  if (!queries.length) {
    container.innerHTML = '<div class="analytics-loading">No recent queries available.</div>';
    return;
  }
  const header = `
    <div class="query-feed">
      <div class="qfeed-row qfeed-header">
        <div>Query</div>
        <div>Persona</div>
        <div>Competencies</div>
        <div>Confidence</div>
      </div>`;
  const rows = queries.map(q => {
    const score = parseFloat(q.confidenceScore || 0);
    const scoreClass = score >= 0.88 ? 'score-high' : score >= 0.70 ? 'score-mid' : 'score-low';
    const compTags = (q.competencies || []).slice(0, 3).map(c =>
      `<span class="qfeed-comp-tag">${escapeHtml(c.split(' ')[0])}</span>`
    ).join('');
    return `
      <div class="qfeed-row">
        <div class="qfeed-query" title="${escapeHtml(q.query)}">${escapeHtml(q.query)}</div>
        <div class="qfeed-persona">${escapeHtml(q.persona || '—')}</div>
        <div class="qfeed-competencies">${compTags}</div>
        <div class="qfeed-score ${scoreClass}">${(score * 100).toFixed(0)}%</div>
      </div>`;
  }).join('');
  container.innerHTML = header + rows + '</div>';
}

function escapeHtml(text) {
  if (text == null) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Event Listeners
function setupEventListeners() {
  // Navigation Tabs
  el.navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const tabName = tab.getAttribute('data-tab');
      if (tabName === 'batch') {
        if (state.batch.queue.length === 0 || state.batch.currentIndex >= state.batch.queue.length) {
          startBatchReview('eligible');
        } else {
          switchTab('batch');
          el.batchCompleteScreen.style.display = 'none';
          el.workstationContainer.style.display = 'grid';
          renderCurrentBatchCandidate();
        }
      } else {
        switchTab(tabName);
      }
    });
  });

  // Refresh All Data
  el.refreshAllBtn.addEventListener('click', async () => {
    showToast('Refreshing all data from disk...', 'info');
    await Promise.all([loadStats(), loadFaqs(), loadCandidates(), loadLogs()]);
    showToast('Data refresh complete.', 'success');
  });

  // Refresh Analytics Button
  const refreshAnalyticsBtn = document.getElementById('refreshAnalyticsBtn');
  if (refreshAnalyticsBtn) {
    refreshAnalyticsBtn.addEventListener('click', async () => {
      showToast('Refreshing recruiter analytics...', 'info');
      await loadAnalytics();
      showToast('Analytics refreshed.', 'success');
    });
  }

  const blindspotClustersContainer = document.getElementById('blindspotClustersContainer');
  if (blindspotClustersContainer) {
    blindspotClustersContainer.addEventListener('click', event => {
      const reviewLink = event.target.closest('.blindspot-review-link');
      if (reviewLink) openBlindspotQueryForReview(reviewLink.dataset.reviewQuery || '');
    });
  }

  // Classification Strip Click Filter (Toggle or Switch)
  document.querySelectorAll('.strip-item').forEach(item => {
    item.addEventListener('click', () => {
      const cls = item.getAttribute('data-cls');
      const targetCls = (state.filters.classification === cls) ? 'ALL' : cls;
      updateClassificationFilter(targetCls);
      state.pagination.page = 1;
      switchTab('queue');
      loadCandidates();
    });
  });

  // Queue Status Segmented Control
  el.statusFilterControl.querySelectorAll('.seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      el.statusFilterControl.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.filters.status = btn.getAttribute('data-val');
      state.pagination.page = 1;
      loadCandidates();
    });
  });

  // Classification Select
  el.classificationFilterSelect.addEventListener('change', () => {
    updateClassificationFilter(el.classificationFilterSelect.value);
    state.pagination.page = 1;
    loadCandidates();
  });

  // Search Input with Debounce, Immediate Enter Key Execution & Clear Button
  let searchTimeout = null;
  const triggerQueueSearch = () => {
    clearTimeout(searchTimeout);
    const query = el.queueSearchInput ? el.queueSearchInput.value.trim() : '';
    if (el.queueSearchClearBtn) {
      el.queueSearchClearBtn.style.display = query ? 'inline-flex' : 'none';
    }
    state.filters.search = query;
    state.pagination.page = 1;
    loadCandidates();
  };

  if (el.queueSearchInput) {
    el.queueSearchInput.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      const query = el.queueSearchInput.value.trim();
      if (el.queueSearchClearBtn) {
        el.queueSearchClearBtn.style.display = query ? 'inline-flex' : 'none';
      }
      searchTimeout = setTimeout(triggerQueueSearch, 250);
    });

    el.queueSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.isComposing || e.keyCode === 229) return;
        triggerQueueSearch();
      }
    });

    el.queueSearchInput.addEventListener('search', triggerQueueSearch);
  }

  if (el.queueSearchClearBtn) {
    el.queueSearchClearBtn.addEventListener('click', () => {
      if (el.queueSearchInput) {
        el.queueSearchInput.value = '';
        el.queueSearchInput.focus();
      }
      triggerQueueSearch();
    });
  }

  // Pagination
  el.prevPageBtn.addEventListener('click', () => {
    if (state.pagination.page > 1) {
      state.pagination.page--;
      loadCandidates();
    }
  });

  el.nextPageBtn.addEventListener('click', () => {
    if (state.pagination.page < state.pagination.totalPages) {
      state.pagination.page++;
      loadCandidates();
    }
  });

  // Batch Workstation Navigation
  el.wsPrevBtn.addEventListener('click', () => {
    if (state.batch.currentIndex > 0) {
      state.batch.currentIndex--;
      renderCurrentBatchCandidate();
    }
  });

  el.wsNextBtn.addEventListener('click', () => {
    if (state.batch.currentIndex < state.batch.queue.length - 1) {
      state.batch.currentIndex++;
      renderCurrentBatchCandidate();
    }
  });

  // Action Triggers
  el.wsPromoteBtn.addEventListener('click', promptPromoteCurrent);
  el.wsRejectBtn.addEventListener('click', promptRejectCurrent);
  el.wsKeepBtn.addEventListener('click', promptKeepCurrent);

  // FAQ Select Change
  el.wsFaqSelect.addEventListener('change', updateFaqPreview);

  // Modal Buttons
  el.modalCloseBtn.addEventListener('click', closeModal);
  el.modalCancelBtn.addEventListener('click', closeModal);
  el.modalConfirmBtn.addEventListener('click', executePendingAction);
  // Batch Size Selector in Top Bar
  if (el.batchSizeControl) {
    el.batchSizeControl.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const size = btn.getAttribute('data-size');
        updateBatchSizeSelection(size);
        if (size === 'custom' && el.customBatchSizeInput) {
          el.customBatchSizeInput.focus();
        } else {
          startBatchReview('eligible');
        }
      });
    });
  }

  if (el.customBatchSizeInput) {
    el.customBatchSizeInput.addEventListener('change', () => {
      const val = parseInt(el.customBatchSizeInput.value, 10);
      if (!isNaN(val) && val > 0) {
        updateBatchSizeSelection('custom', Math.min(val, 100));
        startBatchReview('eligible');
      }
    });
    el.customBatchSizeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.isComposing || e.keyCode === 229) return;
        const val = parseInt(el.customBatchSizeInput.value, 10);
        if (!isNaN(val) && val > 0) {
          updateBatchSizeSelection('custom', Math.min(val, 100));
          startBatchReview('eligible');
        }
      }
    });
  }

  if (el.batchRestartBtn) {
    el.batchRestartBtn.addEventListener('click', () => {
      startBatchReview('eligible');
    });
  }

  // Batch Size Selector in Complete Screen
  if (el.completeBatchSizeControl) {
    el.completeBatchSizeControl.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const size = btn.getAttribute('data-size');
        updateBatchSizeSelection(size);
        if (size === 'custom' && el.completeCustomBatchSizeInput) {
          el.completeCustomBatchSizeInput.focus();
        }
      });
    });
  }

  if (el.completeCustomBatchSizeInput) {
    el.completeCustomBatchSizeInput.addEventListener('change', () => {
      const val = parseInt(el.completeCustomBatchSizeInput.value, 10);
      if (!isNaN(val) && val > 0) {
        updateBatchSizeSelection('custom', Math.min(val, 100));
      }
    });
    el.completeCustomBatchSizeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.isComposing || e.keyCode === 229) return;
        const val = parseInt(el.completeCustomBatchSizeInput.value, 10);
        if (!isNaN(val) && val > 0) {
          updateBatchSizeSelection('custom', Math.min(val, 100));
          startBatchReview('eligible');
        }
      }
    });
  }

  // Batch Complete Buttons
  el.batchReviewRemainingBtn.addEventListener('click', () => startBatchReview('eligible'));
  el.batchReturnQueueBtn.addEventListener('click', () => switchTab('queue'));

  // Log Filters
  el.logFilterControl.querySelectorAll('.seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      el.logFilterControl.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.logFilter = btn.getAttribute('data-val');
      loadLogs();
    });
  });

  let logSearchTimeout = null;
  const triggerLogSearch = () => {
    clearTimeout(logSearchTimeout);
    const s = el.logSearchInput.value.trim().toLowerCase();
    if (!s) {
      renderLogs(state.logs);
      return;
    }
    const filtered = state.logs.filter(l =>
      (l.candidateId && l.candidateId.toLowerCase().includes(s)) ||
      (l.originalQuery && l.originalQuery.toLowerCase().includes(s)) ||
      (l.destinationFaqId && l.destinationFaqId.toLowerCase().includes(s))
    );
    renderLogs(filtered);
  };

  el.logSearchInput.addEventListener('input', () => {
    clearTimeout(logSearchTimeout);
    logSearchTimeout = setTimeout(triggerLogSearch, 300);
  });

  el.logSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.isComposing || e.keyCode === 229) return;
      triggerLogSearch();
    }
  });

  // Candidate Queue Row Click Delegation
  if (el.candidateTableBody) {
    el.candidateTableBody.addEventListener('click', (e) => {
      const inspectBtn = e.target.closest('[data-action="inspect-candidate"]');
      if (inspectBtn) {
        e.stopPropagation();
        const candId = inspectBtn.getAttribute('data-candidate-id');
        if (candId) openWorkstationForCandidate(candId);
        return;
      }

      const row = e.target.closest('tr[data-candidate-id]');
      if (row) {
        const candId = row.getAttribute('data-candidate-id');
        if (candId) openWorkstationForCandidate(candId);
      }
    });
  }

  // FAQ Card Action Click Delegation (Edit, Delete, Remove Variant)
  if (el.faqsContainer) {
    el.faqsContainer.addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-action="edit-faq"]');
      if (editBtn) {
        const faqId = editBtn.getAttribute('data-faq-id');
        if (faqId) openEditFaqModal(faqId);
        return;
      }

      const deleteBtn = e.target.closest('[data-action="delete-faq"]');
      if (deleteBtn) {
        const faqId = deleteBtn.getAttribute('data-faq-id');
        if (faqId) openDeleteFaqModal(faqId);
        return;
      }

      const removeVariantBtn = e.target.closest('[data-action="delete-variant"]');
      if (removeVariantBtn) {
        const faqId = removeVariantBtn.getAttribute('data-faq-id');
        const variant = removeVariantBtn.getAttribute('data-variant');
        if (faqId && variant) deleteFaqVariant(faqId, variant);
        return;
      }
    });

    // FAQ Drag and Drop Variant Reassignment Delegation
    let draggedVariantData = null; // { sourceFaqId, variantText, el }

    el.faqsContainer.addEventListener('dragstart', (e) => {
      const tag = e.target.closest('.variant-tag[draggable="true"]');
      if (!tag) return;

      const sourceFaqId = tag.getAttribute('data-faq-id');
      const variantText = tag.getAttribute('data-variant');
      if (!sourceFaqId || !variantText) return;

      draggedVariantData = { sourceFaqId, variantText, el: tag };
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', JSON.stringify({ sourceFaqId, variantText }));

      setTimeout(() => {
        tag.classList.add('dragging');
      }, 0);
      el.faqsContainer.classList.add('is-dragging-active');
    });

    el.faqsContainer.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';

      const card = e.target.closest('.faq-card');
      if (!card || !draggedVariantData) return;

      const targetFaqId = card.getAttribute('data-drop-faq-id');
      if (targetFaqId && targetFaqId !== draggedVariantData.sourceFaqId) {
        el.faqsContainer.querySelectorAll('.faq-card.drag-over-active').forEach(c => {
          if (c !== card) c.classList.remove('drag-over-active');
        });
        card.classList.add('drag-over-active');
      }
    });

    el.faqsContainer.addEventListener('dragleave', (e) => {
      const card = e.target.closest('.faq-card');
      if (card && !card.contains(e.relatedTarget)) {
        card.classList.remove('drag-over-active');
      }
    });

    el.faqsContainer.addEventListener('drop', async (e) => {
      e.preventDefault();
      el.faqsContainer.classList.remove('is-dragging-active');
      el.faqsContainer.querySelectorAll('.faq-card.drag-over-active').forEach(c => c.classList.remove('drag-over-active'));

      const card = e.target.closest('.faq-card');
      if (!card || !draggedVariantData) return;

      const targetFaqId = card.getAttribute('data-drop-faq-id');
      const { sourceFaqId, variantText } = draggedVariantData;

      if (!targetFaqId || !sourceFaqId || !variantText) return;
      if (targetFaqId === sourceFaqId) {
        showToast(`Variant is already in ${targetFaqId}.`, 'info');
        return;
      }

      try {
        card.classList.add('is-drop-processing');
        showToast(`Moving "${variantText}" → ${targetFaqId}...`, 'info');
        await api.moveFaqVariant(sourceFaqId, targetFaqId, variantText);
        showToast(`✓ Successfully moved "${variantText}" to ${targetFaqId}!`, 'success');
        await Promise.all([loadStats(), loadFaqs()]);
      } catch (err) {
        showToast(`Failed to move variant: ${err.message}`, 'error');
      } finally {
        card.classList.remove('is-drop-processing');
      }
    });

    el.faqsContainer.addEventListener('dragend', () => {
      el.faqsContainer.classList.remove('is-dragging-active');
      el.faqsContainer.querySelectorAll('.dragging').forEach(t => t.classList.remove('dragging'));
      el.faqsContainer.querySelectorAll('.drag-over-active').forEach(c => c.classList.remove('drag-over-active'));
      draggedVariantData = null;
    });
  }

  // FAQ Management & Modals
  if (el.openAddFaqModalBtn) {
    el.openAddFaqModalBtn.addEventListener('click', openCreateFaqModal);
  }
  if (el.faqModalCloseBtn) {
    el.faqModalCloseBtn.addEventListener('click', closeFaqModal);
  }
  if (el.faqModalCancelBtn) {
    el.faqModalCancelBtn.addEventListener('click', closeFaqModal);
  }
  if (el.faqModalSaveBtn) {
    el.faqModalSaveBtn.addEventListener('click', saveFaqModal);
  }
  if (el.faqDeleteModalCloseBtn) {
    el.faqDeleteModalCloseBtn.addEventListener('click', closeFaqDeleteModal);
  }
  if (el.faqDeleteModalCancelBtn) {
    el.faqDeleteModalCancelBtn.addEventListener('click', closeFaqDeleteModal);
  }
  if (el.faqDeleteModalConfirmBtn) {
    el.faqDeleteModalConfirmBtn.addEventListener('click', confirmDeleteFaq);
  }

  // FAQ Live Search
  let faqSearchTimeout = null;
  if (el.faqSearchInput) {
    el.faqSearchInput.addEventListener('input', () => {
      clearTimeout(faqSearchTimeout);
      faqSearchTimeout = setTimeout(() => {
        const query = el.faqSearchInput.value.trim().toLowerCase();
        if (!query) {
          renderFaqs(state.faqs);
          return;
        }
        const filtered = state.faqs.filter(f =>
          (f.id && f.id.toLowerCase().includes(query)) ||
          (f.category && f.category.toLowerCase().includes(query)) ||
          (f.answer && f.answer.toLowerCase().includes(query)) ||
          (f.questions && f.questions.some(q => q.toLowerCase().includes(query)))
        );
        renderFaqs(filtered);
      }, 200);
    });
  }

  // Login & Session Handlers (Phase 3B)
  if (el.loginForm) {
    el.loginForm.addEventListener('submit', handleLoginSubmit);
  }
  if (el.togglePasswordBtn) {
    el.togglePasswordBtn.addEventListener('click', togglePasswordVisibility);
  }
  if (el.logoutBtn) {
    el.logoutBtn.addEventListener('click', handleLogout);
  }

  // Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    // Modal Shortcuts
    if (el.actionModal && el.actionModal.style.display === 'flex') {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        executePendingAction();
      }
      return;
    }

    if (el.faqEditModal && el.faqEditModal.style.display === 'flex') {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeFaqModal();
      }
      return;
    }

    if (el.faqDeleteModal && el.faqDeleteModal.style.display === 'flex') {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeFaqDeleteModal();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        confirmDeleteFaq();
      }
      return;
    }

    // Only in batch tab and not typing in text input
    if (state.activeTab !== 'batch') return;
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName) || document.activeElement.isContentEditable) return;

    const isCtrlOrMeta = e.ctrlKey || e.metaKey;
    const keyLower = e.key.toLowerCase();

    if (keyLower === 'p') {
      e.preventDefault();
      if (isCtrlOrMeta) {
        quickExecuteAction('PROMOTE');
      } else {
        promptPromoteCurrent();
      }
    } else if (keyLower === 'r') {
      e.preventDefault();
      if (isCtrlOrMeta) {
        quickExecuteAction('REJECT');
      } else {
        promptRejectCurrent();
      }
    } else if (keyLower === 'k') {
      e.preventDefault();
      if (isCtrlOrMeta) {
        quickExecuteAction('KEEP');
      } else {
        promptKeepCurrent();
      }
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (state.batch.currentIndex < state.batch.queue.length - 1) {
        state.batch.currentIndex++;
        renderCurrentBatchCandidate();
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (state.batch.currentIndex > 0) {
        state.batch.currentIndex--;
        renderCurrentBatchCandidate();
      }
    }
  });
}

// ══════════════════════════════════════════════════════════
// LOGIN & SESSION MANAGEMENT (PHASE 3B)
// ══════════════════════════════════════════════════════════

function showLogin(errorMessage = null) {
  if (el.loginOverlay) el.loginOverlay.style.display = 'flex';
  if (el.appContainer) el.appContainer.style.display = 'none';
  if (el.loginErrorMessage) {
    if (errorMessage) {
      el.loginErrorMessage.textContent = errorMessage;
      el.loginErrorMessage.style.display = 'block';
    } else {
      el.loginErrorMessage.style.display = 'none';
    }
  }
  if (el.loginUsername) el.loginUsername.focus();
}

function showConsole() {
  if (el.loginOverlay) el.loginOverlay.style.display = 'none';
  if (el.appContainer) el.appContainer.style.display = 'block';
  if (el.loginErrorMessage) el.loginErrorMessage.style.display = 'none';
}

function togglePasswordVisibility() {
  if (!el.loginPassword) return;
  const isPassword = el.loginPassword.type === 'password';
  el.loginPassword.type = isPassword ? 'text' : 'password';
  if (el.eyeIcon) {
    el.eyeIcon.innerHTML = isPassword
      ? '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>'
      : '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>';
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const username = el.loginUsername ? el.loginUsername.value.trim() : '';
  const password = el.loginPassword ? el.loginPassword.value : '';

  if (!username || !password) {
    showLogin('Username and password are required.');
    return;
  }

  const btnText = el.loginSubmitBtn ? el.loginSubmitBtn.querySelector('.btn-text') : null;
  const btnSpinner = el.loginSubmitBtn ? el.loginSubmitBtn.querySelector('.btn-spinner') : null;
  if (btnText) btnText.style.display = 'none';
  if (btnSpinner) btnSpinner.style.display = 'inline-block';
  if (el.loginSubmitBtn) el.loginSubmitBtn.disabled = true;

  let res, data;
  try {
    res = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    data = await res.json().catch(() => ({}));
  } catch (netErr) {
    showLogin('Connection error. Please check backend server status.');
    if (btnText) btnText.style.display = 'inline-block';
    if (btnSpinner) btnSpinner.style.display = 'none';
    if (el.loginSubmitBtn) el.loginSubmitBtn.disabled = false;
    return;
  }

  if (res.ok && data && data.success) {
    state.isAuthenticated = true;
    if (el.loginPassword) el.loginPassword.value = '';
    showConsole();
    try {
      await initApp();
      showToast('Authenticated as ' + username, 'success');
    } catch (uiErr) {
      console.warn('[Post-Login UI Warning]:', uiErr);
      await Promise.allSettled([loadStats(), loadFaqs(), loadCandidates(), loadLogs()]);
    }
  } else if (res.status === 401) {
    showLogin('Invalid username or password.');
  } else if (res.status === 429) {
    showLogin('Too many failed attempts. Please wait before trying again.');
  } else if (res.status === 503) {
    showLogin('Admin authentication is not configured on the server.');
  } else {
    showLogin('A server error occurred. Please try again.');
  }

  if (btnText) btnText.style.display = 'inline-block';
  if (btnSpinner) btnSpinner.style.display = 'none';
  if (el.loginSubmitBtn) el.loginSubmitBtn.disabled = false;
}

async function handleLogout() {
  state.isAuthenticated = false;
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      credentials: 'same-origin'
    });
  } catch (e) {
    // Ignore network error on logout
  }
  showLogin();
  showToast('Logged out successfully.', 'info');
}

// Window load bootstrap
window.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  initApp();
});
