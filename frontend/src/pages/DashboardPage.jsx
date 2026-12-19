import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Brain,
  ClipboardCheck,
  Download,
  Filter,
  GitBranch,
  Lightbulb,
  MessageSquare,
  Sparkles,
  TrendingDown,
  TrendingUp,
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
import AIProgressPanel from '../components/AIProgressPanel';
import AnimatedNumber from '../components/AnimatedNumber';
import ChartTooltip from '../components/ChartTooltip';
import DemoWalkthroughBanner from '../components/DemoWalkthroughBanner';
import { PriorityBadge } from '../components/StatusBadge';
import { downloadTextFile } from '../utils/exportBrief';

export default function DashboardPage({
  overview,
  products,
  filters,
  onChangeFilters,
  demoStatus,
  busyAction,
  onRunPhase1,
  onRunPhase2,
  onResetDemo,
  onNavigate,
  onOpenProductDashboard,
  onInspectFeedback,
}) {
  const [showFilters, setShowFilters] = useState(false);
  const kpis = overview?.kpis || {
    total_feedback: 0,
    positive: 0,
    negative: 0,
    neutral: 0,
    retained_in_hindsight: 0,
    decisions_tracked: 0,
    products_count: 0,
    positive_pct: 0,
    negative_pct: 0,
    avg_rating: null,
  };

  const sentimentDist = (overview?.sentiment_distribution || []).filter((d) => d.value > 0);
  const trends = overview?.monthly_trends || [];
  const productsBreakdown = overview?.products_breakdown || [];
  const commonComplaints = overview?.common_complaints || [];
  const requestedFeatures = overview?.requested_features || [];
  const recurringReqs = overview?.recurring_requirements || [];
  const emergingThemes = overview?.emerging_themes || [];
  const crossIssues = overview?.cross_product_issues || [];
  const severeProblems = overview?.high_priority_problems || [];
  const recsPreview = overview?.recommendations_preview || [];

  const activeFilterCount = [
    filters.product_name !== 'all',
    filters.sentiment !== 'all',
    filters.channel !== 'all',
    filters.category !== 'all',
    Boolean(filters.date_from),
    Boolean(filters.date_to),
  ].filter(Boolean).length;

  const netSentiment = Number(((kpis.positive_pct || 0) - (kpis.negative_pct || 0)).toFixed(1));

  const handleExportBrief = () => {
    const lines = [
      '# Insightrix AI — Executive Customer Intelligence Brief',
      `Generated: ${new Date().toISOString()}`,
      `Scope Filter: Product=${filters.product_name}, Sentiment=${filters.sentiment}, Source=${filters.channel}, Category=${filters.category}`,
      '',
      '## SQL-Verified KPI Summary',
      `- **Total Feedback Records:** ${kpis.total_feedback} across ${kpis.products_count} products`,
      `- **Positive:** ${kpis.positive} (${kpis.positive_pct}%)`,
      `- **Negative:** ${kpis.negative} (${kpis.negative_pct}%)`,
      `- **Neutral:** ${kpis.neutral}`,
      `- **Average Rating:** ${kpis.avg_rating ? `${kpis.avg_rating}/5` : 'N/A'}`,
      `- **Retained in Hindsight Memory:** ${kpis.retained_in_hindsight}`,
      `- **Product Decisions Tracked:** ${kpis.decisions_tracked}`,
      '',
      '## Most Common Complaints',
      ...(commonComplaints.length
        ? commonComplaints.slice(0, 8).map(
            (c) => `- **${c.topic}** (${c.product_name}): ${c.count} records [${(c.sample_ids || []).join(', ')}]`
          )
        : ['- None matching current filters']),
      '',
      '## Cross-Product Issues & Requests',
      ...(crossIssues.length
        ? crossIssues.map(
            (ci) => `- **${ci.area}** (${ci.product_count} products: ${(ci.products || []).join(', ')})`
          )
        : ['- None detected across 2+ products']),
      '',
      '## Top AI Improvement Recommendations',
      ...(recsPreview.length
        ? recsPreview.slice(0, 6).map(
            (r) => `- **${r.id} [${r.priority}]** ${r.title} (${r.product_name}, ${r.supporting_count} records, status: ${r.status})`
          )
        : ['- No recommendations generated yet']),
    ];
    downloadTextFile(`insightrix-executive-brief-${new Date().toISOString().slice(0, 10)}.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <DemoWalkthroughBanner
        demoStatus={demoStatus}
        busyAction={busyAction}
        onRunPhase1={onRunPhase1}
        onRunPhase2={onRunPhase2}
        onReset={onResetDemo}
        onNavigate={onNavigate}
      />

      {!overview && (
        <AIProgressPanel
          title="Loading Company-Wide Intelligence..."
          subtitle="Fetching SQLite KPIs, product breakdowns, and cross-product insights"
          compact
        />
      )}

      {/* Company-Wide Filter Bar */}
      <div className="saas-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <Filter className="h-3.5 w-3.5" />
            </span>
            <div>
              <span>Company-Wide Intelligence Filters</span>
              <span className="ml-2 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                SQL-Calculated Metrics
              </span>
            </div>
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                {activeFilterCount} active
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filters.product_name}
              onChange={(e) => onChangeFilters({ ...filters, product_name: e.target.value })}
              className="saas-select"
            >
              <option value="all">All Products</option>
              {(products || []).map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={filters.sentiment}
              onChange={(e) => onChangeFilters({ ...filters, sentiment: e.target.value })}
              className="saas-select"
            >
              <option value="all">All Sentiments</option>
              <option value="positive">Positive</option>
              <option value="negative">Negative</option>
              <option value="neutral">Neutral</option>
            </select>
            <select
              value={filters.channel}
              onChange={(e) => onChangeFilters({ ...filters, channel: e.target.value })}
              className="saas-select"
            >
              <option value="all">All Sources</option>
              <option value="support_ticket">Support Ticket</option>
              <option value="review">Review</option>
              <option value="survey">Survey</option>
              <option value="email">Email</option>
              <option value="feature_request">Feature Request</option>
              <option value="social">Social</option>
            </select>
            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className="saas-btn-secondary py-2"
            >
              {showFilters ? 'Less Filters' : 'Dates / Category'}
            </button>
            <button
              type="button"
              disabled={!overview || kpis.total_feedback === 0}
              onClick={handleExportBrief}
              className="saas-btn-secondary py-2"
              title="Download SQL-verified Executive Summary (.md)"
            >
              <Download className="h-3.5 w-3.5 text-indigo-600" />
              Export Brief
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-xs">
            <label className="flex items-center gap-1.5 text-slate-600">
              From:
              <input
                type="date"
                value={filters.date_from}
                onChange={(e) => onChangeFilters({ ...filters, date_from: e.target.value })}
                className="saas-input py-1.5"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-600">
              To:
              <input
                type="date"
                value={filters.date_to}
                onChange={(e) => onChangeFilters({ ...filters, date_to: e.target.value })}
                className="saas-input py-1.5"
              />
            </label>
            <select
              value={filters.category}
              onChange={(e) => onChangeFilters({ ...filters, category: e.target.value })}
              className="saas-select py-1.5"
            >
              <option value="all">All Categories</option>
              <option value="Performance">Performance</option>
              <option value="Feature Request">Feature Request</option>
              <option value="Pricing & Billing">Pricing &amp; Billing</option>
              <option value="Reliability">Reliability</option>
              <option value="Bug">Bug</option>
              <option value="Support">Support</option>
              <option value="Praise">Praise</option>
            </select>
            <button
              type="button"
              onClick={() =>
                onChangeFilters({
                  product_name: 'all',
                  sentiment: 'all',
                  channel: 'all',
                  category: 'all',
                  date_from: '',
                  date_to: '',
                })
              }
              className="font-semibold text-indigo-600 hover:underline"
            >
              Reset All
            </button>
          </div>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="saas-card-hover stagger-1 relative overflow-hidden p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-slate-800" />
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Feedback</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <MessageSquare className="h-4 w-4" />
            </span>
          </div>
          <div className="tabular-nums mt-2 text-3xl font-bold tracking-tight text-slate-900">
            <AnimatedNumber value={kpis.total_feedback} />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
            <span>{kpis.products_count} products</span>
            <span className="tabular-nums rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
              Avg {kpis.avg_rating ? `${kpis.avg_rating}/5` : 'N/A'}
            </span>
          </div>
        </div>

        <div className="saas-card-hover stagger-2 relative overflow-hidden border-emerald-200/80 p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-emerald-500" />
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Positive Feedback</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="tabular-nums mt-2 text-3xl font-bold tracking-tight text-emerald-600">
            <AnimatedNumber value={kpis.positive} />
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="animate-bar-grow h-full rounded-full bg-emerald-500"
                style={{ width: `${Math.min(100, kpis.positive_pct || 0)}%` }}
              />
            </div>
            <span className="tabular-nums text-[11px] font-semibold text-emerald-700">
              {kpis.positive_pct}%
            </span>
          </div>
        </div>

        <div className="saas-card-hover stagger-3 relative overflow-hidden border-rose-200/80 p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-rose-500" />
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Negative Feedback</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </span>
          </div>
          <div className="tabular-nums mt-2 text-3xl font-bold tracking-tight text-rose-600">
            <AnimatedNumber value={kpis.negative} />
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="animate-bar-grow h-full rounded-full bg-rose-500"
                style={{ width: `${Math.min(100, kpis.negative_pct || 0)}%` }}
              />
            </div>
            <span className="tabular-nums text-[11px] font-semibold text-rose-700">
              {kpis.negative_pct}% ({kpis.neutral} neu)
            </span>
          </div>
        </div>

        <div className="saas-card-hover stagger-4 relative overflow-hidden border-indigo-200 bg-gradient-to-br from-indigo-50/70 to-white p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-indigo-600" />
          <div className="flex items-center justify-between text-xs font-medium text-indigo-700">
            <span>Hindsight Memories</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <Brain className="h-4 w-4" />
            </span>
          </div>
          <div className="tabular-nums mt-2 text-3xl font-bold tracking-tight text-indigo-700">
            <AnimatedNumber value={kpis.retained_in_hindsight} />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('memory')}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
          >
            Inspect memory bank <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="saas-card-hover stagger-5 relative overflow-hidden p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-sky-500" />
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Decisions Tracked</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <ClipboardCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="tabular-nums mt-2 text-3xl font-bold tracking-tight text-slate-900">
            <AnimatedNumber value={kpis.decisions_tracked} />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('impact')}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
          >
            View impact loop <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {kpis.total_feedback === 0 ? (
        <div className="saas-card border-dashed border-slate-300 p-12 text-center">
          <Box className="mx-auto h-10 w-10 text-indigo-500" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">No feedback matches filters</h3>
          <p className="mt-1 text-sm text-slate-500">
            Load the CloudDesk multi-product DEMO DATA above or upload your own CSV in Feedback
            Explorer.
          </p>
        </div>
      ) : (
        <>
          {/* Volume Over Time + Sentiment Distribution */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="saas-card p-5 lg:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Monthly Feedback Volume by Sentiment
                  </h3>
                  <p className="text-xs text-slate-500">Exact monthly counts from SQLite</p>
                </div>
                <span
                  className={`tabular-nums rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ring-1 ring-inset ${
                    netSentiment >= 0
                      ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                      : 'bg-rose-50 text-rose-700 ring-rose-200'
                  }`}
                >
                  Net Balance: {netSentiment > 0 ? `+${netSentiment}` : netSentiment}%
                </span>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trends} barSize={32}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#64748b' }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      allowDecimals={false}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="positive"
                      name="Positive"
                      stackId="a"
                      fill="#10b981"
                      isAnimationActive
                      animationBegin={0}
                      animationDuration={750}
                      animationEasing="ease-out"
                    />
                    <Bar
                      dataKey="neutral"
                      name="Neutral"
                      stackId="a"
                      fill="#94a3b8"
                      isAnimationActive
                      animationBegin={140}
                      animationDuration={750}
                      animationEasing="ease-out"
                    />
                    <Bar
                      dataKey="negative"
                      name="Negative"
                      stackId="a"
                      fill="#f43f5e"
                      radius={[5, 5, 0, 0]}
                      isAnimationActive
                      animationBegin={280}
                      animationDuration={750}
                      animationEasing="ease-out"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="saas-card flex flex-col justify-between p-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Sentiment Share</h3>
                <p className="text-xs text-slate-500">Breakdown across {kpis.total_feedback} records</p>
              </div>
              <div className="relative h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={sentimentDist}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={86}
                      paddingAngle={3}
                      startAngle={90}
                      endAngle={-270}
                      isAnimationActive
                      animationBegin={60}
                      animationDuration={900}
                      animationEasing="ease-out"
                    >
                      {sentimentDist.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="tabular-nums text-2xl font-bold text-slate-900">{kpis.positive_pct}%</span>
                  <span className="text-[11px] font-medium text-slate-500">Positive</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center text-xs">
                <div className="rounded-xl bg-emerald-50/80 p-2 ring-1 ring-emerald-100">
                  <div className="tabular-nums font-bold text-emerald-700">{kpis.positive}</div>
                  <div className="text-[10px] font-medium text-emerald-600">Positive</div>
                </div>
                <div className="rounded-xl bg-slate-100/80 p-2 ring-1 ring-slate-200/70">
                  <div className="tabular-nums font-bold text-slate-700">{kpis.neutral}</div>
                  <div className="text-[10px] font-medium text-slate-500">Neutral</div>
                </div>
                <div className="rounded-xl bg-rose-50/80 p-2 ring-1 ring-rose-100">
                  <div className="tabular-nums font-bold text-rose-700">{kpis.negative}</div>
                  <div className="text-[10px] font-medium text-rose-600">Negative</div>
                </div>
              </div>
            </div>
          </div>

          {/* Products Breakdown + Emerging & Cross-Product */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="saas-card p-5">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Products by Negative &amp; Positive Volume
                </h3>
                <p className="text-xs text-slate-500">
                  Click any product pill below to open its isolated Product Dashboard
                </p>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={productsBreakdown} layout="vertical" margin={{ left: 10, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                    <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      type="category"
                      dataKey="product_name"
                      width={145}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#1e293b', fontWeight: 500 }}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="negative"
                      name="Negative"
                      stackId="a"
                      fill="#f43f5e"
                      isAnimationActive
                      animationBegin={0}
                      animationDuration={750}
                      animationEasing="ease-out"
                    />
                    <Bar
                      dataKey="neutral"
                      name="Neutral"
                      stackId="a"
                      fill="#94a3b8"
                      isAnimationActive
                      animationBegin={140}
                      animationDuration={750}
                      animationEasing="ease-out"
                    />
                    <Bar
                      dataKey="positive"
                      name="Positive"
                      stackId="a"
                      fill="#10b981"
                      radius={[0, 5, 5, 0]}
                      isAnimationActive
                      animationBegin={280}
                      animationDuration={750}
                      animationEasing="ease-out"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                {productsBreakdown.map((p) => (
                  <button
                    key={p.product_name}
                    type="button"
                    onClick={() => onOpenProductDashboard(p.product_name)}
                    className="inline-flex items-center gap-1 rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-1 text-[11px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
                  >
                    {p.product_name}
                    <ArrowRight className="h-3 w-3" />
                  </button>
                ))}
              </div>
            </div>

            <div className="saas-card flex flex-col justify-between space-y-5 p-5">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  Emerging Customer Themes (Latest Month)
                </h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {emergingThemes.map((em) => (
                    <span
                      key={em.topic}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/90 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-semibold text-slate-800">{em.topic}</span>
                      <span className="tabular-nums rounded-md bg-indigo-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                        {em.count} &bull; {em.month}
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <GitBranch className="h-4 w-4 text-amber-600" />
                  Cross-Product Issues &amp; Requests
                </h3>
                <div className="mt-2.5 space-y-2 text-xs">
                  {crossIssues.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 p-3 text-slate-400">
                      No shared complaint categories or areas detected across 2+ products in the
                      current filter.
                    </p>
                  ) : (
                    crossIssues.slice(0, 4).map((ci) => (
                      <div
                        key={ci.area}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-amber-950"
                      >
                        <div>
                          <span className="font-semibold">{ci.area}</span>
                          <div className="text-[11px] text-amber-800">
                            {ci.products.join(' • ')}
                          </div>
                        </div>
                        <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
                          {ci.product_count} products{ci.mention_count ? ` • ${ci.mention_count}` : ''}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Complaints, Requested Features, Recurring Requirements */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="saas-card flex flex-col p-5">
              <h3 className="mb-3 text-sm font-bold text-rose-700">Most Common Complaints</h3>
              <div className="flex-1 space-y-2 text-xs">
                {commonComplaints.slice(0, 5).map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 transition-colors hover:border-slate-200 hover:bg-slate-100/80"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProductDashboard(c.product_name)}
                        className="text-left font-semibold text-slate-900 hover:text-indigo-700"
                      >
                        {c.topic}
                      </button>
                      <span className="tabular-nums rounded-full bg-rose-100 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-700">
                        {c.count}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      <span>{c.product_name}</span>
                      {c.sample_ids.slice(0, 2).map((sid) => (
                        <button
                          key={sid}
                          type="button"
                          onClick={() => onInspectFeedback(sid)}
                          className="id-chip py-0 text-[10px]"
                        >
                          {sid}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="saas-card flex flex-col p-5">
              <h3 className="mb-3 text-sm font-bold text-indigo-700">Most Requested Features</h3>
              <div className="flex-1 space-y-2 text-xs">
                {requestedFeatures.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-slate-400">
                    No feature requests match filters.
                  </p>
                ) : (
                  requestedFeatures.slice(0, 5).map((f, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 transition-colors hover:border-slate-200 hover:bg-slate-100/80"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProductDashboard(f.product_name)}
                          className="text-left font-semibold text-slate-900 hover:text-indigo-700"
                        >
                          {f.topic}
                        </button>
                        <span className="tabular-nums rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700">
                          {f.count}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <span>{f.product_name}</span>
                        {f.sample_ids.slice(0, 2).map((sid) => (
                          <button
                            key={sid}
                            type="button"
                            onClick={() => onInspectFeedback(sid)}
                            className="id-chip py-0 text-[10px]"
                          >
                            {sid}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="saas-card flex flex-col p-5">
              <h3 className="mb-3 text-sm font-bold text-amber-700">Recurring Requirements</h3>
              <div className="flex-1 space-y-2 text-xs">
                {recurringReqs.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-slate-400">
                    No explicit requirements match filters.
                  </p>
                ) : (
                  recurringReqs.slice(0, 5).map((r, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 transition-colors hover:border-slate-200 hover:bg-slate-100/80"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProductDashboard(r.product_name)}
                          className="text-left font-semibold text-slate-900 hover:text-indigo-700"
                        >
                          {r.topic}
                        </button>
                        <span className="tabular-nums rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800">
                          {r.count}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <span>{r.product_name}</span>
                        {r.sample_ids.slice(0, 2).map((sid) => (
                          <button
                            key={sid}
                            type="button"
                            onClick={() => onInspectFeedback(sid)}
                            className="id-chip py-0 text-[10px]"
                          >
                            {sid}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Recommendations Preview + Severe Problems */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="saas-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Lightbulb className="h-4 w-4 text-amber-500" />
                  Top AI Improvement Recommendations
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('recommendations')}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Open Full Roadmap &rarr;
                </button>
              </div>
              {recsPreview.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  Visit AI Roadmap to generate prioritized product improvements from stored feedback.
                </p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {recsPreview.slice(0, 5).map((rec) => (
                    <div
                      key={rec.id}
                      onClick={() => onNavigate('recommendations')}
                      className="cursor-pointer rounded-xl border border-slate-100 bg-slate-50/80 p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{rec.title}</span>
                        <PriorityBadge priority={rec.priority?.toLowerCase()} />
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {rec.product_name} &bull; {rec.supporting_count} supporting records &bull; {rec.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="saas-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <AlertTriangle className="h-4 w-4 text-rose-600" />
                  Most Severe Customer Problems
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('feedback')}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Browse All &rarr;
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">ID</th>
                      <th className="py-2 pr-3">Product</th>
                      <th className="py-2 pr-3">Severity</th>
                      <th className="py-2">Summary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {severeProblems.slice(0, 6).map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => onInspectFeedback(item.id)}
                        className="cursor-pointer transition-colors hover:bg-indigo-50/40"
                      >
                        <td className="whitespace-nowrap py-2.5 pr-3">
                          <span className="id-chip">{item.id}</span>
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 font-medium text-slate-700">
                          {item.product_name}
                        </td>
                        <td className="py-2.5 pr-3">
                          <PriorityBadge priority={item.severity} />
                        </td>
                        <td className="max-w-[260px] truncate py-2.5 text-slate-600" title={item.main_point}>
                          {item.main_point}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
