import React, { useState } from 'react';
import {
  Activity,
  Brain,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Database,
  ExternalLink,
  Layers,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

const DOCKER_COMMAND = `docker run -d --name echomind-hindsight ^
  --add-host=host.docker.internal:host-gateway ^
  -p 8888:8888 -p 9999:9999 ^
  -e HINDSIGHT_API_LLM_PROVIDER=ollama ^
  -e HINDSIGHT_API_LLM_BASE_URL=http://host.docker.internal:11434/v1 ^
  -e HINDSIGHT_API_LLM_MODEL=qwen2.5:1.5b ^
  -e HINDSIGHT_API_LLM_OLLAMA_NUM_CTX=16384 ^
  -e HINDSIGHT_API_REFLECT_MAX_ITERATIONS=2 ^
  -e HINDSIGHT_API_REFLECT_MAX_CONTEXT_TOKENS=12000 ^
  -v hindsight_pg0:/home/hindsight/.pg0 ^
  ghcr.io/vectorize-io/hindsight:latest`;

export default function SettingsPage({ status, onRefreshStatus }) {
  const hindsight = status?.hindsight || {};
  const llm = status?.llm || {};
  const db = status?.database || {};

  const [checking, setChecking] = useState(false);
  const [lastChecked, setLastChecked] = useState(() => new Date().toLocaleTimeString());
  const [setupTab, setSetupTab] = useState('local');
  const [copied, setCopied] = useState(false);

  const llmHealthy = Boolean(llm.connected || llm.ollama_fallback_ready);
  const allHealthy = Boolean(hindsight.connected && llmHealthy);

  const feedbackTotal = db.feedback_total ?? 0;
  const feedbackRetained = db.feedback_retained_in_hindsight ?? 0;
  const syncPct = feedbackTotal > 0 ? Math.round((feedbackRetained / feedbackTotal) * 100) : 0;

  const enabledFeatures = Object.entries(hindsight.features || {})
    .filter(([, enabled]) => Boolean(enabled))
    .map(([name]) => name);

  const apiDocsUrl = `${
    (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')
  }/docs`;

  const handleRecheck = async () => {
    setChecking(true);
    try {
      await onRefreshStatus();
      setLastChecked(new Date().toLocaleTimeString());
    } finally {
      setChecking(false);
    }
  };

  const handleCopyDocker = async () => {
    try {
      await navigator.clipboard.writeText(DOCKER_COMMAND);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Health & Quick Controls Header */}
      <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  allHealthy
                    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30'
                    : 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/30'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    allHealthy ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                {allHealthy ? 'All Core Services Operational' : 'Check Service Configuration'}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] uppercase text-slate-200">
                {status?.environment || 'development'}
              </span>
              <span className="text-[11px] text-slate-400">Last verified: {lastChecked}</span>
            </div>
            <h2 className="mt-3 text-lg font-bold tracking-tight">
              Infrastructure Diagnostics &amp; Engine Configuration
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Live telemetry across Hindsight Memory, Groq + Local Ollama Inference, and SQLite
              persistence. Credentials remain strictly on the backend server.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={apiDocsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              Swagger API Docs
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href="http://127.0.0.1:9999"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
            >
              Hindsight UI
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              disabled={checking}
              onClick={handleRecheck}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-400 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Checking...' : 'Re-Check Connections'}
            </button>
          </div>
        </div>
      </div>

      {/* 3 Infrastructure Health Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Card 1: Hindsight */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Brain className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Hindsight Memory Engine</h3>
                  <p className="text-[11px] text-slate-500">Long-term Recall &amp; Reflect</p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  hindsight.connected
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                }`}
              >
                {hindsight.connected ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                {hindsight.connected ? 'Connected' : 'Offline'}
              </span>
            </div>

            <dl className="mt-4 divide-y divide-slate-100 text-xs">
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">Deployment Mode</dt>
                <dd className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-slate-800">
                  {hindsight.mode || 'unknown'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">API Endpoint</dt>
                <dd className="font-mono text-slate-800">{hindsight.base_url}</dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">Memory Bank ID</dt>
                <dd className="max-w-[180px] truncate font-mono text-slate-800" title={hindsight.bank_id}>
                  {hindsight.bank_id}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">Engine Version</dt>
                <dd className="font-mono font-semibold text-emerald-700">
                  {hindsight.api_version ? `v${hindsight.api_version}` : 'Unavailable'}
                </dd>
              </div>
            </dl>
          </div>

          {enabledFeatures.length > 0 && (
            <div className="mt-3 border-t border-slate-100 pt-3">
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Active Capabilities ({enabledFeatures.length})
              </div>
              <div className="flex flex-wrap gap-1">
                {enabledFeatures.slice(0, 7).map((feat) => (
                  <span
                    key={feat}
                    className="rounded-md bg-indigo-50/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-indigo-700"
                  >
                    {feat.replace(/_/g, ' ')}
                  </span>
                ))}
              </div>
            </div>
          )}

          {hindsight.error && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[11px] text-rose-700">
              {hindsight.error}
            </div>
          )}
        </div>

        {/* Card 2: LLM Inference Pipeline */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <Cpu className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">LLM Inference Pipeline</h3>
                  <p className="text-[11px] text-slate-500">Groq Cloud + Ollama Fallback</p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  llmHealthy
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                }`}
              >
                {llmHealthy ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )}
                {llm.connected ? 'Groq Active' : llm.ollama_fallback_ready ? 'Ollama Active' : 'Offline'}
              </span>
            </div>

            <dl className="mt-4 divide-y divide-slate-100 text-xs">
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">Primary Provider</dt>
                <dd className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-slate-800">
                  {llm.provider || 'groq'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">Primary Model</dt>
                <dd className="font-mono font-medium text-slate-800">{llm.model}</dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">Groq Key Status</dt>
                <dd className="font-mono text-slate-800">
                  {llm.groq_api_key_masked || 'Not configured'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">Local Ollama (₹0)</dt>
                <dd
                  className={`font-mono font-semibold ${
                    llm.ollama_fallback_ready ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {llm.ollama_fallback_ready
                    ? `Ready (${llm.ollama_model || 'qwen2.5:1.5b'})`
                    : 'Offline'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-[11px] text-slate-600">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <Activity className="h-3.5 w-3.5 text-sky-600" />
              Automatic Zero-Cost Failover
            </div>
            <p className="mt-1 leading-relaxed">
              If Groq hits free-tier rate limits (`8,000 TPM`), classification and chat fail over to
              local Ollama cleanly.
            </p>
          </div>

          {llm.error && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
              {llm.error}
            </div>
          )}
        </div>

        {/* Card 3: SQLite & Sync */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Database className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">SQLite Persistence</h3>
                  <p className="text-[11px] text-slate-500">Exact Counts &amp; Audit Logs</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200">
                <Server className="h-3 w-3" />
                WAL Mode
              </span>
            </div>

            <dl className="mt-4 divide-y divide-slate-100 text-xs">
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">Stored Feedback Records</dt>
                <dd className="font-mono font-bold text-slate-900">{feedbackTotal}</dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">Retained in Hindsight</dt>
                <dd className="font-mono font-bold text-indigo-700">{feedbackRetained}</dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">Tracked Decisions</dt>
                <dd className="font-mono font-bold text-slate-900">{db.decisions_total ?? 0}</dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-slate-500">Logged Memory Operations</dt>
                <dd className="font-mono font-bold text-slate-900">
                  {db.memory_operations_logged ?? 0}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
            <div className="flex items-center justify-between font-semibold text-slate-700">
              <span>Hindsight Memory Sync Coverage</span>
              <span className="font-mono text-indigo-700">{syncPct}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
                style={{ width: `${syncPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Security & Architecture Guarantees */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 text-xs shadow-xs">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Lock className="h-4 w-4 text-indigo-600" />
            Server-Side Secrets
          </div>
          <p className="mt-1 text-slate-600">
            Groq &amp; Hindsight API keys stay strictly inside backend <code>.env</code>, never
            bundled in React.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 text-xs shadow-xs">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Layers className="h-4 w-4 text-sky-600" />
            Strict Product Isolation
          </div>
          <p className="mt-1 text-slate-600">
            Every Hindsight Retain, Recall, and Reflect enforces product tags (`all_strict`) to
            prevent cross-product leakage.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 text-xs shadow-xs">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Database className="h-4 w-4 text-emerald-600" />
            SQLite Truth for Counts
          </div>
          <p className="mt-1 text-slate-600">
            All KPI counts, percentages, and before/after deltas are computed in SQL—never guessed
            by an LLM.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 text-xs shadow-xs">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-amber-600" />
            Strict ₹0 Budget Stack
          </div>
          <p className="mt-1 text-slate-600">
            Runs 100% free via open-source Hindsight Docker, local Ollama GPU, Groq free tier, and
            SQLite.
          </p>
        </div>
      </div>

      {/* Tabbed Setup & Hackathon Compliance Reference */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Runtime Setup &amp; Hackathon Compliance Guide
            </h3>
            <p className="text-xs text-slate-500">
              Switch between your active ₹0 local Docker setup and Hindsight Cloud options
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSetupTab('local')}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                setupTab === 'local'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Local ₹0 Docker + Ollama
            </button>
            <button
              type="button"
              onClick={() => setSetupTab('cloud')}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                setupTab === 'cloud'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Hindsight Cloud &amp; Band AI
            </button>
          </div>
        </div>

        {setupTab === 'local' ? (
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800">
                Persistent Open-Source Hindsight Container (`qwen2.5:1.5b` fast config)
              </span>
              <button
                type="button"
                onClick={handleCopyDocker}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Command'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-100">
              {DOCKER_COMMAND}
            </pre>
            <p className="text-slate-600">
              Ensure Ollama is bound to <code>0.0.0.0:11434</code> and set{' '}
              <code>HINDSIGHT_BASE_URL=http://localhost:8888</code> inside <code>.env</code>.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 text-xs md:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <div className="font-bold text-slate-900">
                Hindsight Cloud ($50 Hackathon Credits)
              </div>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-slate-600">
                <li>
                  Register at{' '}
                  <a
                    href="https://ui.hindsight.vectorize.io"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 underline"
                  >
                    ui.hindsight.vectorize.io <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
                <li>
                  Apply promo code{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 font-bold ring-1 ring-slate-200">
                    MEMHACK1218
                  </code>{' '}
                  in Billing to claim free credits (no card charges needed if within credits).
                </li>
                <li>
                  Update <code>HINDSIGHT_BASE_URL=https://api.hindsight.vectorize.io</code> and{' '}
                  <code>HINDSIGHT_API_KEY</code> in <code>.env</code>.
                </li>
              </ol>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <div className="font-bold text-slate-900">Mandatory Hackathon Resources</div>
              <ul className="mt-2 space-y-2 text-slate-600">
                <li>
                  <strong>Band AI Desktop:</strong> Download from{' '}
                  <a
                    href="https://www.band.ai"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 underline"
                  >
                    band.ai <ExternalLink className="h-3 w-3" />
                  </a>{' '}
                  for hackathon compliance documentation.
                </li>
                <li>
                  <strong>Hindsight Docs:</strong>{' '}
                  <a
                    href="https://hindsight.vectorize.io/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 underline"
                  >
                    hindsight.vectorize.io <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
