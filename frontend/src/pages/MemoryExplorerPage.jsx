import React, { useEffect, useState } from 'react';
import {
  Brain,
  ChevronLeft,
  ChevronRight,
  Database,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import AIProgressPanel from '../components/AIProgressPanel';
import AnimatedNumber from '../components/AnimatedNumber';
import MarkdownProse from '../components/MarkdownProse';

const MEM_PAGE_SIZE = 20;

const SANDBOX_PRESETS = [
  { mode: 'recall', label: 'Q1 Dashboard Slowdowns', query: 'What recurring dashboard performance complaints happened before April?' },
  { mode: 'reflect', label: 'Reflect on Export & SLA Bugs', query: 'Summarize recurring export/timeout complaints and unresolved customer needs with cited feedback IDs.' },
  { mode: 'recall', label: 'Most Requested Capabilities', query: 'What new features or integrations are customers asking for most often?' },
];

const OP_BADGE_STYLE = {
  retain: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  recall: 'bg-sky-50 text-sky-700 ring-sky-200',
  reflect: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  bank_init: 'bg-slate-100 text-slate-700 ring-slate-200',
};

function parseMemoryItem(item) {
  const raw = String(item?.text || '');
  const meta = item?.metadata || {};
  const isDecision =
    meta.record_type === 'product_decision' || raw.startsWith('Product Decision');

  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const fields = {};
  for (const line of lines) {
    const idx = line.indexOf(':');
    if (idx > 0 && idx < 38) {
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim();
      if (v) fields[k] = v;
    }
  }

  let topic = meta.topic || '';
  if (!topic && fields.Classification) {
    const tMatch = fields.Classification.match(/topic=([^.]+)\.?/);
    if (tMatch) topic = tMatch[1].trim();
  }

  const primary = isDecision
    ? fields.Title || fields['Problem Addressed'] || raw
    : fields.Quote || fields['Customer Problem / Main Point'] || raw;

  const secondary = isDecision
    ? [
        fields['Problem Addressed'] && `Problem: ${fields['Problem Addressed']}`,
        fields['Action Taken'] && `Action: ${fields['Action Taken']}`,
      ]
        .filter(Boolean)
        .join(' • ')
    : [
        fields['Customer Problem / Main Point'] &&
          fields['Customer Problem / Main Point'] !== primary &&
          `Main point: ${fields['Customer Problem / Main Point']}`,
        fields['Requested Improvement'] &&
          fields['Requested Improvement'] !== 'None explicitly stated' &&
          `Requested: ${fields['Requested Improvement']}`,
        fields['Hypothesized Root Cause'] &&
          !fields['Hypothesized Root Cause'].startsWith('N/A') &&
          `Root cause: ${fields['Hypothesized Root Cause']}`,
      ]
        .filter(Boolean)
        .join(' • ');

  return {
    isDecision,
    product: meta.product_name || 'Unassigned',
    sentiment: meta.sentiment || '',
    severity: meta.severity || '',
    area: meta.product_area || '',
    topic,
    date: (meta.created_at || meta.decision_date || item.occurred_start || '').slice(0, 10),
    primary,
    secondary,
  };
}

export default function MemoryExplorerPage({ products, onInspectFeedback }) {
  const [ops, setOps] = useState([]);
  const [opSummary, setOpSummary] = useState([]);
  const [opFilter, setOpFilter] = useState('all');
  const [productScope, setProductScope] = useState('all');

  const [bankMemories, setBankMemories] = useState([]);
  const [bankTotal, setBankTotal] = useState(0);
  const [bankPage, setBankPage] = useState(0);
  const [bankSearch, setBankSearch] = useState('');
  const [onlyInSqlite, setOnlyInSqlite] = useState(false);
  const [bankError, setBankError] = useState(null);

  const [sandboxQuery, setSandboxQuery] = useState(
    'What recurring dashboard performance complaints happened before April?'
  );
  const [sandboxMode, setSandboxMode] = useState('recall');
  const [sandboxResult, setSandboxResult] = useState(null);
  const [sandboxLoading, setSandboxLoading] = useState(false);
  const [sandboxError, setSandboxError] = useState(null);

  const loadOperations = async () => {
    try {
      const res = await api.listMemoryOperations(opFilter, productScope);
      setOps(res.items || []);
      setOpSummary(res.summary || []);
    } catch {
      // ignore initial load hiccup
    }
  };

  const loadBankMemories = async (targetPage = bankPage) => {
    setBankError(null);
    try {
      const res = await api.listBankMemories({
        limit: MEM_PAGE_SIZE,
        offset: targetPage * MEM_PAGE_SIZE,
        searchQuery: bankSearch,
        productName: productScope,
      });
      setBankMemories(res.items || []);
      setBankTotal(res.total || 0);
    } catch (err) {
      setBankError(err.message);
      setBankMemories([]);
    }
  };

  useEffect(() => {
    loadOperations();
  }, [opFilter, productScope]);

  useEffect(() => {
    setBankPage(0);
    loadBankMemories(0);
  }, [productScope]);

  const runSandbox = async (e) => {
    e.preventDefault();
    if (!sandboxQuery.trim()) return;
    setSandboxLoading(true);
    setSandboxError(null);
    try {
      const res =
        sandboxMode === 'recall'
          ? await api.recallMemory(sandboxQuery, 'mid', productScope)
          : await api.reflectMemory(sandboxQuery, 'low', productScope);
      setSandboxResult({ mode: sandboxMode, data: res });
      await loadOperations();
    } catch (err) {
      setSandboxError(err.message);
    } finally {
      setSandboxLoading(false);
    }
  };

  const totalOpsCount = opSummary
    .filter((s) => ['retain', 'recall', 'reflect'].includes(s.operation_type))
    .reduce((acc, s) => acc + (s.total || 0), 0);
  const totalSucceeded = opSummary
    .filter((s) => ['retain', 'recall', 'reflect'].includes(s.operation_type))
    .reduce((acc, s) => acc + (s.succeeded || 0), 0);
  const totalBankPages = Math.max(1, Math.ceil(bankTotal / MEM_PAGE_SIZE));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 to-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Brain className="h-5 w-5 text-indigo-600" />
              Hindsight Memory Explorer (Product-Isolated Retain &bull; Recall &bull; Reflect)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Inspect genuine Hindsight bank memories, filter by product scope, test Recall &amp;
              Reflect live, and audit every operation.
            </p>
          </div>
          <select
            value={productScope}
            onChange={(e) => setProductScope(e.target.value)}
            className="saas-select border-indigo-200 font-semibold text-indigo-900"
          >
            <option value="all">Company-Wide (All Products)</option>
            {(products || []).map((p) => (
              <option key={p.name} value={p.name}>
                Product Scope: {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {['retain', 'recall', 'reflect'].map((kind, i) => {
            const match = opSummary.find((s) => s.operation_type === kind);
            return (
              <div
                key={kind}
                className={`saas-card-hover stagger-${i + 1} border-indigo-100 p-3.5`}
              >
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {kind}
                </div>
                <div className="tabular-nums mt-1 text-xl font-bold text-slate-900">
                  <AnimatedNumber value={match?.total ?? 0} />
                </div>
                <div className="tabular-nums text-[11px] font-medium text-emerald-600">
                  {match?.succeeded ?? 0} succeeded
                </div>
              </div>
            );
          })}
          <div className="saas-card-hover stagger-4 border-indigo-100 p-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Core Reliability
            </div>
            <div className="tabular-nums mt-1 text-xl font-bold text-indigo-700">
              {totalOpsCount ? (
                <AnimatedNumber value={Math.round((totalSucceeded / totalOpsCount) * 100)} suffix="%" />
              ) : (
                'N/A'
              )}
            </div>
            <div className="tabular-nums text-[11px] text-slate-500">
              {totalSucceeded}/{totalOpsCount} Retain/Recall/Reflect
            </div>
          </div>
        </div>
      </div>

      <form
        onSubmit={runSandbox}
        className="saas-card p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            Interactive Hindsight Recall &amp; Reflect Console (
            {productScope === 'all' ? 'Company-Wide' : productScope})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {SANDBOX_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setSandboxMode(preset.mode);
                  setSandboxQuery(preset.query);
                }}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={sandboxMode}
            onChange={(e) => setSandboxMode(e.target.value)}
            className="saas-select font-semibold"
          >
            <option value="recall">Hindsight Recall (Fast TEMPR Search)</option>
            <option value="reflect">Hindsight Reflect (Agentic Reasoning)</option>
          </select>
          <input
            type="text"
            value={sandboxQuery}
            onChange={(e) => setSandboxQuery(e.target.value)}
            className="saas-input flex-1"
            placeholder="Query Hindsight memory bank..."
          />
          <button
            type="submit"
            disabled={sandboxLoading}
            className="saas-btn-primary"
          >
            {sandboxLoading ? 'Querying Hindsight...' : 'Execute'}
          </button>
        </div>

        {sandboxLoading && (
          <div className="mt-4">
            <AIProgressPanel
              compact
              showSkeleton={false}
              title={`Executing Hindsight ${sandboxMode === 'recall' ? 'Recall' : 'Reflect'}...`}
              subtitle={`Scope: ${productScope === 'all' ? 'Company-Wide' : productScope}`}
              stages={[
                { label: 'Tag scoping', detail: productScope === 'all' ? 'Company-wide bank' : productScope },
                { label: 'Vector & graph search', detail: 'TEMPR semantic + temporal lookup' },
                { label: sandboxMode === 'recall' ? 'Ranking facts' : 'Reflect synthesis', detail: 'Applying context limits' },
                { label: 'Returning citations', detail: 'Mapping exact feedback IDs' },
              ]}
            />
          </div>
        )}

        {sandboxError && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {sandboxError}
          </div>
        )}

        {sandboxResult && (
          <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-xs">
            {sandboxResult.mode === 'reflect' ? (
              <>
                <div className="mb-2 flex items-center justify-between font-bold text-indigo-950">
                  <span>Reflect Synthesis ({sandboxResult.data.product_scope})</span>
                  <span className="tabular-nums font-mono text-[11px] font-medium text-indigo-600">
                    {sandboxResult.data.latency_ms} ms
                  </span>
                </div>
                <MarkdownProse
                  text={sandboxResult.data.text}
                  onInspectFeedback={onInspectFeedback}
                />
                {sandboxResult.data.source_feedback_ids?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-indigo-100 pt-2">
                    {sandboxResult.data.source_feedback_ids.map((fid) => (
                      <button
                        key={fid}
                        type="button"
                        onClick={() => onInspectFeedback(fid)}
                        className="id-chip"
                      >
                        {fid}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="font-bold text-indigo-950">
                  Recalled {sandboxResult.data.memories?.length || 0} Facts (
                  {sandboxResult.data.latency_ms} ms &bull; Scope: {sandboxResult.data.product_scope})
                </div>
                <div className="mt-2 space-y-2">
                  {(sandboxResult.data.memories || []).map((m, idx) => (
                    <div key={idx} className="rounded-xl bg-white p-3 shadow-xs ring-1 ring-slate-200/70">
                      <div className="flex items-center justify-between font-semibold text-indigo-700">
                        <button
                          type="button"
                          onClick={() =>
                            m.source_feedback_id && onInspectFeedback(m.source_feedback_id)
                          }
                          className="id-chip"
                        >
                          {m.source_feedback_id || m.document_id || 'Fact'} &bull;{' '}
                          {(m.metadata && m.metadata.product_name) || m.type}
                        </button>
                        <span className="font-mono text-slate-400">
                          {(m.occurred_start || '').slice(0, 10)}
                        </span>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-slate-700">{m.text}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </form>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="saas-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Database className="h-4 w-4 text-indigo-600" />
              Live Hindsight Bank Memories (<span className="tabular-nums">{bankMemories.length}</span> of{' '}
              <span className="tabular-nums">{bankTotal}</span>)
            </h3>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={onlyInSqlite}
                  onChange={(e) => setOnlyInSqlite(e.target.checked)}
                />
                SQLite-linked only
              </label>
              <button
                type="button"
                onClick={() => loadBankMemories(bankPage)}
                className="saas-btn-secondary px-2.5 py-1 text-xs"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh
              </button>
            </div>
          </div>

          <div className="mb-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setBankPage(0);
                    loadBankMemories(0);
                  }
                }}
                placeholder="Search extracted Hindsight facts..."
                className="saas-input w-full pl-8 pr-3"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setBankPage(0);
                loadBankMemories(0);
              }}
              className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Search
            </button>
          </div>

          {bankError ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Hindsight bank unreachable: {bankError}
            </div>
          ) : bankMemories.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              No memory units found for this scope yet.
            </div>
          ) : (
            <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1 text-xs">
              {bankMemories
                .filter((item) => !onlyInSqlite || item.in_sqlite)
                .map((item, idx) => {
                  const parsed = parseMemoryItem(item);
                  const sentCls =
                    parsed.sentiment === 'positive'
                      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                      : parsed.sentiment === 'negative'
                      ? 'bg-rose-50 text-rose-700 ring-rose-200'
                      : 'bg-slate-100 text-slate-600 ring-slate-200';
                  return (
                    <div
                      key={item.id || idx}
                      className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 transition-colors hover:border-slate-200 hover:bg-white"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              item.source_feedback_id && onInspectFeedback(item.source_feedback_id)
                            }
                            className="id-chip"
                          >
                            {item.source_feedback_id || item.document_id || 'Memory Unit'}
                          </button>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200">
                            {parsed.product}
                          </span>
                          {parsed.sentiment && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ring-1 ${sentCls}`}
                            >
                              {parsed.sentiment}
                            </span>
                          )}
                          {parsed.isDecision && (
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                              Decision
                            </span>
                          )}
                          {item.in_sqlite === false && (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 ring-1 ring-amber-200">
                              Archive
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[11px] text-slate-400">
                          {parsed.date || 'No date'}
                        </span>
                      </div>
                      {(parsed.area || parsed.topic) && (
                        <div className="mt-1.5 text-[11px] font-medium text-slate-500">
                          {[parsed.area, parsed.topic].filter(Boolean).join(' • ')}
                        </div>
                      )}
                      <p className="mt-1 font-medium leading-relaxed text-slate-900">
                        {parsed.primary}
                      </p>
                      {parsed.secondary && (
                        <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                          {parsed.secondary}
                        </p>
                      )}
                    </div>
                  );
                })}
            </div>
          )}

          {bankTotal > MEM_PAGE_SIZE && (
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-600">
              <span className="tabular-nums">
                Page {bankPage + 1} / {totalBankPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={bankPage === 0}
                  onClick={() => {
                    const prev = Math.max(0, bankPage - 1);
                    setBankPage(prev);
                    loadBankMemories(prev);
                  }}
                  className="saas-btn-secondary px-2 py-1"
                >
                  <ChevronLeft className="h-3 w-3" /> Prev
                </button>
                <button
                  type="button"
                  disabled={bankPage + 1 >= totalBankPages}
                  onClick={() => {
                    const next = bankPage + 1;
                    setBankPage(next);
                    loadBankMemories(next);
                  }}
                  className="saas-btn-secondary px-2 py-1"
                >
                  Next <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="saas-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Memory Operations Audit Trail</h3>
            <select
              value={opFilter}
              onChange={(e) => setOpFilter(e.target.value)}
              className="saas-select py-1.5"
            >
              <option value="all">All Operations</option>
              <option value="retain">Retain</option>
              <option value="recall">Recall</option>
              <option value="reflect">Reflect</option>
              <option value="bank_init">Bank Init</option>
            </select>
          </div>

          <div className="max-h-[26rem] space-y-2 overflow-y-auto pr-1 text-xs">
            {ops.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-slate-500">
                No Hindsight operations logged yet.
              </div>
            ) : (
              ops.map((op) => (
                <div key={op.id} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase ring-1 ring-inset ${
                          OP_BADGE_STYLE[op.operation_type] || OP_BADGE_STYLE.bank_init
                        }`}
                      >
                        {op.operation_type}
                      </span>
                      <span className="text-slate-500">({op.product_scope || 'company_wide'})</span>
                    </div>
                    <span
                      className={`tabular-nums rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        op.success ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {op.success ? `OK • ${op.latency_ms}ms` : 'FAILED'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-slate-800">{op.query_or_summary}</p>
                  {op.related_feedback_ids?.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {op.related_feedback_ids.slice(0, 8).map((fid) => (
                        <button
                          key={fid}
                          type="button"
                          onClick={() => onInspectFeedback(fid)}
                          className="id-chip py-0 text-[10px]"
                        >
                          {fid}
                        </button>
                      ))}
                    </div>
                  )}
                  {op.error_message && (
                    <p className="mt-1 text-rose-600">{op.error_message}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
