import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Box,
  Brain,
  Download,
  Layers,
  Lightbulb,
  Sparkles,
  ThumbsUp,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import AnimatedNumber from '../components/AnimatedNumber';
import ChartTooltip from '../components/ChartTooltip';
import MarkdownProse from '../components/MarkdownProse';
import { PriorityBadge, SentimentBadge } from '../components/StatusBadge';
import { downloadTextFile } from '../utils/exportBrief';

export default function ProductDashboardPage({
  products,
  selectedProduct,
  onSelectProduct,
  onInspectFeedback,
  onOpenImpact,
  onOpenRecommendations,
  onOpenFeedback,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reflecting, setReflecting] = useState(false);
  const [reflectRes, setReflectRes] = useState(null);
  const [error, setError] = useState(null);
  const [trendMode, setTrendMode] = useState('bar');
  const [chartSeq, setChartSeq] = useState(0);

  const activeProduct =
    selectedProduct && selectedProduct !== 'all'
      ? selectedProduct
      : products?.[0]?.name || 'CloudDesk Analytics';

  useEffect(() => {
    if (!activeProduct) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setReflectRes(null);
    api
      .getProductDashboard(activeProduct)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        requestAnimationFrame(() => {
          if (!cancelled) setChartSeq((s) => s + 1);
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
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
  const maxStrength = Math.max(1, ...(data?.strengths || []).map((s) => s.count || 0));
  const maxWeakness = Math.max(1, ...(data?.weaknesses || []).map((w) => w.count || 0));

  const handleExportProductBrief = () => {
    const lines = [
      `# ${activeProduct} — Isolated Product Intelligence Brief`,
      `Generated: ${new Date().toISOString()}`,
      '',
      '## Metrics (SQLite)',
      `- **Total Feedback:** ${kpis.total_feedback}`,
      `- **Positive:** ${kpis.positive} (${kpis.positive_pct}%)`,
      `- **Negative:** ${kpis.negative} (${kpis.negative_pct}%)`,
      `- **Average Rating:** ${kpis.avg_rating ? `${kpis.avg_rating}/5` : 'N/A'}`,
      '',
      '## Product Strengths',
      ...(data?.strengths?.length ? data.strengths.map((s) => `- ${s.topic} (${s.count})`) : ['- None recorded']),
      '',
      '## Product Weaknesses',
      ...(data?.weaknesses?.length ? data.weaknesses.map((w) => `- ${w.topic} (${w.count})`) : ['- None recorded']),
      ...(reflectRes?.text ? ['', '## Hindsight Product Reflect Synthesis', reflectRes.text] : []),
    ];
    downloadTextFile(
      `${activeProduct.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-brief.md`,
      lines.join('\n'),
      'text/markdown;charset=utf-8'
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Product Switcher Header */}
      <div className="saas-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
                <Box className="h-4 w-4" />
              </span>
              <h2 className="text-base font-bold text-slate-900">
                {activeProduct} &mdash; Isolated Product Intelligence
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Metrics, Hindsight memories (<code className="font-mono text-[11px]">all_strict</code> tag scoping),
              decisions, and roadmap strictly isolated to <strong className="text-slate-700">{activeProduct}</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenFeedback && (
              <button
                type="button"
                onClick={() => onOpenFeedback(activeProduct)}
                className="saas-btn-secondary"
              >
                Browse Feedback
              </button>
            )}
            <button
              type="button"
              disabled={!data || loading}
              onClick={handleExportProductBrief}
              className="saas-btn-secondary"
            >
              <Download className="h-3.5 w-3.5 text-indigo-600" />
              Export Brief
            </button>
            <button
              type="button"
              disabled={reflecting}
              onClick={handleProductReflect}
              className="saas-btn-primary"
            >
              <Brain className="h-4 w-4" />
              {reflecting ? 'Running Hindsight Reflect...' : 'Run Hindsight Product Reflect'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3.5">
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
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                }`}
              >
                <span>{p.name}</span>
                {p.feedback_count !== undefined && (
                  <span
                    className={`tabular-nums rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                      active ? 'bg-slate-700 text-slate-100' : 'bg-white text-slate-500 ring-1 ring-slate-200/70'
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
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 to-white p-5 shadow-sm animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-3">
            <span className="flex items-center gap-2 text-sm font-bold text-indigo-950">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              Hindsight Historical Needs &amp; Unresolved Context ({activeProduct})
            </span>
            <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-100">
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
                  className="id-chip"
                >
                  {fid}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!data && loading ? (
        <AIProgressPanel
          title={`Loading ${activeProduct} Dashboard...`}
          subtitle="Fetching SQLite product KPIs, charts, and tracked decisions"
          compact
        />
      ) : (
        <div
          className={`space-y-6 transition-opacity duration-200 ${
            loading ? 'opacity-65 pointer-events-none' : 'opacity-100'
          }`}
        >
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <div className="saas-card-hover stagger-1 relative overflow-hidden p-4">
              <div className="absolute inset-x-0 top-0 h-1 bg-slate-800" />
              <div className="text-xs font-medium text-slate-500">Product Feedback</div>
              <div className="tabular-nums mt-1 text-2xl font-bold text-slate-900">
                <AnimatedNumber value={kpis.total_feedback} />
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Avg Rating: {kpis.avg_rating ? `${kpis.avg_rating}/5` : 'N/A'}
              </div>
            </div>
            <div className="saas-card-hover stagger-2 relative overflow-hidden border-emerald-200/80 p-4">
              <div className="absolute inset-x-0 top-0 h-1 bg-emerald-500" />
              <div className="text-xs font-medium text-slate-500">Positive</div>
              <div className="tabular-nums mt-1 text-2xl font-bold text-emerald-600">
                <AnimatedNumber value={kpis.positive} />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    key={`kpi-pos-${activeProduct}-${chartSeq}`}
                    className="animate-bar-grow h-full rounded-full bg-emerald-500"
                    style={{ width: `${Math.min(100, kpis.positive_pct || 0)}%` }}
                  />
                </div>
                <span className="tabular-nums text-[11px] font-semibold text-emerald-700">
                  {kpis.positive_pct}%
                </span>
              </div>
            </div>
            <div className="saas-card-hover stagger-3 relative overflow-hidden border-rose-200/80 p-4">
              <div className="absolute inset-x-0 top-0 h-1 bg-rose-500" />
              <div className="text-xs font-medium text-slate-500">Negative</div>
              <div className="tabular-nums mt-1 text-2xl font-bold text-rose-600">
                <AnimatedNumber value={kpis.negative} />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    key={`kpi-neg-${activeProduct}-${chartSeq}`}
                    className="animate-bar-grow h-full rounded-full bg-rose-500"
                    style={{ width: `${Math.min(100, kpis.negative_pct || 0)}%` }}
                  />
                </div>
                <span className="tabular-nums text-[11px] font-semibold text-rose-700">
                  {kpis.negative_pct}%
                </span>
              </div>
            </div>
            <div className="saas-card-hover stagger-4 relative overflow-hidden border-indigo-200/80 p-4">
              <div className="absolute inset-x-0 top-0 h-1 bg-indigo-500" />
              <div className="text-xs font-medium text-slate-500">Requests &amp; Needs</div>
              <div className="tabular-nums mt-1 text-2xl font-bold text-indigo-600">
                <AnimatedNumber value={(data?.feature_requests?.length || 0) + (data?.customer_requirements?.length || 0)} />
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {data?.feature_requests?.length || 0} feat &bull; {data?.customer_requirements?.length || 0}{' '}
                req
              </div>
            </div>
            <div className="saas-card-hover stagger-5 relative overflow-hidden border-amber-200/80 p-4">
              <div className="absolute inset-x-0 top-0 h-1 bg-amber-500" />
              <div className="text-xs font-medium text-slate-500">Unresolved Issues</div>
              <div className="tabular-nums mt-1 text-2xl font-bold text-amber-600">
                <AnimatedNumber value={data?.unresolved_problems?.length || 0} />
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Decisions logged: {data?.decisions?.length || 0}
              </div>
            </div>
          </div>

          {/* Trends & Sentiment Donut */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="saas-card p-5 lg:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {activeProduct} Monthly Sentiment Trend
                  </h3>
                  <p className="text-xs text-slate-500">Animated monthly SQL feedback counts</p>
                </div>
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setTrendMode('bar')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-all ${
                      trendMode === 'bar'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    Bars
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendMode('area')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition-all ${
                      trendMode === 'area'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <TrendingUp className="h-3.5 w-3.5" />
                    Area
                  </button>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  {trendMode === 'bar' ? (
                    <BarChart key={`bar-${activeProduct}-${chartSeq}`} data={data?.monthly_trends || []} barSize={30}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar
                        dataKey="positive"
                        name="Positive"
                        stackId="1"
                        fill="#10b981"
                        isAnimationActive
                        animationBegin={0}
                        animationDuration={750}
                        animationEasing="ease-out"
                      />
                      <Bar
                        dataKey="neutral"
                        name="Neutral"
                        stackId="1"
                        fill="#94a3b8"
                        isAnimationActive
                        animationBegin={140}
                        animationDuration={750}
                        animationEasing="ease-out"
                      />
                      <Bar
                        dataKey="negative"
                        name="Negative"
                        stackId="1"
                        fill="#f43f5e"
                        radius={[5, 5, 0, 0]}
                        isAnimationActive
                        animationBegin={280}
                        animationDuration={750}
                        animationEasing="ease-out"
                      />
                    </BarChart>
                  ) : (
                    <AreaChart key={`area-${activeProduct}-${chartSeq}`} data={data?.monthly_trends || []}>
                      <defs>
                        <linearGradient id="prodPosGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="prodNeuGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#94a3b8" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="prodNegGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Area
                        type="monotone"
                        dataKey="negative"
                        name="Negative"
                        stroke="#f43f5e"
                        strokeWidth={2.5}
                        fill="url(#prodNegGrad)"
                        isAnimationActive
                        animationBegin={0}
                        animationDuration={850}
                        animationEasing="ease-out"
                      />
                      <Area
                        type="monotone"
                        dataKey="neutral"
                        name="Neutral"
                        stroke="#64748b"
                        strokeWidth={2}
                        fill="url(#prodNeuGrad)"
                        isAnimationActive
                        animationBegin={140}
                        animationDuration={850}
                        animationEasing="ease-out"
                      />
                      <Area
                        type="monotone"
                        dataKey="positive"
                        name="Positive"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        fill="url(#prodPosGrad)"
                        isAnimationActive
                        animationBegin={280}
                        animationDuration={850}
                        animationEasing="ease-out"
                      />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            <div className="saas-card flex flex-col justify-between p-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Sentiment Breakdown</h3>
                <p className="text-xs text-slate-500">Product share</p>
              </div>
              <div className="relative h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart key={`pie-${activeProduct}-${chartSeq}`}>
                    <Pie
                      data={sentimentDist}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      startAngle={90}
                      endAngle={-270}
                      isAnimationActive
                      animationBegin={60}
                      animationDuration={900}
                      animationEasing="ease-out"
                    >
                      {sentimentDist.map((e, i) => (
                        <Cell key={i} fill={e.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="tabular-nums text-xl font-bold text-slate-900">{kpis.positive_pct}%</span>
                  <span className="text-[10px] font-medium text-slate-500">Positive</span>
                </div>
              </div>
              <div className="flex justify-center gap-4 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                <span>Pos: <strong className="tabular-nums text-emerald-600">{kpis.positive}</strong></span>
                <span>Neu: <strong className="tabular-nums text-slate-700">{kpis.neutral}</strong></span>
                <span>Neg: <strong className="tabular-nums text-rose-600">{kpis.negative}</strong></span>
              </div>
            </div>
          </div>

          {/* Strengths, Weaknesses, Areas & Channels */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="saas-card p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-700">
                <ThumbsUp className="h-4 w-4" /> Product Strengths
              </h3>
              <div className="mt-3 space-y-2.5 text-xs">
                {(data?.strengths || []).length === 0 ? (
                  <p className="text-slate-400">No positive themes recorded yet.</p>
                ) : (
                  data.strengths.map((s) => (
                    <div key={s.topic} className="rounded-xl bg-emerald-50/80 px-3 py-2.5 ring-1 ring-emerald-100">
                      <div className="flex justify-between">
                        <span className="font-medium text-emerald-950">{s.topic}</span>
                        <span className="tabular-nums font-mono font-bold text-emerald-700">{s.count}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-emerald-100">
                        <div
                          key={`str-${activeProduct}-${s.topic}-${chartSeq}`}
                          className="animate-bar-grow h-full rounded-full bg-emerald-500"
                          style={{ width: `${Math.round(((s.count || 0) / maxStrength) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="saas-card p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-rose-700">
                <AlertTriangle className="h-4 w-4" /> Product Weaknesses
              </h3>
              <div className="mt-3 space-y-2.5 text-xs">
                {(data?.weaknesses || []).length === 0 ? (
                  <p className="text-slate-400">No negative themes recorded.</p>
                ) : (
                  data.weaknesses.map((w) => (
                    <div key={w.topic} className="rounded-xl bg-rose-50/80 px-3 py-2.5 ring-1 ring-rose-100">
                      <div className="flex justify-between">
                        <span className="font-medium text-rose-950">{w.topic}</span>
                        <span className="tabular-nums font-mono font-bold text-rose-700">{w.count}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-rose-100">
                        <div
                          key={`weak-${activeProduct}-${w.topic}-${chartSeq}`}
                          className="animate-bar-grow h-full rounded-full bg-rose-500"
                          style={{ width: `${Math.round(((w.count || 0) / maxWeakness) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="saas-card p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Layers className="h-4 w-4 text-indigo-600" /> Areas by Sentiment Volume
              </h3>
              <div className="mt-2 h-48">
                {(data?.area_breakdown || []).length === 0 ? (
                  <p className="pt-8 text-center text-xs text-slate-400">No area breakdown yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      key={`areas-${activeProduct}-${chartSeq}`}
                      data={(data?.area_breakdown || []).slice(0, 5)}
                      layout="vertical"
                      margin={{ left: 4, right: 12, top: 4, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                      <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="product_area"
                        width={122}
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 10.5, fill: '#1e293b', fontWeight: 500 }}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar
                        dataKey="negative"
                        name="Negative"
                        stackId="area"
                        fill="#f43f5e"
                        isAnimationActive
                        animationBegin={0}
                        animationDuration={750}
                        animationEasing="ease-out"
                      />
                      <Bar
                        dataKey="neutral"
                        name="Neutral"
                        stackId="area"
                        fill="#94a3b8"
                        isAnimationActive
                        animationBegin={140}
                        animationDuration={750}
                        animationEasing="ease-out"
                      />
                      <Bar
                        dataKey="positive"
                        name="Positive"
                        stackId="area"
                        fill="#10b981"
                        radius={[0, 4, 4, 0]}
                        isAnimationActive
                        animationBegin={280}
                        animationDuration={750}
                        animationEasing="ease-out"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
              {(data?.channel_breakdown || []).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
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

          {/* Recommendations & Decisions for this Product */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="saas-card p-5">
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
                        Supported by {r.supporting_count} records &bull; Status: {r.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="saas-card p-5">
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
                        <span className="id-chip">{d.id}</span>
                        <button
                          type="button"
                          onClick={() => onOpenImpact(d.id)}
                          className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                        >
                          Before/After Impact <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="mt-1.5 font-semibold text-slate-900">{d.title}</div>
                      <div className="mt-0.5 text-slate-500">
                        {d.decision_date} &bull; Status: {d.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Unresolved Problems, Requests & Requirements */}
          <div className="saas-card p-5">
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
                        className="cursor-pointer transition-colors hover:bg-indigo-50/40"
                      >
                        <td className="whitespace-nowrap py-2.5 pr-3">
                          <span className="id-chip">{row.id}</span>
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-slate-500">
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
        </div>
      )}
    </div>
  );
}
