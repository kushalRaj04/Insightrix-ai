import React, { useEffect, useState } from 'react';
import { AlertCircle, Brain, GitCompareArrows, Play, ShieldAlert } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import AIProgressPanel from '../components/AIProgressPanel';
import ChartTooltip from '../components/ChartTooltip';
import MarkdownProse from '../components/MarkdownProse';

const VERDICT_STYLES = {
  improved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  mixed: 'bg-sky-100 text-sky-800 border-sky-200',
  no_change: 'bg-slate-100 text-slate-700 border-slate-200',
  worsened: 'bg-rose-100 text-rose-800 border-rose-200',
  insufficient_data: 'bg-amber-100 text-amber-800 border-amber-200',
};

export default function ImpactAnalysisPage({
  products = [],
  initialDecisionId,
  onInspectFeedback,
  onOpenDecisionTracker,
  onOpenRecommendations,
}) {
  const [decisions, setDecisions] = useState([]);
  const [selectedId, setSelectedId] = useState(initialDecisionId || '');
  const [report, setReport] = useState(null);
  const [pastReports, setPastReports] = useState([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [decRes, repRes] = await Promise.all([
          api.listDecisions(),
          api.listImpactReports(),
        ]);
        const list = decRes.items || [];
        const reps = repRes.items || [];
        setDecisions(list);
        setPastReports(reps);

        const targetId = initialDecisionId || (list.length > 0 ? list[0].id : '');
        setSelectedId(targetId);
        const matchingReport = reps.find((r) => r.decision_id === targetId);
        setReport(matchingReport || (initialDecisionId ? null : reps[0] || null));
      } catch (err) {
        setError(err.message);
      }
    })();
  }, [initialDecisionId]);

  const handleSelectDecision = (newId) => {
    setSelectedId(newId);
    const matching = pastReports.find((r) => r.decision_id === newId);
    setReport(matching || null);
  };

  const handleRun = async () => {
    if (!selectedId) return;
    setRunning(true);
    setError(null);
    try {
      const res = await api.runImpactAnalysis(selectedId);
      setReport(res);
      const repRes = await api.listImpactReports();
      setPastReports(repRes.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  const afterCount = report?.after_metrics?.target_area?.count ?? 0;
  const beforeCount = report?.before_metrics?.target_area?.count ?? 0;
  const selectedDecision = decisions.find((d) => d.id === selectedId) || report?.decision;
  const productsWithDecisions = Array.from(
    new Set(decisions.map((d) => d.product_name).filter(Boolean))
  );
  const productsMissingDecisions = (products || [])
    .map((p) => p.name)
    .filter((name) => name && name !== 'Unassigned' && !productsWithDecisions.includes(name));

  const chartData = report
    ? [
        {
          period: `Before (${beforeCount})`,
          NegativePct: report.before_metrics?.target_area?.negative_pct ?? 0,
          PositivePct: report.before_metrics?.target_area?.positive_pct ?? 0,
        },
        {
          period: `After (${afterCount})`,
          NegativePct: report.after_metrics?.target_area?.negative_pct ?? 0,
          PositivePct: report.after_metrics?.target_area?.positive_pct ?? 0,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Control Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <GitCompareArrows className="h-5 w-5 text-indigo-600" />
              Before-and-After Impact Analysis
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Compares SQL metrics + Hindsight Recall &amp; Reflect across periods before and after a
              shipped decision, with correlation vs. causation guardrails.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedId}
              onChange={(e) => handleSelectDecision(e.target.value)}
              className="max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              {decisions.length === 0 ? (
                <option value="">No decisions logged</option>
              ) : (
                decisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.id}: {d.title} ({d.decision_date})
                  </option>
                ))
              )}
            </select>

            <button
              type="button"
              disabled={!selectedId || running}
              onClick={handleRun}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {running ? 'Running Recall + Reflect...' : 'Run Impact Analysis'}
            </button>
          </div>
        </div>

        {productsMissingDecisions.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Showing decisions currently logged ({decisions.length} in{' '}
              <strong>{productsWithDecisions.join(', ') || 'None'}</strong>). No decisions logged
              yet for: <strong>{productsMissingDecisions.join(', ')}</strong>.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenRecommendations && (
                <button
                  type="button"
                  onClick={onOpenRecommendations}
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Promote from AI Roadmap
                </button>
              )}
              {onOpenDecisionTracker && (
                <button
                  type="button"
                  onClick={onOpenDecisionTracker}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  + Log Decision for Product
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {running && (
        <AIProgressPanel
          title={`Analyzing Impact for ${selectedId}...`}
          subtitle={`Splitting SQLite feedback before & after ${
            selectedDecision?.decision_date || 'decision date'
          } and synthesizing Hindsight memories`}
          stages={[
            { label: 'Splitting SQL periods', detail: 'Computing before/after negative & positive %' },
            { label: 'Hindsight Recall', detail: `Fetching ${selectedDecision?.product_name || 'product'} complaints` },
            { label: 'Hindsight Reflect', detail: 'Comparing pre-decision vs post-decision themes' },
            { label: 'Verdict & citations', detail: 'Generating correlation vs causation report' },
          ]}
        />
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>{error}</div>
        </div>
      )}

      {report ? (
        <div className="space-y-6">
          {selectedDecision && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/90 px-5 py-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-indigo-600">{selectedDecision.id}</span>
                <span className="font-bold text-slate-900">{selectedDecision.title}</span>
                <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-slate-700 ring-1 ring-slate-200">
                  {selectedDecision.product_name}
                </span>
                <span className="rounded-full bg-sky-50 px-2.5 py-0.5 font-medium text-sky-700 ring-1 ring-sky-200">
                  {selectedDecision.product_area}
                </span>
              </div>
              <span className="text-slate-500">
                Decision Date: <strong>{selectedDecision.decision_date}</strong> • Status:{' '}
                <strong>{selectedDecision.status}</strong>
              </span>
            </div>
          )}

          {afterCount === 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <strong>Awaiting Post-Decision Feedback:</strong> There are currently{' '}
                <strong>0 records</strong> on or after{' '}
                <strong>{selectedDecision?.decision_date}</strong> for{' '}
                <strong>{selectedDecision?.product_name}</strong> ({selectedDecision?.product_area}
                ). Below is the pre-decision baseline; ingest new feedback after this date and
                re-run Impact Analysis to measure change.
              </div>
            </div>
          )}

          {/* Verdict + Metrics */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Impact Verdict ({report.decision_id})
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                <span
                  className={`rounded-full border px-3 py-1 text-sm font-bold capitalize ${
                    VERDICT_STYLES[report.verdict] || VERDICT_STYLES.insufficient_data
                  }`}
                >
                  {report.verdict?.replace('_', ' ')}
                </span>
                <span className="text-xs text-slate-500">
                  Confidence: <strong className="capitalize text-slate-700">{report.confidence}</strong>
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <div className="text-slate-500">Before Decision</div>
                  <div className="mt-1 text-xl font-bold text-rose-600">
                    {beforeCount === 0
                      ? 'No data'
                      : `${report.before_metrics?.target_area?.negative_pct ?? 0}% neg`}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    n = {beforeCount} target records
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <div className="text-slate-500">After Decision</div>
                  <div
                    className={`mt-1 text-xl font-bold ${
                      afterCount === 0
                        ? 'text-slate-400'
                        : (report.after_metrics?.target_area?.negative_pct ?? 0) <= 25
                        ? 'text-emerald-600'
                        : 'text-amber-600'
                    }`}
                  >
                    {afterCount === 0
                      ? 'No data'
                      : `${report.after_metrics?.target_area?.negative_pct ?? 0}% neg`}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    n = {afterCount} target records
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm lg:col-span-2">
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                Target Area Sentiment Shift (Before vs. After Decision)
              </h3>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} barSize={56}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip content={<ChartTooltip suffix="%" />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="NegativePct" name="Negative %" fill="#ef4444" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="PositivePct" name="Positive %" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Correlation vs Causation */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950">
            <div className="flex items-center gap-2 font-bold">
              <ShieldAlert className="h-4 w-4 text-amber-700" />
              Correlation vs. Causation Assessment
            </div>
            <p className="mt-1.5 leading-relaxed">{report.correlation_vs_causation_note}</p>
          </div>

          {/* Hindsight Reflect */}
          <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 to-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 border-b border-indigo-100 pb-3 text-sm font-bold text-indigo-950">
              <Brain className="h-4 w-4 text-indigo-600" />
              Hindsight Reflect Longitudinal Comparison
            </h3>
            <div className="mt-3">
              <MarkdownProse
                text={report.hindsight_reflection}
                onInspectFeedback={onInspectFeedback}
              />
            </div>
            {report.cited_feedback_ids?.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-indigo-100 pt-3">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-800">
                  Cited Evidence IDs:
                </span>
                {report.cited_feedback_ids.map((fid) => (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => onInspectFeedback(fid)}
                    className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
                  >
                    {fid}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Recalled Historical Memories */}
          {report.recalled_memories?.length > 0 && (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                Historical Memories Recalled by Hindsight ({report.recalled_memories.length})
              </h3>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {report.recalled_memories.map((mem, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-indigo-700">
                      <button
                        type="button"
                        onClick={() =>
                          mem.source_feedback_id && onInspectFeedback(mem.source_feedback_id)
                        }
                        className="font-mono hover:underline"
                      >
                        {mem.source_feedback_id || mem.document_id || 'Memory'}
                      </button>
                      <span className="text-slate-400">
                        {(mem.occurred_start || '').slice(0, 10)}
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed text-slate-700">{mem.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          Select a tracked decision above and click &ldquo;Run Impact Analysis&rdquo; to evaluate
          before-and-after customer satisfaction using Hindsight Recall &amp; Reflect.
        </div>
      )}

      {pastReports.length > 1 && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Saved Impact Reports</h3>
          <div className="space-y-2 text-xs">
            {pastReports.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedId(r.decision_id);
                  setReport(r);
                }}
                className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  report?.id === r.id
                    ? 'border-indigo-200 bg-indigo-50/60'
                    : 'border-slate-100 hover:bg-slate-50'
                }`}
              >
                <span className="font-semibold text-slate-800">
                  {r.decision_id} — Verdict:{' '}
                  <span className="capitalize">{r.verdict?.replace('_', ' ')}</span>
                </span>
                <span className="text-slate-400">{r.created_at?.slice(0, 19)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
