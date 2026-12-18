import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../api/client';
import AIProgressPanel from '../components/AIProgressPanel';
import { MemoryBadge, PriorityBadge, SentimentBadge } from '../components/StatusBadge';

const PAGE_SIZE = 25;

export default function FeedbackPage({ products, onInspectFeedback, onRefreshGlobal }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState(null);

  const [filters, setFilters] = useState({
    search: '',
    product_name: 'all',
    sentiment: 'all',
    feedback_type: 'all',
    channel: 'all',
    memory_status: 'all',
  });

  const [form, setForm] = useState({
    company_name: 'CloudDesk Corp',
    product_name: 'CloudDesk Analytics',
    customer_name: '',
    company: '',
    channel: 'support_ticket',
    rating: 2,
    created_at: new Date().toISOString().slice(0, 10),
    feedback_text: '',
    run_ai: true,
  });
  const [submitting, setSubmitting] = useState(false);

  const [csvFile, setCsvFile] = useState(null);
  const [csvDefaultProduct, setCsvDefaultProduct] = useState('Unassigned');
  const [csvMaxAiRows, setCsvMaxAiRows] = useState(10);
  const [uploading, setUploading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const fetchList = async (targetPage = page) => {
    setLoading(true);
    try {
      const res = await api.listFeedback({
        ...filters,
        limit: PAGE_SIZE,
        offset: targetPage * PAGE_SIZE,
      });
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(0);
    fetchList(0);
  }, [
    filters.product_name,
    filters.sentiment,
    filters.feedback_type,
    filters.channel,
    filters.memory_status,
  ]);

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!form.feedback_text.trim()) return;
    setSubmitting(true);
    setBanner(null);
    try {
      const created = await api.createFeedback({
        ...form,
        rating: form.rating ? Number(form.rating) : null,
      });
      setForm((prev) => ({ ...prev, customer_name: '', company: '', feedback_text: '' }));
      setBanner({
        type: 'success',
        text: `Feedback ${created.id} (${created.product_name}) saved (${created.analysis_status} analysis, Hindsight: ${created.memory_status}).`,
      });
      await fetchList(0);
      setPage(0);
      onRefreshGlobal();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCsvUpload = async (e) => {
    e.preventDefault();
    if (!csvFile) return;
    setUploading(true);
    setBanner(null);
    try {
      const res = await api.uploadCsv(csvFile, {
        companyName: 'CloudDesk Corp',
        productName: csvDefaultProduct,
        runAi: csvMaxAiRows > 0,
        retainMemory: true,
        maxAiRows: csvMaxAiRows,
      });
      setCsvFile(null);
      setBanner({
        type: 'success',
        text: `CSV processed: ${res.inserted_count} inserted, ${res.duplicate_count} duplicates skipped, ${res.retained_count} retained in Hindsight.`,
      });
      await fetchList(0);
      setPage(0);
      onRefreshGlobal();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handleSyncPending = async () => {
    setSyncing(true);
    setBanner(null);
    try {
      const res = await api.syncPending(30);
      setBanner({
        type: res.errors?.length ? 'warning' : 'success',
        text: `Synced ${res.attempted} pending records: ${res.analysis_completed} analyzed, ${res.hindsight_retained} retained in Hindsight.${
          res.errors?.length ? ` (${res.errors[0]})` : ''
        }`,
      });
      await fetchList(page);
      onRefreshGlobal();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSyncing(false);
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    try {
      await api.deleteFeedback(id);
      await fetchList(page);
      onRefreshGlobal();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const productOptions =
    products && products.length > 0
      ? products.map((p) => p.name)
      : [
          'CloudDesk Analytics',
          'CloudDesk Helpdesk',
          'CloudDesk Billing',
          'CloudDesk Mobile',
          'Unassigned',
        ];

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : banner.type === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleManualSubmit}
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm lg:col-span-2"
        >
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-indigo-600" />
            Submit Customer Feedback (Product-Isolated Recall &rarr; Classify &rarr; Retain)
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Company</label>
              <input
                type="text"
                placeholder="CloudDesk Corp"
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Product</label>
              <select
                value={form.product_name}
                onChange={(e) => setForm({ ...form, product_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              >
                {productOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Source Channel
              </label>
              <select
                value={form.channel}
                onChange={(e) => setForm({ ...form, channel: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="support_ticket">Support Ticket</option>
                <option value="review">Product Review</option>
                <option value="feature_request">Feature Request</option>
                <option value="complaint">Complaint</option>
                <option value="survey">Survey</option>
                <option value="email">Email</option>
                <option value="social">Social</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Customer Name
              </label>
              <input
                type="text"
                placeholder="e.g. Jordan Lee"
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Customer Org
              </label>
              <input
                type="text"
                placeholder="e.g. Acme Logistics"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Rating (1–5)
              </label>
              <select
                value={form.rating}
                onChange={(e) => setForm({ ...form, rating: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="5">5 / 5 — Very Satisfied</option>
                <option value="4">4 / 5 — Satisfied</option>
                <option value="3">3 / 5 — Neutral</option>
                <option value="2">2 / 5 — Dissatisfied</option>
                <option value="1">1 / 5 — Critical Issue</option>
              </select>
            </div>
          </div>

          <div className="mt-3">
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Customer Feedback Text
            </label>
            <textarea
              rows={3}
              required
              placeholder="Paste customer review, complaint, requirement, or feature request..."
              value={form.feedback_text}
              onChange={(e) => setForm({ ...form, feedback_text: e.target.value })}
              className="w-full rounded-lg border border-slate-300 p-3 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <label className="flex items-center gap-1.5">
                <span className="font-medium">Date:</span>
                <input
                  type="date"
                  value={form.created_at}
                  onChange={(e) => setForm({ ...form, created_at: e.target.value })}
                  className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                />
              </label>
              <label className="flex items-center gap-1.5 font-medium">
                <input
                  type="checkbox"
                  checked={form.run_ai}
                  onChange={(e) => setForm({ ...form, run_ai: e.target.checked })}
                />
                Classify with AI &amp; Retain in Hindsight
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {submitting ? 'Processing...' : 'Submit Feedback'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handleCsvUpload}
          className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm"
        >
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Bulk CSV Upload
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Reads <code>product_name</code> column or assigns fallback. Deduplicates via SHA-256
              hash.
            </p>
            <div className="mt-3 space-y-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Fallback Product
                </label>
                <select
                  value={csvDefaultProduct}
                  onChange={(e) => setCsvDefaultProduct(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {productOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  AI Classification Budget
                </label>
                <select
                  value={csvMaxAiRows}
                  onChange={(e) => setCsvMaxAiRows(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value={10}>First 10 rows (Fast default)</option>
                  <option value={5}>First 5 rows (Ultra-fast)</option>
                  <option value={25}>First 25 rows (Thorough)</option>
                  <option value={0}>Heuristic only (Sync AI later)</option>
                </select>
              </div>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
              />
            </div>
            {(uploading || syncing) && (
              <div className="mt-3">
                <AIProgressPanel
                  compact
                  showSkeleton={false}
                  title={uploading ? 'Processing CSV & Retaining Memories...' : 'Syncing Pending Records...'}
                  subtitle="Classifying feedback concurrently and batch-retaining in Hindsight"
                  stages={[
                    { label: 'CSV validation', detail: 'Hashing & deduplicating rows' },
                    { label: 'AI classification', detail: 'Sentiment, topic, root cause' },
                    { label: 'Batch Hindsight Retain', detail: 'Storing product memories' },
                    { label: 'Refreshing table', detail: 'Updating counts & badges' },
                  ]}
                />
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-2">
            <button
              type="submit"
              disabled={!csvFile || uploading}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Uploading & Retaining...' : 'Upload & Process CSV'}
            </button>
            <button
              type="button"
              onClick={handleSyncPending}
              disabled={syncing}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing Pending...' : 'Sync Pending Records to Hindsight'}
            </button>
          </div>
        </form>
      </div>

      {/* Filter Bar & Table */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-slate-900">
              Feedback Records ({total})
            </div>
            <div className="text-[11px] text-slate-500">
              Click any row to inspect classification details and recalled Hindsight memories
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search ID, topic, text..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setPage(0);
                    fetchList(0);
                  }
                }}
                className="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs"
              />
            </div>

            <select
              value={filters.product_name}
              onChange={(e) => setFilters({ ...filters, product_name: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Products</option>
              {productOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={filters.feedback_type}
              onChange={(e) => setFilters({ ...filters, feedback_type: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Types</option>
              <option value="Complaint">Complaint</option>
              <option value="Feature Request">Feature Request</option>
              <option value="Requirement">Requirement</option>
              <option value="Suggestion">Suggestion</option>
              <option value="Praise">Praise</option>
            </select>

            <select
              value={filters.sentiment}
              onChange={(e) => setFilters({ ...filters, sentiment: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Sentiments</option>
              <option value="negative">Negative</option>
              <option value="positive">Positive</option>
              <option value="neutral">Neutral</option>
            </select>

            <select
              value={filters.memory_status}
              onChange={(e) => setFilters({ ...filters, memory_status: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">All Memory Status</option>
              <option value="retained">Retained</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setPage(0);
                fetchList(0);
              }}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Apply
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Product</th>
                <th className="py-2 pr-3">Type &amp; Topic</th>
                <th className="py-2 pr-3">Sentiment</th>
                <th className="py-2 pr-3">Severity</th>
                <th className="py-2 pr-3">Memory</th>
                <th className="py-2 pr-3">Feedback</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Loading feedback records...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    No matching feedback records found.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => onInspectFeedback(row.id)}
                    className="cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td className="whitespace-nowrap py-2.5 pr-3 font-mono font-semibold text-indigo-600">
                      {row.id}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-slate-500">
                      {row.created_at?.slice(0, 10)}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 font-medium text-slate-800">
                      {row.product_name || 'Unassigned'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-800">
                        {row.feedback_type || 'Feedback'}
                      </div>
                      <div className="text-[11px] text-slate-500">{row.topic || 'Pending'}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <SentimentBadge sentiment={row.sentiment} />
                    </td>
                    <td className="py-2.5 pr-3">
                      <PriorityBadge priority={row.severity || row.priority} />
                    </td>
                    <td className="py-2.5 pr-3">
                      <MemoryBadge status={row.memory_status} />
                    </td>
                    <td className="max-w-xs truncate py-2.5 pr-3 text-slate-700" title={row.feedback_text}>
                      {row.feedback_text}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, row.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete record"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {total > PAGE_SIZE && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Showing <strong>{page * PAGE_SIZE + 1}</strong>–
              <strong>{Math.min((page + 1) * PAGE_SIZE, total)}</strong> of <strong>{total}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page === 0 || loading}
                onClick={() => {
                  const next = Math.max(0, page - 1);
                  setPage(next);
                  fetchList(next);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <span className="font-mono text-[11px]">
                Page {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages || loading}
                onClick={() => {
                  const next = page + 1;
                  setPage(next);
                  fetchList(next);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
