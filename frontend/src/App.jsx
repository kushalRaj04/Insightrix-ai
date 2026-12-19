import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  MessageSquareText,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { api } from './api/client';
import CommandPalette from './components/CommandPalette';
import FeedbackDetailModal from './components/FeedbackDetailModal';
import Sidebar, { MobileTopBar } from './components/Sidebar';
import AskEchoMindPage from './pages/AskEchoMindPage';
import DashboardPage from './pages/DashboardPage';
import DecisionsPage from './pages/DecisionsPage';
import FeedbackPage from './pages/FeedbackPage';
import ImpactAnalysisPage from './pages/ImpactAnalysisPage';
import IssueExplorerPage from './pages/IssueExplorerPage';
import MemoryExplorerPage from './pages/MemoryExplorerPage';
import ProductDashboardPage from './pages/ProductDashboardPage';
import RecommendationsPage from './pages/RecommendationsPage';
import SettingsPage from './pages/SettingsPage';

const TAB_META = {
  dashboard: {
    title: 'Company-Wide Intelligence Dashboard',
    subtitle: 'SQL-verified multi-product KPIs, trends & cross-product intelligence',
  },
  products: {
    title: 'Individual Product Dashboards',
    subtitle: 'Isolated per-product metrics, Hindsight reflection & unresolved issues',
  },
  recommendations: {
    title: 'AI Product Improvement Roadmap',
    subtitle: 'Prioritized existing fixes & new feature proposals grounded in evidence',
  },
  feedback: {
    title: 'Multi-Product Feedback Explorer',
    subtitle: 'Search, filter, ingest CSVs, and verify Hindsight retention status',
  },
  issues: {
    title: 'Root Cause & Issue Explorer',
    subtitle: 'Connect multi-month recurring complaints per product via Hindsight Reflect',
  },
  decisions: {
    title: 'Product Decision Tracker',
    subtitle: 'Track company-approved changes, statuses, and actual post-release outcomes',
  },
  impact: {
    title: 'Before-and-After Impact Analysis',
    subtitle: 'Evaluate feedback shifts before vs. after release with causation guardrails',
  },
  ask: {
    title: 'Ask Insightrix AI',
    subtitle: 'Conversational intelligence combining SQLite precision & Hindsight memory',
  },
  memory: {
    title: 'Hindsight Memory Explorer',
    subtitle: 'Inspect retained bank units, test live Recall/Reflect, and audit operations',
  },
  settings: {
    title: 'Settings & System Status',
    subtitle: 'Live diagnostics across Hindsight, Groq + Ollama inference, and SQLite WAL',
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const [status, setStatus] = useState(null);
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState('CloudDesk Analytics');
  const [recProductFilter, setRecProductFilter] = useState('all');

  const [dashboardFilters, setDashboardFilters] = useState({
    product_name: 'all',
    sentiment: 'all',
    channel: 'all',
    category: 'all',
    date_from: '',
    date_to: '',
  });
  const [overview, setOverview] = useState(null);
  const [demoStatus, setDemoStatus] = useState(null);
  const [busyDemoAction, setBusyDemoAction] = useState(null);
  const [syncingGlobal, setSyncingGlobal] = useState(false);
  const [globalNotice, setGlobalNotice] = useState(null);

  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [analyzingId, setAnalyzingId] = useState(false);
  const [impactDecisionId, setImpactDecisionId] = useState(null);
  const [decisionPrefill, setDecisionPrefill] = useState(null);

  const refreshGlobal = useCallback(async () => {
    setSyncingGlobal(true);
    try {
      const [st, ov, dm, prodRes] = await Promise.all([
        api.getStatus(),
        api.getOverview(dashboardFilters),
        api.getDemoStatus(),
        api.getProducts(),
      ]);
      setStatus(st);
      setOverview(ov);
      setDemoStatus(dm);
      setProducts(prodRes.products || []);
    } catch (err) {
      setGlobalNotice({
        type: 'error',
        text: `Backend connection issue: ${err.message}. Ensure FastAPI is running on port 8000.`,
      });
    } finally {
      setSyncingGlobal(false);
    }
  }, [dashboardFilters]);

  useEffect(() => {
    refreshGlobal();
  }, [refreshGlobal]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleInspectFeedback = async (id) => {
    const cleanId = String(id || '').trim();
    if (!cleanId) return;
    if (cleanId.toUpperCase().startsWith('DEC-')) {
      handleJumpToImpact(cleanId);
      return;
    }
    try {
      const rec = await api.getFeedback(cleanId);
      setSelectedFeedback(rec);
    } catch (err) {
      if (err.status === 404) {
        try {
          const bankRes = await api.listBankMemories({ searchQuery: cleanId, limit: 3 });
          const match = (bankRes.items || []).find(
            (m) =>
              m.source_feedback_id === cleanId ||
              m.document_id === cleanId ||
              (m.text || '').includes(cleanId)
          );
          if (match) {
            setSelectedFeedback({
              _memoryOnly: true,
              id: cleanId,
              product_name: match.metadata?.product_name || 'Hindsight Memory',
              company_name: match.metadata?.company_name || 'CloudDesk Corp',
              customer_name: 'Hindsight Bank Record',
              channel: match.type || 'memory',
              created_at: match.occurred_start || match.created_at || '',
              feedback_text: match.text,
              memory_status: 'retained',
              recalled_context: [match],
            });
            return;
          }
        } catch {
          // fall through to notice
        }
      }
      setGlobalNotice({ type: 'error', text: `Could not load feedback ${cleanId}: ${err.message}` });
    }
  };

  const handleAnalyzeFeedback = async (id) => {
    setAnalyzingId(true);
    try {
      const updated = await api.analyzeFeedback(id);
      setSelectedFeedback(updated);
      await refreshGlobal();
    } catch (err) {
      setGlobalNotice({ type: 'error', text: err.message });
    } finally {
      setAnalyzingId(false);
    }
  };

  const handleCreateDecisionFromFeedback = (record) => {
    setSelectedFeedback(null);
    setDecisionPrefill({
      product_name: record.product_name && record.product_name !== 'Unassigned' ? record.product_name : 'CloudDesk Analytics',
      product_area: record.product_area || 'Dashboard & Analytics',
      title: record.topic ? `Address ${record.topic}` : `Resolve ${record.id}`,
      related_feedback_ids: record.id,
      problem_addressed: record.main_point || record.feedback_text?.slice(0, 180) || '',
      action_taken: record.suggested_action || '',
      expected_outcome: record.requested_improvement || 'Reduce recurring negative feedback in target area',
    });
    navigateTab('decisions');
  };

  const handleRunPhase1 = async () => {
    setBusyDemoAction('phase1');
    setGlobalNotice(null);
    try {
      const res = await api.runDemoPhase1(true);
      setGlobalNotice({
        type: res.hindsight_error ? 'warning' : 'success',
        text: `DEMO DATA: Loaded ${res.inserted_count} multi-product Q1 records (${res.retained_count} retained in Hindsight).${
          res.hindsight_error ? ` Note: ${res.hindsight_error}` : ''
        }`,
      });
      await refreshGlobal();
    } catch (err) {
      setGlobalNotice({ type: 'error', text: err.message });
    } finally {
      setBusyDemoAction(null);
    }
  };

  const handleRunPhase2 = async () => {
    setBusyDemoAction('phase2');
    setGlobalNotice(null);
    try {
      const res = await api.runDemoPhase2(true);
      setGlobalNotice({
        type: res.hindsight_error ? 'warning' : 'success',
        text: `DEMO DATA: Logged Decision DEC-001 (CloudDesk Analytics) and loaded ${res.inserted_count} April post-update records (${res.retained_count} retained in Hindsight).${
          res.hindsight_error ? ` Note: ${res.hindsight_error}` : ''
        }`,
      });
      await refreshGlobal();
    } catch (err) {
      setGlobalNotice({ type: 'error', text: err.message });
    } finally {
      setBusyDemoAction(null);
    }
  };

  const handleResetDemo = async () => {
    setBusyDemoAction('reset');
    setGlobalNotice(null);
    try {
      await api.resetDemo();
      setGlobalNotice({ type: 'success', text: 'Local SQLite demo tables reset.' });
      await refreshGlobal();
    } catch (err) {
      setGlobalNotice({ type: 'error', text: err.message });
    } finally {
      setBusyDemoAction(null);
    }
  };

  const navigateTab = useCallback((nextTab) => {
    setActiveTab(nextTab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleOpenProductDashboard = (productName) => {
    setSelectedProduct(productName);
    navigateTab('products');
  };

  const handleOpenRecommendations = (productName) => {
    setRecProductFilter(productName || 'all');
    navigateTab('recommendations');
  };

  const handleJumpToImpact = (decisionId) => {
    setImpactDecisionId(decisionId);
    navigateTab('impact');
  };

  const meta = TAB_META[activeTab] || {
    title: 'Insightrix AI',
    subtitle: 'Turn Customer Voices Into Product Intelligence.',
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={navigateTab}
        status={status}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar onOpenMenu={() => setMobileOpen(true)} title={meta.title} />

        <header className="sticky top-0 z-20 hidden border-b border-slate-200/80 bg-white/90 px-6 py-3 backdrop-blur-md lg:flex lg:items-center lg:justify-between lg:gap-4">
          <div key={`hdr-${activeTab}`} className="min-w-0 animate-fade-in">
            <h1 className="truncate font-display text-base font-bold tracking-tight text-slate-900">
              {meta.title}
            </h1>
            <p className="truncate text-xs text-slate-500">{meta.subtitle}</p>
          </div>

          <div className="flex shrink-0 items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs text-slate-500 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-800"
              title="Open Quick Command Switcher (Ctrl+K)"
            >
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <span className="hidden xl:inline">Quick jump or ID lookup...</span>
              <span className="xl:hidden">Quick Jump</span>
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => navigateTab('memory')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium transition-colors ${
                status?.hindsight?.connected
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-700 hover:bg-emerald-100/70'
                  : 'border-amber-200 bg-amber-50/80 text-amber-700 hover:bg-amber-100/70'
              }`}
              title="Inspect Hindsight Memory Explorer"
            >
              <Brain className="h-3.5 w-3.5" />
              Hindsight {status?.hindsight?.connected ? `v${status.hindsight.api_version || '1.3'}` : 'Offline'}
            </button>

            <button
              type="button"
              onClick={refreshGlobal}
              disabled={syncingGlobal}
              className="saas-btn-secondary px-2.5 py-1.5"
              title="Refresh live status & metrics"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingGlobal ? 'animate-spin text-indigo-600' : ''}`} />
              Sync
            </button>

            {activeTab !== 'ask' && (
              <button
                type="button"
                onClick={() => navigateTab('ask')}
                className="saas-btn-primary px-3 py-1.5"
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                Ask Insightrix
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {globalNotice && (
            <div
              className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-xs animate-fade-in ${
                globalNotice.type === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : globalNotice.type === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              <span className="flex items-center gap-2">
                {globalNotice.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                {globalNotice.text}
              </span>
              <button
                type="button"
                onClick={() => setGlobalNotice(null)}
                className="rounded p-0.5 opacity-70 hover:bg-black/5 hover:opacity-100"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div key={activeTab} className="page-transition">
            {activeTab === 'dashboard' && (
              <DashboardPage
                overview={overview}
                products={products}
                filters={dashboardFilters}
                onChangeFilters={setDashboardFilters}
                demoStatus={demoStatus}
                busyAction={busyDemoAction}
                onRunPhase1={handleRunPhase1}
                onRunPhase2={handleRunPhase2}
                onResetDemo={handleResetDemo}
                onNavigate={navigateTab}
                onOpenProductDashboard={handleOpenProductDashboard}
                onInspectFeedback={handleInspectFeedback}
              />
            )}

            {activeTab === 'products' && (
              <ProductDashboardPage
                products={products}
                selectedProduct={selectedProduct}
                onSelectProduct={setSelectedProduct}
                onInspectFeedback={handleInspectFeedback}
                onOpenImpact={handleJumpToImpact}
                onOpenRecommendations={handleOpenRecommendations}
                onOpenFeedback={() => {
                  navigateTab('feedback');
                }}
              />
            )}

            {activeTab === 'recommendations' && (
              <RecommendationsPage
                products={products}
                initialProductFilter={recProductFilter}
                onInspectFeedback={handleInspectFeedback}
                onOpenDecisionTracker={() => {
                  refreshGlobal();
                  navigateTab('decisions');
                }}
                onOpenImpact={handleJumpToImpact}
                onRefreshGlobal={refreshGlobal}
              />
            )}

            {activeTab === 'feedback' && (
              <FeedbackPage
                products={products}
                onInspectFeedback={handleInspectFeedback}
                onRefreshGlobal={refreshGlobal}
              />
            )}

            {activeTab === 'issues' && (
              <IssueExplorerPage
                products={products}
                onInspectFeedback={handleInspectFeedback}
              />
            )}

            {activeTab === 'decisions' && (
              <DecisionsPage
                products={products}
                prefillDraft={decisionPrefill}
                onClearPrefill={() => setDecisionPrefill(null)}
                onInspectFeedback={handleInspectFeedback}
                onRunImpactForDecision={handleJumpToImpact}
                onRefreshGlobal={refreshGlobal}
              />
            )}

            {activeTab === 'impact' && (
              <ImpactAnalysisPage
                products={products}
                initialDecisionId={impactDecisionId}
                onInspectFeedback={handleInspectFeedback}
                onOpenDecisionTracker={() => navigateTab('decisions')}
                onOpenRecommendations={() => navigateTab('recommendations')}
              />
            )}

            {activeTab === 'ask' && (
              <AskEchoMindPage
                products={products}
                onInspectFeedback={handleInspectFeedback}
              />
            )}

            {activeTab === 'memory' && (
              <MemoryExplorerPage
                products={products}
                onInspectFeedback={handleInspectFeedback}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsPage status={status} onRefreshStatus={refreshGlobal} />
            )}
          </div>
        </main>
      </div>

      <FeedbackDetailModal
        record={selectedFeedback}
        onClose={() => setSelectedFeedback(null)}
        onAnalyze={handleAnalyzeFeedback}
        analyzing={analyzingId}
        onCreateDecision={handleCreateDecisionFromFeedback}
      />

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        products={products}
        onSelectTab={navigateTab}
        onSelectProduct={handleOpenProductDashboard}
        onInspectId={handleInspectFeedback}
      />
    </div>
  );
}
