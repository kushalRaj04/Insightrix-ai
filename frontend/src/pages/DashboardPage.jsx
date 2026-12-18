import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Brain,
  ClipboardCheck,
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
import ChartTooltip from '../components/ChartTooltip';
import DemoWalkthroughBanner from '../components/DemoWalkthroughBanner';
import { PriorityBadge } from '../components/StatusBadge';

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

  return (
    <div className="space-y-6">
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
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Filter className="h-3.5 w-3.5" />
            </span>
            <span>Company-Wide Filters (SQL-Calculated Metrics)</span>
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
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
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
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="all">All Sentiments</option>
              <option value="positive">Positive</option>
              <option value="negative">Negative</option>
              <option value="neutral">Neutral</option>
            </select>
            <select
              value={filters.channel}
              onChange={(e) => onChangeFilters({ ...filters, channel: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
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
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {showFilters ? 'Hide Dates/Category' : 'More Filters'}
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
                className="rounded-lg border border-slate-300 px-2 py-1"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-600">
              To:
              <input
                type="date"
                value={filters.date_to}
                onChange={(e) => onChangeFilters({ ...filters, date_to: e.target.value })}
                className="rounded-lg border border-slate-300 px-2 py-1"
              />
            </label>
            <select
              value={filters.category}
              onChange={(e) => onChangeFilters({ ...filters, category: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-1"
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
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Feedback</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <MessageSquare className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {kpis.total_feedback}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {kpis.products_count} products • Avg {kpis.avg_rating ? `${kpis.avg_rating}/5` : 'N/A'}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Positive Feedback</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-emerald-600">
            {kpis.positive}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${Math.min(100, kpis.positive_pct || 0)}%` }}
              />
            </div>
            <span className="text-[11px] font-semibold text-emerald-700">{kpis.positive_pct}%</span>
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Negative Feedback</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-rose-600">
            {kpis.negative}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-rose-500"
                style={{ width: `${Math.min(100, kpis.negative_pct || 0)}%` }}
              />
            </div>
            <span className="text-[11px] font-semibold text-rose-700">
              {kpis.negative_pct}% ({kpis.neutral} neu)
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 to-white p-5 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-indigo-700">
            <span>Hindsight Memories</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <Brain className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-indigo-700">
            {kpis.retained_in_hindsight}
          </div>
          <div className="mt-1.5 text-xs font-medium text-indigo-600">
            Product-scoped long-term memory
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Decisions Tracked</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <ClipboardCheck className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {kpis.decisions_tracked}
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
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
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
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Monthly Feedback Volume by Sentiment
                  </h3>
                  <p className="text-xs text-slate-500">Exact monthly counts from SQLite</p>
                </div>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trends} barSize={32}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#475569' }} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="positive" name="Positive" stackId="a" fill="#10b981" />
                    <Bar dataKey="neutral" name="Neutral" stackId="a" fill="#94a3b8" />
                    <Bar dataKey="negative" name="Negative" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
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
                    >
                      {sentimentDist.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold text-slate-900">{kpis.positive_pct}%</span>
                  <span className="text-[11px] font-medium text-slate-500">Positive</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center text-xs">
                <div className="rounded-lg bg-emerald-50/70 p-2">
                  <div className="font-bold text-emerald-700">{kpis.positive}</div>
                  <div className="text-[10px] text-emerald-600">Positive</div>
                </div>
                <div className="rounded-lg bg-slate-100/80 p-2">
                  <div className="font-bold text-slate-700">{kpis.neutral}</div>
                  <div className="text-[10px] text-slate-500">Neutral</div>
                </div>
                <div className="rounded-lg bg-rose-50/70 p-2">
                  <div className="font-bold text-rose-700">{kpis.negative}</div>
                  <div className="text-[10px] text-rose-600">Negative</div>
                </div>
              </div>
            </div>
          </div>

          {/* Products Breakdown + Emerging & Cross-Product */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <div className="mb-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Products by Negative &amp; Positive Volume
                </h3>
                <p className="text-xs text-slate-500">
                  Open any dedicated product dashboard for isolated insights
                </p>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={productsBreakdown} layout="vertical" margin={{ left: 10, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis
                      type="category"
                      dataKey="product_name"
                      width={145}
                      tick={{ fontSize: 11, fill: '#1e293b' }}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="negative" name="Negative" stackId="a" fill="#ef4444" />
                    <Bar dataKey="neutral" name="Neutral" stackId="a" fill="#94a3b8" />
                    <Bar dataKey="positive" name="Positive" stackId="a" fill="#10b981" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                {productsBreakdown.map((p) => (
                  <button
                    key={p.product_name}
                    type="button"
                    onClick={() => onOpenProductDashboard(p.product_name)}
                    className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    {p.product_name}
                    <ArrowRight className="h-3 w-3" />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  Emerging Customer Themes (Latest Month)
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {emergingThemes.map((em) => (
                    <span
                      key={em.topic}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      <span className="font-semibold text-slate-800">{em.topic}</span>
                      <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                        {em.count} • {em.month}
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
                    <p className="rounded-lg border border-dashed border-slate-200 p-3 text-slate-400">
                      No shared complaint categories or areas detected across 2+ products in the
                      current filter.
                    </p>
                  ) : (
                    crossIssues.slice(0, 4).map((ci) => (
                      <div
                        key={ci.area}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-amber-950"
                      >
                        <div>
                          <span className="font-semibold">{ci.area}</span>
                          <div className="text-[11px] text-amber-800">
                            {ci.products.join(' • ')}
                          </div>
                        </div>
                        <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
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
            <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-rose-700">Most Common Complaints</h3>
              <div className="flex-1 space-y-2 text-xs">
                {commonComplaints.slice(0, 5).map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 transition-colors hover:bg-slate-100"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProductDashboard(c.product_name)}
                        className="text-left font-semibold text-slate-900 hover:text-indigo-700"
                      >
                        {c.topic}
                      </button>
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-700">
                        {c.count}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                      <span>{c.product_name}</span>
                      {c.sample_ids.slice(0, 2).map((sid) => (
                        <button
                          key={sid}
                          type="button"
                          onClick={() => onInspectFeedback(sid)}
                          className="rounded bg-white px-1.5 py-0.2 font-mono text-[10px] text-indigo-600 ring-1 ring-slate-200 hover:bg-indigo-50"
                        >
                          {sid}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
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
                      className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 transition-colors hover:bg-slate-100"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProductDashboard(f.product_name)}
                          className="text-left font-semibold text-slate-900 hover:text-indigo-700"
                        >
                          {f.topic}
                        </button>
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700">
                          {f.count}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                        <span>{f.product_name}</span>
                        {f.sample_ids.slice(0, 2).map((sid) => (
                          <button
                            key={sid}
                            type="button"
                            onClick={() => onInspectFeedback(sid)}
                            className="rounded bg-white px-1.5 py-0.2 font-mono text-[10px] text-indigo-600 ring-1 ring-slate-200 hover:bg-indigo-50"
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

            <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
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
                      className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 transition-colors hover:bg-slate-100"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProductDashboard(r.product_name)}
                          className="text-left font-semibold text-slate-900 hover:text-indigo-700"
                        >
                          {r.topic}
                        </button>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800">
                          {r.count}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-slate-500">
                        <span>{r.product_name}</span>
                        {r.sample_ids.slice(0, 2).map((sid) => (
                          <button
                            key={sid}
                            type="button"
                            onClick={() => onInspectFeedback(sid)}
                            className="rounded bg-white px-1.5 py-0.2 font-mono text-[10px] text-indigo-600 ring-1 ring-slate-200 hover:bg-indigo-50"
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
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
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
                      className="cursor-pointer rounded-xl border border-slate-100 bg-slate-50/80 p-3 transition-colors hover:bg-slate-100"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">{rec.title}</span>
                        <PriorityBadge priority={rec.priority?.toLowerCase()} />
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {rec.product_name} • {rec.supporting_count} supporting records • {rec.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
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
                        className="cursor-pointer hover:bg-slate-50"
                      >
                        <td className="whitespace-nowrap py-2.5 pr-3 font-mono font-semibold text-indigo-600">
                          {item.id}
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
