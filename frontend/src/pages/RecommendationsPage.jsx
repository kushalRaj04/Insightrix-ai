import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Brain,
  CheckCircle2,
  Download,
  GitBranch,
  Lightbulb,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import AIProgressPanel from '../components/AIProgressPanel';
import MarkdownProse from '../components/MarkdownProse';
import { PriorityBadge } from '../components/StatusBadge';
import { downloadTextFile } from '../utils/exportBrief';

const REC_STATUSES = [
  'Suggested by AI',
  'Under Review',
  'Approved',
  'In Development',
  'Completed',
  'Rejected',
];

function cleanHistoricalEvidence(raw) {
  if (!raw) return '';
  if (raw.includes(' | ') && raw.includes('[')) {
    return raw
      .split(' | ')
      .map((part) => `- ${part.trim()}`)
      .join('\n');
  }
  return raw;
}

export default function RecommendationsPage({
  products,
  initialProductFilter,
  onInspectFeedback,
  onOpenDecisionTracker,
  onOpenImpact,
  onRefreshGlobal,
}) {
  const [items, setItems] = useState([]);
  const [crossThemes, setCrossThemes] = useState([]);
  const [productFilter, setProductFilter] = useState(initialProductFilter || 'all');
  const [kindFilter, setKindFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);
  const [expandedEvidence, setExpandedEvidence] = useState({});

  const loadRecommendations = async () => {
    setLoading(true);
    try {
      const res = await api.listRecommendations({
        product_name: productFilter,
        kind: kindFilter,
      });
      setItems(res.items || []);
      if (res.cross_product_themes) {
        setCrossThemes(res.cross_product_themes);
      }
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialProductFilter) setProductFilter(initialProductFilter);
  }, [initialProductFilter]);

  useEffect(() => {
    loadRecommendations();
  }, [productFilter, kindFilter]);

  const handleGenerate = async () => {
    setGenerating(true);
    setBanner(null);
    try {
      const res = await api.generateRecommendations({
        companyName: 'CloudDesk Corp',
        productName: productFilter,
        useHindsight: true,
      });
      setCrossThemes(res.cross_product_themes || []);
      setBanner({
        type: 'success',
        text: `Generated/updated ${res.generated_count} evidence-backed product improvement recommendations using SQLite counts + Hindsight memory.`,
      });
      await loadRecommendations();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusChange = async (recId, status) => {
    try {
      await api.updateRecommendationStatus(recId, status);
      await loadRecommendations();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handlePromote = async (rec) => {
    try {
      const dec = await api.promoteRecommendation(rec.id, { status: 'Approved' });
      setBanner({
        type: 'success',
        text: `Promoted ${rec.id} to Company-Approved Product Decision ${dec.id}.`,
      });
      await loadRecommendations();
      if (onRefreshGlobal) onRefreshGlobal();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const visibleItems =
    statusFilter === 'all' ? items : items.filter((r) => r.status === statusFilter);
  const improvements = visibleItems.filter((r) => r.recommendation_kind !== 'new_feature_proposal');
  const newFeatures = visibleItems.filter((r) => r.recommendation_kind === 'new_feature_proposal');
  const promotedCount = items.filter((r) => Boolean(r.linked_decision_id)).length;

  const handleExportRoadmap = () => {
    const lines = [
      '# Insightrix AI — Evidence-Backed Product Improvement Roadmap',
      `Generated: ${new Date().toISOString()}`,
      `Filter: Product=${productFilter}, Type=${kindFilter}, Status=${statusFilter}`,
      '',
      ...visibleItems.flatMap((r) => [
        `## ${r.id}: ${r.title} (${r.product_name})`,
        `- **Area:** ${r.affected_feature} | **Priority:** ${r.priority} | **Status:** ${r.status}${r.linked_decision_id ? ` (Decision ${r.linked_decision_id})` : ''}`,
        `- **Supporting Feedback (${r.supporting_count}):** ${(r.supporting_feedback_ids || []).join(', ')}`,
        `- **Problem:** ${r.problem_description}`,
        `- **What to Improve:** ${r.what_to_improve}`,
        `- **Implementation Direction:** ${r.implementation_direction}`,
        `- **Expected Benefit:** ${r.expected_benefit}`,
        '',
      ]),
    ];
    downloadTextFile('insightrix-ai-roadmap.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  };

  const renderCard = (rec) => {
    const isExpanded = Boolean(expandedEvidence[rec.id]);
    const formattedHistory = cleanHistoricalEvidence(rec.historical_context);
    return (
      <div
        key={rec.id}
        className="saas-card-hover p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="id-chip">{rec.id}</span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                {rec.product_name}
              </span>
              <span className="text-slate-300">&bull;</span>
              <span className="font-medium text-sky-700">{rec.affected_feature}</span>
            </div>
            <h3 className="mt-2 text-base font-bold text-slate-900">{rec.title}</h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <PriorityBadge priority={rec.priority?.toLowerCase()} />
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  rec.recommendation_kind === 'new_feature_proposal'
                    ? 'bg-violet-100 text-violet-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {rec.recommendation_kind === 'new_feature_proposal'
                  ? 'New Feature Proposal'
                  : 'Existing Feature Fix'}
              </span>
              <span className="text-[11px] text-slate-500">
                AI-Inferred &bull; Confidence: <strong className="capitalize">{rec.confidence_level}</strong>
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <select
              value={rec.status}
              onChange={(e) => handleStatusChange(rec.id, e.target.value)}
              className="saas-select py-1.5"
            >
              {REC_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {rec.linked_decision_id ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenDecisionTracker}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {rec.linked_decision_id}
                </button>
                {onOpenImpact && (
                  <button
                    type="button"
                    onClick={() => onOpenImpact(rec.linked_decision_id)}
                    className="saas-btn-secondary py-1.5 text-indigo-700"
                    title="Evaluate Before/After Impact"
                  >
                    Impact <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handlePromote(rec)}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-slate-800"
              >
                Approve as Decision
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-3.5">
            <div className="font-semibold text-slate-800">Customer Problem</div>
            <p className="mt-1 leading-relaxed text-slate-600">{rec.problem_description}</p>
            <div className="mt-2.5 font-semibold text-slate-800">Customer Impact</div>
            <p className="mt-0.5 leading-relaxed text-slate-600">{rec.customer_impact}</p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-3.5">
            <div className="font-semibold text-slate-800">What Should Be Improved</div>
            <p className="mt-1 leading-relaxed text-slate-600">{rec.what_to_improve}</p>
            <div className="mt-2.5 font-semibold text-slate-800">Implementation Direction</div>
            <p className="mt-0.5 leading-relaxed text-slate-600">{rec.implementation_direction}</p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-3.5">
            <div className="font-semibold text-slate-800">Why Necessary &amp; Benefit</div>
            <p className="mt-1 leading-relaxed text-slate-600">{rec.why_necessary}</p>
            <p className="mt-2 font-medium text-emerald-700">{rec.expected_benefit}</p>
            <p className="mt-2 text-[11px] text-amber-700">
              Limitations: {rec.evidence_limitations}
            </p>
          </div>
        </div>

        {formattedHistory && (
          <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-indigo-900">
                <Brain className="h-3.5 w-3.5 text-indigo-600" />
                Hindsight Historical Evidence
              </div>
              {formattedHistory.length > 260 && (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedEvidence((prev) => ({ ...prev, [rec.id]: !isExpanded }))
                  }
                  className="text-[11px] font-semibold text-indigo-700 hover:underline"
                >
                  {isExpanded ? 'Collapse' : 'Show full evidence'}
                </button>
              )}
            </div>
            <div className={`mt-1.5 ${isExpanded ? '' : 'line-clamp-3'}`}>
              <MarkdownProse text={formattedHistory} onInspectFeedback={onInspectFeedback} />
            </div>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-semibold text-slate-600">
            Supporting Records (<span className="tabular-nums">{rec.supporting_count}</span>):
          </span>
          {(rec.supporting_feedback_ids || []).slice(0, 10).map((fid) => (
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

        {rec.supporting_quotes?.length > 0 && (
          <details className="mt-2.5 text-xs text-slate-600">
            <summary className="cursor-pointer font-medium text-slate-700 hover:text-indigo-700">
              View {rec.supporting_quotes.length} Customer Comments
            </summary>
            <div className="mt-2 space-y-1.5">
              {rec.supporting_quotes.map((q) => (
                <div key={q.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                  <button
                    type="button"
                    onClick={() => onInspectFeedback(q.id)}
                    className="font-mono font-semibold text-indigo-600 hover:underline"
                  >
                    {q.id}
                  </button>{' '}
                  <span className="text-slate-400">
                    ({q.date} &bull; {q.customer})
                  </span>
                  : &ldquo;{q.text}&rdquo;
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-white to-amber-50/70 p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Lightbulb className="h-5 w-5 text-amber-500" />
              AI-Powered Product Improvement Roadmap
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Prioritized fixes and new feature proposals backed by SQLite counts + Hindsight memory.
              Clearly separates AI suggestions from company-approved decisions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="saas-select"
            >
              <option value="all">All Products (Company Roadmap)</option>
              {(products || []).map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              className="saas-select"
            >
              <option value="all">All Types</option>
              <option value="existing_feature_improvement">Existing Feature Fixes</option>
              <option value="new_feature_proposal">New Feature Proposals</option>
            </select>

            <button
              type="button"
              disabled={visibleItems.length === 0}
              onClick={handleExportRoadmap}
              className="saas-btn-secondary"
              title="Download Roadmap (.md)"
            >
              <Download className="h-3.5 w-3.5 text-indigo-600" />
              Export
            </button>

            <button
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="saas-btn-primary"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {generating ? 'Synthesizing Roadmap...' : 'Generate AI Roadmap'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-indigo-100/80 pt-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {['all', 'Suggested by AI', 'Approved', 'In Development', 'Completed'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white'
                    : 'bg-white/90 text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {st === 'all' ? `All (${items.length})` : st}
              </button>
            ))}
          </div>

          <div className="tabular-nums text-[11px] font-medium text-slate-600">
            <strong className="text-emerald-700">{promotedCount}</strong> promoted to tracked Product Decisions
          </div>
        </div>
      </div>

      {generating && (
        <AIProgressPanel
          title="Synthesizing AI Product Improvement Roadmap..."
          subtitle="Clustering SQLite complaint volumes, recalling product memories in parallel, and ranking priorities"
          stages={[
            { label: 'Clustering SQL feedback', detail: 'Grouping complaints & requests by product area' },
            { label: 'Parallel Hindsight Recall', detail: 'Fetching historical memory snippets per product' },
            { label: 'AI batch prioritization', detail: 'Scoring severity, impact, & action plan' },
            { label: 'Saving roadmap', detail: 'Updating existing fixes & new feature proposals' },
          ]}
        />
      )}

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      {crossThemes.length > 0 && (
        <div className="saas-card p-4 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-slate-900">
            <GitBranch className="h-4 w-4 text-amber-600" />
            Cross-Product Improvement Opportunities (Shared Themes, Product Evidence Preserved)
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {crossThemes.slice(0, 6).map((t) => (
              <span
                key={t.theme_area}
                className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-1.5 text-amber-950"
              >
                <strong>{t.theme_area}</strong>: <span className="tabular-nums">{t.total_mentions}</span> mentions across{' '}
                {Object.keys(t.affected_products).join(', ')}
              </span>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <AIProgressPanel
          title="Loading AI Improvement Roadmap..."
          subtitle="Fetching prioritized improvements & cross-product themes"
          compact
        />
      ) : visibleItems.length === 0 ? (
        <div className="saas-card border-dashed border-slate-300 p-10 text-center text-xs text-slate-500">
          No recommendations match the current filter. Click &ldquo;Generate AI Roadmap&rdquo; above or reset status filter.
        </div>
      ) : (
        <div className="space-y-6">
          {improvements.length > 0 && (
            <section className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
                Existing Feature Improvements ({improvements.length})
              </h3>
              {improvements.map(renderCard)}
            </section>
          )}

          {newFeatures.length > 0 && (
            <section className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-violet-900">
                <Sparkles className="h-4 w-4 text-violet-600" />
                Proposed New Features ({newFeatures.length})
              </h3>
              {newFeatures.map(renderCard)}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
