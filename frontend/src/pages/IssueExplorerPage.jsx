import React, { useEffect, useState } from 'react';
import { Brain, Calendar, Layers, Sparkles, Users } from 'lucide-react';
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">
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
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
        >
          <option value="all">All Products</option>
          {(products || []).map((p) => (
            <option key={p.name} value={p.name}>
              {p.name}
            </option>
          ))}
        </select>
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
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 to-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-indigo-950">
              <Brain className="h-4 w-4 text-indigo-600" />
              Hindsight Reflect Synthesis — {reflectionResult.product_name} (
              {reflectionResult.product_area})
            </div>
            <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-100">
              {reflectionResult.latency_ms} ms
            </span>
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
                  className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100"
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
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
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
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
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
                          {cluster.product_area} — {cluster.category}
                        </h3>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                          {cluster.complaint_count} complaints
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {cluster.customers_affected_count} customers
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {formatMonthSpan(cluster.months_affected)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={reflectingKey === key}
                      onClick={() => handleReflect(cluster.product_area, cluster.product_name)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {reflectingKey === key ? 'Reflecting...' : 'Hindsight Reflect'}
                    </button>
                  </div>

                  {cluster.hypothesized_root_causes?.length > 0 && (
                    <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                      <div className="font-semibold text-slate-800">Likely Root Causes</div>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                        {cluster.hypothesized_root_causes.map((rc, i) => (
                          <li key={i}>{rc}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                    {visibleTimeline.map((ev) => (
                      <div
                        key={ev.id}
                        onClick={() => onInspectFeedback(ev.id)}
                        className="cursor-pointer rounded-xl border border-slate-100 bg-slate-50/60 p-2.5 text-xs transition-colors hover:bg-slate-100"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-semibold text-indigo-600">{ev.id}</span>
                          <span className="text-slate-400">
                            {ev.date} • {ev.customer}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-700">{ev.snippet}</p>
                      </div>
                    ))}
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
