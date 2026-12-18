import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Brain,
  Layers,
  Lightbulb,
  Sparkles,
  ThumbsUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api/client';
import AIProgressPanel from '../components/AIProgressPanel';
import ChartTooltip from '../components/ChartTooltip';
import MarkdownProse from '../components/MarkdownProse';
import { PriorityBadge, SentimentBadge } from '../components/StatusBadge';

export default function ProductDashboardPage({
  products,
  selectedProduct,
  onSelectProduct,
  onInspectFeedback,
  onOpenImpact,
  onOpenRecommendations,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reflecting, setReflecting] = useState(false);
  const [reflectRes, setReflectRes] = useState(null);
  const [error, setError] = useState(null);

  const activeProduct =
    selectedProduct && selectedProduct !== 'all'
      ? selectedProduct
      : products?.[0]?.name || 'CloudDesk Analytics';

  useEffect(() => {
    if (!activeProduct) return;
    setLoading(true);
    setError(null);
    setReflectRes(null);
    api
      .getProductDashboard(activeProduct)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [activeProduct]);

  const handleProductReflect = async () => {
    setReflecting(true);
    setError(null);
    try {
      const res = await api.reflectMemory(
        `For ${activeProduct} only, summarize historical customer needs, recurring complaints, unresolved requirements, and whether any shipped changes improved satisfaction. Cite feedback IDs.`,
        'low',
        activeProduct
      );
      if (res?.status === 'error') {
        setError(
          res.error ||
            `Hindsight Product Reflect could not complete for ${activeProduct}. Please retry or check Memory Explorer.`
        );
      } else {
        setReflectRes(res);
      }
    } catch (err) {
      const msg = err?.message || String(err);
      if (msg.toLowerCase().includes('token limit')) {
        setError(
          `Hindsight Product Reflect hit a model context limit for ${activeProduct}. Batched reflection is enabled—please retry or inspect product memories in Memory Explorer.`
        );
      } else {
        setError(msg);
      }
    } finally {
      setReflecting(false);
    }
  };

  const kpis = data?.kpis || {
    total_feedback: 0,
    positive: 0,
    negative: 0,
    neutral: 0,
    positive_pct: 0,
    negative_pct: 0,
    avg_rating: null,
  };
  const sentimentDist = (data?.sentiment_distribution || []).filter((d) => d.value > 0);
  const productList = products && products.length > 0 ? products : [{ name: activeProduct, feedback_count: kpis.total_feedback }];

  return (
    <div className="space-y-6">
      {/* Product Switcher Header */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Box className="h-4 w-4" />
              </span>
              <h2 className="text-base font-bold text-slate-900">
                {activeProduct} — Isolated Product Intelligence
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Metrics, Hindsight memories, decisions, and roadmap strictly isolated to{' '}
              <strong className="text-slate-700">{activeProduct}</strong>.
            </p>
          </div>

          <button
            type="button"
            disabled={reflecting}
            onClick={handleProductReflect}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            <Brain className="h-4 w-4" />
            {reflecting ? 'Running Hindsight Reflect...' : 'Run Hindsight Product Reflect'}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {productList.map((p) => {
            const active = p.name === activeProduct;
            return (
              <button
                key={p.name}
                type="button"
                onClick={() => onSelectProduct(p.name)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>{p.name}</span>
                {p.feedback_count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                      active ? 'bg-slate-700 text-slate-100' : 'bg-white text-slate-500'
                    }`}
                  >
                    {p.feedback_count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {reflecting && (
        <AIProgressPanel
          title={`Running Hindsight Product Reflect for ${activeProduct}...`}
          subtitle="Retrieving isolated product memories and synthesizing unresolved needs"
          showSkeleton={false}
          stages={[
            { label: 'Scoping product bank', detail: `Tag filter: ${activeProduct}` },
            { label: 'Hindsight Recall', detail: 'Pulling relevant complaints & requests' },
            { label: 'Hindsight Reflect', detail: 'Connecting cross-month product patterns' },
            { label: 'Linking citations', detail: 'Resolving feedback IDs' },
          ]}
        />
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
          <div className="font-semibold">Hindsight / Dashboard Notice</div>
          <div className="mt-1">{error}</div>
        </div>
      )}

      {reflectRes && (
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 to-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-3">
            <span className="flex items-center gap-2 text-sm font-bold text-indigo-950">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              Hindsight Historical Needs &amp; Unresolved Context ({activeProduct})
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-100">
              {reflectRes.latency_ms} ms
            </span>
          </div>
          <div className="mt-3">
            <MarkdownProse text={reflectRes.text} onInspectFeedback={onInspectFeedback} />
          </div>
          {reflectRes.source_feedback_ids?.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-indigo-100 pt-3">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                Cited Feedback:
              </span>
              {reflectRes.source_feedback_ids.map((fid) => (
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
          title={`Loading ${activeProduct} Dashboard...`}
          subtitle="Fetching SQLite product KPIs, charts, and tracked decisions"
          compact
        />
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">Product Feedback</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{kpis.total_feedback}</div>
              <div className="mt-1 text-[11px] text-slate-500">
                Avg Rating: {kpis.avg_rating ? `${kpis.avg_rating}/5` : 'N/A'}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">Positive</div>
              <div className="mt-1 text-2xl font-bold text-emerald-600">{kpis.positive}</div>
              <div className="mt-1 text-[11px] font-semibold text-emerald-700">
                {kpis.positive_pct}% share
              </div>
            </div>
            <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">Negative</div>
              <div className="mt-1 text-2xl font-bold text-rose-600">{kpis.negative}</div>
              <div className="mt-1 text-[11px] font-semibold text-rose-700">
                {kpis.negative_pct}% share
              </div>
            </div>
            <div className="rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">Requests &amp; Needs</div>
              <div className="mt-1 text-2xl font-bold text-indigo-600">
                {(data?.feature_requests?.length || 0) + (data?.customer_requirements?.length || 0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {data?.feature_requests?.length || 0} feat • {data?.customer_requirements?.length || 0}{' '}
                req
              </div>
            </div>
            <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
              <div className="text-xs font-medium text-slate-500">Unresolved Issues</div>
              <div className="mt-1 text-2xl font-bold text-amber-600">
                {data?.unresolved_problems?.length || 0}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Decisions logged: {data?.decisions?.length || 0}
              </div>
            </div>
          </div>

          {/* Trends & Sentiment Donut */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm lg:col-span-2">
              <h3 className="mb-1 text-sm font-bold text-slate-900">
                {activeProduct} Monthly Sentiment Trend
              </h3>
              <p className="mb-3 text-xs text-slate-500">Monthly stacked feedback counts</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.monthly_trends || []} barSize={30}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#475569' }} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="positive" name="Positive" stackId="1" fill="#10b981" />
                    <Bar dataKey="neutral" name="Neutral" stackId="1" fill="#94a3b8" />
                    <Bar dataKey="negative" name="Negative" stackId="1" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Sentiment Breakdown</h3>
                <p className="text-xs text-slate-500">Product share</p>
              </div>
              <div className="relative h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={sentimentDist}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {sentimentDist.map((e, i) => (
                        <Cell key={i} fill={e.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-bold text-slate-900">{kpis.positive_pct}%</span>
                  <span className="text-[10px] font-medium text-slate-500">Positive</span>
                </div>
              </div>
              <div className="flex justify-center gap-4 border-t border-slate-100 pt-2 text-xs text-slate-600">
                <span>Pos: <strong className="text-emerald-600">{kpis.positive}</strong></span>
                <span>Neu: <strong className="text-slate-700">{kpis.neutral}</strong></span>
                <span>Neg: <strong className="text-rose-600">{kpis.negative}</strong></span>
              </div>
            </div>
          </div>

          {/* Strengths, Weaknesses, Areas & Channels */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-700">
                <ThumbsUp className="h-4 w-4" /> Product Strengths
              </h3>
              <div className="mt-3 space-y-2 text-xs">
                {(data?.strengths || []).length === 0 ? (
                  <p className="text-slate-400">No positive themes recorded yet.</p>
                ) : (
                  data.strengths.map((s) => (
                    <div key={s.topic} className="flex justify-between rounded-xl bg-emerald-50 px-3 py-2">
                      <span className="font-medium text-emerald-950">{s.topic}</span>
                      <span className="font-mono font-bold text-emerald-700">{s.count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <h3 className="flex items-center gap-2 text-sm font-bold text-rose-700">
                <AlertTriangle className="h-4 w-4" /> Product Weaknesses
              </h3>
              <div className="mt-3 space-y-2 text-xs">
                {(data?.weaknesses || []).length === 0 ? (
                  <p className="text-slate-400">No negative themes recorded.</p>
                ) : (
                  data.weaknesses.map((w) => (
                    <div key={w.topic} className="flex justify-between rounded-xl bg-rose-50 px-3 py-2">
                      <span className="font-medium text-rose-950">{w.topic}</span>
                      <span className="font-mono font-bold text-rose-700">{w.count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Layers className="h-4 w-4 text-indigo-600" /> Areas &amp; Source Channels
              </h3>
              <div className="mt-3 space-y-2 text-xs">
                {(data?.area_breakdown || []).slice(0, 4).map((a) => (
                  <div key={a.product_area} className="rounded-xl bg-slate-50 px-3 py-2">
                    <div className="flex justify-between font-semibold text-slate-800">
                      <span>{a.product_area}</span>
                      <span className="font-mono text-slate-600">{a.total}</span>
                    </div>
                    <div className="mt-1 flex gap-2 text-[10px]">
                      <span className="text-rose-600">{a.negative} neg</span>
                      <span className="text-emerald-600">{a.positive} pos</span>
                      <span className="text-slate-500">{a.neutral} neu</span>
                    </div>
                  </div>
                ))}
                {(data?.channel_breakdown || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                    {data.channel_breakdown.map((ch) => (
                      <span
                        key={ch.channel}
                        className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700"
                      >
                        {ch.channel}: {ch.count}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Recommendations & Decisions for this Product */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Lightbulb className="h-4 w-4 text-amber-500" />
                  AI Improvement Recommendations ({activeProduct})
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenRecommendations(activeProduct)}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Open Roadmap &rarr;
                </button>
              </div>
              {(data?.recommendations || []).length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                  No recommendations generated for {activeProduct} yet. Visit AI Roadmap to generate
                  them.
                </p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {data.recommendations.map((r) => (
                    <div key={r.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{r.title}</span>
                        <PriorityBadge priority={r.priority?.toLowerCase()} />
                      </div>
                      <p className="mt-1 text-slate-600">{r.what_to_improve}</p>
                      <div className="mt-1.5 text-[11px] text-slate-500">
                        Supported by {r.supporting_count} records • Status: {r.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                Tracked Product Decisions &amp; Impact Links
              </h3>
              {(data?.decisions || []).length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                  No decisions logged yet for {activeProduct}.
                </p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {data.decisions.map((d) => (
                    <div key={d.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-indigo-600">{d.id}</span>
                        <button
                          type="button"
                          onClick={() => onOpenImpact(d.id)}
                          className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                        >
                          Before/After Impact <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="mt-1 font-semibold text-slate-900">{d.title}</div>
                      <div className="mt-0.5 text-slate-500">
                        {d.decision_date} • Status: {d.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Unresolved Problems, Requests & Requirements */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              Unresolved Problems, Requests &amp; Requirements ({activeProduct})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Sentiment</th>
                    <th className="py-2 pr-3">Topic</th>
                    <th className="py-2">Feedback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    ...(data?.unresolved_problems || []),
                    ...(data?.feature_requests || []),
                    ...(data?.customer_requirements || []),
                  ]
                    .filter((v, idx, arr) => arr.findIndex((x) => x.id === v.id) === idx)
                    .slice(0, 15)
                    .map((row) => (
                      <tr
                        key={row.id}
                        onClick={() => onInspectFeedback(row.id)}
                        className="cursor-pointer hover:bg-slate-50"
                      >
                        <td className="whitespace-nowrap py-2.5 pr-3 font-mono font-semibold text-indigo-600">
                          {row.id}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 text-slate-500">
                          {(row.created_at || '').slice(0, 10)}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 font-medium text-slate-700">
                          {row.feedback_type || 'Feedback'}
                        </td>
                        <td className="py-2.5 pr-3">
                          <SentimentBadge sentiment={row.sentiment} />
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 font-medium text-slate-800">
                          {row.topic || 'General'}
                        </td>
                        <td className="max-w-md truncate py-2.5 text-slate-600" title={row.feedback_text}>
                          {row.feedback_text}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
