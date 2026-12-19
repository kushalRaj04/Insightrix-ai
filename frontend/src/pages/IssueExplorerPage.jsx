import React, { useEffect, useState } from 'react';
import { Brain, Calendar, Layers, SearchCheck, Sparkles, Users, X } from 'lucide-react';
import { api } from '../api/client';
import AIProgressPanel from '../components/AIProgressPanel';
import MarkdownProse from '../components/MarkdownProse';

function formatMonthSpan(months) {
  if (!months || months.length === 0) return 'N/A';
  if (months.length === 1) return months[0];
  return `${months[0]} – ${months[months.length - 1]}`;
}

export default function IssueExplorerPage({ products, onInspectFeedback }) {
  const [clusters, setClusters] = useState([]);
  const [productFilter, setProductFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [reflectingKey, setReflectingKey] = useState(null);
  const [reflectionResult, setReflectionResult] = useState(null);
  const [expandedTimelines, setExpandedTimelines] = useState({});
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .getIssueClusters({ product_name: productFilter })
      .then((res) => setClusters(res.clusters || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [productFilter]);

  const handleReflect = async (productArea, productName) => {
    setReflectingKey(`${productName}::${productArea}`);
    setError(null);
    try {
      const res = await api.reflectIssues(productArea, productName);
      setReflectionResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setReflectingKey(null);
    }
  };

  const totalComplaints = clusters.reduce((acc, c) => acc + (c.complaint_count || 0), 0);
  const distinctProducts = new Set(clusters.map((c) => c.product_name).filter(Boolean)).size;
  const maxMonths = clusters.reduce(
    (max, c) => Math.max(max, (c.months_affected || []).length),
    0
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="saas-card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <SearchCheck className="h-5 w-5 text-rose-500" />
              Root Cause &amp; Cross-Time Issue Explorer
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Connects recurring complaints per product across months using product-isolated Hindsight
              Reflect.
            </p>
          </div>

          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="saas-select"
          >
            <option value="all">All Products</option>
            {(products || []).map((p) => (
              <option key={p.name} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 text-xs">
          <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
            <div className="text-[11px] font-medium text-slate-500">Issue Clusters</div>
            <div className="tabular-nums mt-0.5 text-lg font-bold text-slate-900">{clusters.length}</div>
          </div>
          <div className="rounded-xl bg-rose-50/70 p-3 ring-1 ring-rose-100">
            <div className="text-[11px] font-medium text-rose-700">Linked Negative Reports</div>
            <div className="tabular-nums mt-0.5 text-lg font-bold text-rose-700">{totalComplaints}</div>
          </div>
          <div className="rounded-xl bg-indigo-50/70 p-3 ring-1 ring-indigo-100">
            <div className="text-[11px] font-medium text-indigo-700">Coverage</div>
            <div className="tabular-nums mt-0.5 text-lg font-bold text-indigo-700">
              {distinctProducts} products &bull; up to {maxMonths} mo
            </div>
          </div>
        </div>
      </div>

      {reflectingKey && (
        <AIProgressPanel
          title={`Running Hindsight Reflect on ${reflectingKey.replace('::', ' • ')}...`}
          subtitle="Connecting complaints across customers and months from Hindsight memory"
          showSkeleton={false}
          stages={[
            { label: 'Scoping cluster', detail: reflectingKey.replace('::', ' / ') },
            { label: 'Hindsight Recall', detail: 'Gathering chronological problem reports' },
            { label: 'Hindsight Reflect', detail: 'Synthesizing shared root causes' },
            { label: 'Citing IDs', detail: 'Resolving feedback ID pills' },
          ]}
        />
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          {error}
        </div>
      )}

      {reflectionResult && (
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 to-white p-5 shadow-sm animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-indigo-950">
              <Brain className="h-4 w-4 text-indigo-600" />
              Hindsight Reflect Synthesis &mdash; {reflectionResult.product_name} (
              {reflectionResult.product_area})
            </div>
            <div className="flex items-center gap-2">
              <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-100">
                {reflectionResult.latency_ms} ms
              </span>
              <button
                type="button"
                onClick={() => setReflectionResult(null)}
                className="rounded-lg p-1 text-indigo-400 hover:bg-indigo-100 hover:text-indigo-700"
                title="Close synthesis"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="mt-3">
            <MarkdownProse
              text={reflectionResult.reflection}
              onInspectFeedback={onInspectFeedback}
            />
          </div>
          {reflectionResult.cited_feedback_ids?.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-indigo-100 pt-3">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-800">
                Cited Feedback:
              </span>
              {reflectionResult.cited_feedback_ids.map((fid) => (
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
        </div>
      )}

      {loading ? (
        <AIProgressPanel
          title="Clustering Recurring Issues..."
          subtitle="Aggregating multi-month complaint timelines per product"
          compact
        />
      ) : clusters.length === 0 ? (
        <div className="saas-card border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
          No negative issue clusters yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {clusters.map((cluster, idx) => {
            const key = `${cluster.product_name}::${cluster.product_area}`;
            const cardKey = `${key}::${cluster.category}::${idx}`;
            const isExpanded = Boolean(expandedTimelines[cardKey]);
            const visibleTimeline = isExpanded
              ? cluster.timeline
              : (cluster.timeline || []).slice(0, 3);
            const hiddenCount = Math.max(0, (cluster.timeline || []).length - 3);

            return (
              <div
                key={cardKey}
                className="saas-card-hover flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Layers className="h-4 w-4 text-rose-500" />
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {cluster.product_name}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">
                          {cluster.product_area} &mdash; {cluster.category}
                        </h3>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="tabular-nums rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700 ring-1 ring-rose-100">
                          {cluster.complaint_count} complaints
                        </span>
                        <span className="tabular-nums flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {cluster.customers_affected_count} customers
                        </span>
                        <span className="tabular-nums flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatMonthSpan(cluster.months_affected)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={reflectingKey === key}
                      onClick={() => handleReflect(cluster.product_area, cluster.product_name)}
                      className="saas-btn-primary shrink-0 px-3 py-1.5"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {reflectingKey === key ? 'Reflecting...' : 'Hindsight Reflect'}
                    </button>
                  </div>

                  {cluster.hypothesized_root_causes?.length > 0 && (
                    <div className="mt-3.5 rounded-xl border border-slate-100 bg-slate-50/90 p-3 text-xs">
                      <div className="font-semibold text-slate-800">Likely Root Causes</div>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                        {cluster.hypothesized_root_causes.map((rc, i) => (
                          <li key={i}>{rc}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-4">
                    <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <span>Chronological Evidence ({cluster.timeline?.length || 0})</span>
                      {hiddenCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTimelines((prev) => ({
                              ...prev,
                              [cardKey]: !isExpanded,
                            }))
                          }
                          className="normal-case font-semibold text-indigo-600 hover:underline"
                        >
                          {isExpanded ? 'Show fewer' : `Show all ${cluster.timeline.length}`}
                        </button>
                      )}
                    </div>
                    <div className="relative space-y-2 border-l-2 border-indigo-100 pl-3.5">
                      {visibleTimeline.map((ev) => (
                        <div
                          key={ev.id}
                          onClick={() => onInspectFeedback(ev.id)}
                          className="relative cursor-pointer rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
                        >
                          <span className="absolute -left-[21px] top-3.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-indigo-500 ring-2 ring-indigo-100" />
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="id-chip py-0">{ev.id}</span>
                            <span className="font-mono text-slate-400">
                              {ev.date} &bull; {ev.customer}
                            </span>
                          </div>
                          <p className="mt-1.5 text-slate-700">{ev.snippet}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
