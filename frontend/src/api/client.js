const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const isFormData = options.body instanceof FormData;
  const headers = isFormData
    ? { ...(options.headers || {}) }
    : { 'Content-Type': 'application/json', ...(options.headers || {}) };

  const res = await fetch(url, { ...options, headers });
  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }
  if (!res.ok) {
    const err = new Error(data?.detail || `HTTP ${res.status}`);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

function buildQuery(params = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'all') q.set(k, v);
  });
  const str = q.toString();
  return str ? `?${str}` : '';
}

export const api = {
  getStatus: () => request('/api/status'),
  getProducts: () => request('/api/feedback/products'),

  getOverview: (params = {}) => request(`/api/analytics/overview${buildQuery(params)}`),
  getProductDashboard: (productName, companyName) =>
    request(
      `/api/analytics/product/${encodeURIComponent(productName)}${buildQuery({
        company_name: companyName,
      })}`
    ),
  getIssueClusters: (params = {}) => request(`/api/analytics/issues${buildQuery(params)}`),
  reflectIssues: (productArea, productName) =>
    request(
      `/api/analytics/issues/reflect${buildQuery({
        product_area: productArea,
        product_name: productName,
      })}`,
      { method: 'POST' }
    ),

  listFeedback: (params = {}) => request(`/api/feedback${buildQuery(params)}`),
  getFeedback: (id) => request(`/api/feedback/${encodeURIComponent(id)}`),
  createFeedback: (payload) =>
    request('/api/feedback', { method: 'POST', body: JSON.stringify(payload) }),
  uploadCsv: (
    file,
    { companyName = 'CloudDesk Corp', productName = 'Unassigned', runAi = true, retainMemory = true, maxAiRows = 25 } = {}
  ) => {
    const form = new FormData();
    form.append('file', file);
    form.append('company_name', companyName);
    form.append('product_name', productName);
    form.append('run_ai', String(runAi));
    form.append('retain_memory', String(retainMemory));
    form.append('max_ai_rows', String(maxAiRows));
    return request('/api/feedback/upload-csv', { method: 'POST', body: form });
  },
  analyzeFeedback: (id) =>
    request(`/api/feedback/${encodeURIComponent(id)}/analyze`, { method: 'POST' }),
  syncPending: (limit = 30) =>
    request(`/api/feedback/sync-pending?limit=${limit}`, { method: 'POST' }),
  deleteFeedback: (id) =>
    request(`/api/feedback/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  listRecommendations: (params = {}) => request(`/api/recommendations${buildQuery(params)}`),
  generateRecommendations: ({ companyName = 'CloudDesk Corp', productName = null, useHindsight = true } = {}) =>
    request('/api/recommendations/generate', {
      method: 'POST',
      body: JSON.stringify({
        company_name: companyName,
        product_name: productName && productName !== 'all' ? productName : null,
        use_hindsight: useHindsight,
      }),
    }),
  updateRecommendationStatus: (recId, status) =>
    request(`/api/recommendations/${encodeURIComponent(recId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  promoteRecommendation: (recId, payload = {}) =>
    request(`/api/recommendations/${encodeURIComponent(recId)}/promote`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  askEchoMind: (question, { sessionId = 'default', companyName = 'CloudDesk Corp', productName = 'all', budget = 'low' } = {}) =>
    request('/api/chat/ask', {
      method: 'POST',
      body: JSON.stringify({
        question,
        session_id: sessionId,
        company_name: companyName,
        product_name: productName && productName !== 'all' ? productName : null,
        budget,
      }),
    }),
  getChatHistory: (sessionId = 'default', productScope = 'all') =>
    request(`/api/chat/history${buildQuery({ session_id: sessionId, product_scope: productScope })}`),
  clearChatHistory: (sessionId = 'default') =>
    request(`/api/chat/history?session_id=${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    }),

  listDecisions: (params = {}) => request(`/api/decisions${buildQuery(params)}`),
  createDecision: (payload) =>
    request('/api/decisions', { method: 'POST', body: JSON.stringify(payload) }),
  updateDecision: (id, payload) =>
    request(`/api/decisions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  listImpactReports: (decisionId) =>
    request(
      decisionId
        ? `/api/decisions/impact-reports?decision_id=${encodeURIComponent(decisionId)}`
        : '/api/decisions/impact-reports'
    ),
  runImpactAnalysis: (decisionId) =>
    request(`/api/decisions/${encodeURIComponent(decisionId)}/impact`, { method: 'POST' }),

  listMemoryOperations: (operationType = 'all', productScope = 'all') =>
    request(`/api/memory/operations${buildQuery({ operation_type: operationType, product_scope: productScope, limit: 100 })}`),
  listBankMemories: ({ limit = 50, offset = 0, searchQuery = '', memoryType = '', productName = 'all' } = {}) =>
    request(
      `/api/memory/bank${buildQuery({
        limit,
        offset,
        search_query: searchQuery,
        memory_type: memoryType,
        product_name: productName,
      })}`
    ),
  recallMemory: (query, budget = 'mid', productName = 'all') =>
    request('/api/memory/recall', {
      method: 'POST',
      body: JSON.stringify({
        query,
        budget,
        product_name: productName && productName !== 'all' ? productName : null,
      }),
    }),
  reflectMemory: (query, budget = 'low', productName = 'all') =>
    request('/api/memory/reflect', {
      method: 'POST',
      body: JSON.stringify({
        query,
        budget,
        product_name: productName && productName !== 'all' ? productName : null,
      }),
    }),

  getDemoStatus: () => request('/api/demo/status'),
  runDemoPhase1: (retainToHindsight = true) =>
    request(`/api/demo/phase1?retain_to_hindsight=${retainToHindsight}`, { method: 'POST' }),
  runDemoPhase2: (retainToHindsight = true) =>
    request(`/api/demo/phase2?retain_to_hindsight=${retainToHindsight}`, { method: 'POST' }),
  resetDemo: () => request('/api/demo/reset', { method: 'POST' }),
};
