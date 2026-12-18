import React, { useCallback, useEffect, useState } from 'react';
import { Brain, MessageSquareText, RefreshCw } from 'lucide-react';
import { api } from './api/client';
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

const TAB_TITLES = {
  dashboard: 'Company-Wide Intelligence Dashboard',
  products: 'Individual Product Dashboards',
  recommendations: 'AI Product Improvement Roadmap',
  feedback: 'Multi-Product Feedback Explorer',
  issues: 'Root Cause & Issue Explorer',
  decisions: 'Product Decision Tracker',
  impact: 'Before-and-After Impact Analysis',
  ask: 'Ask EchoMind AI',
  memory: 'Hindsight Memory Explorer',
  settings: 'Settings & System Status',
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);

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
  const [globalNotice, setGlobalNotice] = useState(null);

  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [analyzingId, setAnalyzingId] = useState(false);
  const [impactDecisionId, setImpactDecisionId] = useState(null);

  const refreshGlobal = useCallback(async () => {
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
    }
  }, [dashboardFilters]);

  useEffect(() => {
    refreshGlobal();
  }, [refreshGlobal]);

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

  const handleOpenProductDashboard = (productName) => {
    setSelectedProduct(productName);
    setActiveTab('products');
  };

  const handleOpenRecommendations = (productName) => {
    setRecProductFilter(productName || 'all');
    setActiveTab('recommendations');
  };

  const handleJumpToImpact = (decisionId) => {
    setImpactDecisionId(decisionId);
    setActiveTab('impact');
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        status={status}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar
          onOpenMenu={() => setMobileOpen(true)}
          title={TAB_TITLES[activeTab] || 'EchoMind AI'}
        />

        <header className="sticky top-0 z-20 hidden border-b border-slate-200/80 bg-white/95 px-6 py-3.5 backdrop-blur-sm lg:flex lg:items-center lg:justify-between">
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900">
              {TAB_TITLES[activeTab] || 'EchoMind AI'}
            </h1>
            <p className="text-xs text-slate-500">
              Feedback-to-Impact Memory Loop • Hindsight + SQLite Grounded Intelligence
            </p>
          </div>
          <div className="flex items-center gap-2.5 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
                status?.hindsight?.connected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              <Brain className="h-3.5 w-3.5" />
              Hindsight {status?.hindsight?.connected ? `v${status.hindsight.api_version || '1.3'}` : 'Offline'}
            </span>

            <button
              type="button"
              onClick={refreshGlobal}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
              title="Refresh live status & metrics"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync
            </button>

            {activeTab !== 'ask' && (
              <button
                type="button"
                onClick={() => setActiveTab('ask')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                <MessageSquareText className="h-3.5 w-3.5" />
                Ask EchoMind
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {globalNotice && (
            <div
              className={`mb-5 flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
                globalNotice.type === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : globalNotice.type === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              <span>{globalNotice.text}</span>
              <button
                type="button"
                onClick={() => setGlobalNotice(null)}
                className="ml-4 font-bold opacity-70 hover:opacity-100"
              >
                &times;
              </button>
            </div>
          )}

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
              onNavigate={setActiveTab}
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
            />
          )}

          {activeTab === 'recommendations' && (
            <RecommendationsPage
              products={products}
              initialProductFilter={recProductFilter}
              onInspectFeedback={handleInspectFeedback}
              onOpenDecisionTracker={() => {
                refreshGlobal();
                setActiveTab('decisions');
              }}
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
              onOpenDecisionTracker={() => setActiveTab('decisions')}
              onOpenRecommendations={() => setActiveTab('recommendations')}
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
        </main>
      </div>

      <FeedbackDetailModal
        record={selectedFeedback}
        onClose={() => setSelectedFeedback(null)}
        onAnalyze={handleAnalyzeFeedback}
        analyzing={analyzingId}
      />
    </div>
  );
}
