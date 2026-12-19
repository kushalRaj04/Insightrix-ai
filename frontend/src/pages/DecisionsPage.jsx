import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Edit3,
  Plus,
} from 'lucide-react';
import { api } from '../api/client';
import { MemoryBadge } from '../components/StatusBadge';

const DECISION_STATUSES = ['Proposed', 'Approved', 'In Progress', 'Completed', 'Rejected'];

const STATUS_BADGE_CLS = {
  Proposed: 'bg-slate-100 text-slate-700 ring-slate-200',
  Approved: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  'In Progress': 'bg-sky-50 text-sky-700 ring-sky-200',
  Completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export default function DecisionsPage({
  products,
  prefillDraft,
  onClearPrefill,
  onInspectFeedback,
  onRunImpactForDecision,
  onRefreshGlobal,
}) {
  const [decisions, setDecisions] = useState([]);
  const [productFilter, setProductFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showForm, setShowForm] = useState(true);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({ actual_outcome: '', implementation_notes: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  const productOptions =
    products && products.length > 0
      ? products.map((p) => p.name)
      : ['CloudDesk Analytics', 'CloudDesk Helpdesk', 'CloudDesk Billing', 'CloudDesk Mobile'];

  const [form, setForm] = useState({
    company_name: 'CloudDesk Corp',
    product_name: 'CloudDesk Analytics',
    title: '',
    decision_date: new Date().toISOString().slice(0, 10),
    product_area: 'Dashboard & Analytics',
    related_feedback_ids: '',
    problem_addressed: '',
    action_taken: '',
    expected_outcome: '',
    implementation_notes: '',
    status: 'Approved',
  });

  useEffect(() => {
    if (!prefillDraft) return;
    setShowForm(true);
    setForm((prev) => ({
      ...prev,
      ...prefillDraft,
    }));
    setBanner({
      type: 'success',
      text: `Pre-filled decision draft from feedback ${prefillDraft.related_feedback_ids}. Review and save to SQLite & Hindsight.`,
    });
    if (onClearPrefill) onClearPrefill();
  }, [prefillDraft, onClearPrefill]);

  const loadDecisions = async () => {
    setLoading(true);
    try {
      const res = await api.listDecisions({ product_name: productFilter });
      setDecisions(res.items || []);
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDecisions();
  }, [productFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setBanner(null);
    try {
      const ids = form.related_feedback_ids
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const created = await api.createDecision({
        ...form,
        related_feedback_ids: ids,
      });
      setForm((prev) => ({
        ...prev,
        title: '',
        related_feedback_ids: '',
        problem_addressed: '',
        action_taken: '',
        expected_outcome: '',
        implementation_notes: '',
      }));
      setBanner({
        type: 'success',
        text: `Decision ${created.id} (${created.product_name}) saved (Hindsight: ${created.memory_status}).`,
      });
      await loadDecisions();
      if (onRefreshGlobal) onRefreshGlobal();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (decId, newStatus) => {
    try {
      await api.updateDecision(decId, { status: newStatus });
      await loadDecisions();
      if (onRefreshGlobal) onRefreshGlobal();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    }
  };

  const handleSaveOutcome = async (decId) => {
    setSavingEdit(true);
    try {
      await api.updateDecision(decId, editDraft);
      setEditingId(null);
      setBanner({ type: 'success', text: `Updated outcome & notes for ${decId}.` });
      await loadDecisions();
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setSavingEdit(false);
    }
  };

  const completedCount = decisions.filter((d) => d.status === 'Completed').length;
  const activeCount = decisions.filter((d) => ['Approved', 'In Progress'].includes(d.status)).length;
  const retainedCount = decisions.filter((d) => d.memory_status === 'retained').length;

  return (
    <div className="space-y-6 animate-fade-in">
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

      {/* Decision Lifecycle Summary + Form Toggle */}
      <div className="saas-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ClipboardList className="h-5 w-5 text-indigo-600" />
              Product Decision Tracker
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Company-approved changes persisted in SQLite and retained inside Hindsight for longitudinal Impact Analysis.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="saas-select"
            >
              <option value="all">All Products</option>
              {productOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="saas-btn-primary"
            >
              <Plus className="h-3.5 w-3.5" />
              New Decision
              {showForm ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
            <div className="text-[11px] font-medium text-slate-500">Total Decisions</div>
            <div className="tabular-nums mt-0.5 text-lg font-bold text-slate-900">{decisions.length}</div>
          </div>
          <div className="rounded-xl bg-sky-50/70 p-3 ring-1 ring-sky-100">
            <div className="text-[11px] font-medium text-sky-700">Approved / Active</div>
            <div className="tabular-nums mt-0.5 text-lg font-bold text-sky-700">{activeCount}</div>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-3 ring-1 ring-emerald-100">
            <div className="text-[11px] font-medium text-emerald-700">Completed</div>
            <div className="tabular-nums mt-0.5 text-lg font-bold text-emerald-700">{completedCount}</div>
          </div>
          <div className="rounded-xl bg-indigo-50/70 p-3 ring-1 ring-indigo-100">
            <div className="text-[11px] font-medium text-indigo-700">Hindsight Retained</div>
            <div className="tabular-nums mt-0.5 text-lg font-bold text-indigo-700">
              {retainedCount}/{decisions.length}
            </div>
          </div>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="saas-card p-5 animate-fade-in"
        >
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Plus className="h-4 w-4 text-indigo-600" />
            Record Product Improvement Decision
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Decision Title
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Optimize Analytics Query Engine & Virtualize Charts"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="saas-input w-full"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Decision / Ship Date
              </label>
              <input
                type="date"
                required
                value={form.decision_date}
                onChange={(e) => setForm({ ...form, decision_date: e.target.value })}
                className="saas-input w-full"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Product</label>
              <select
                value={form.product_name}
                onChange={(e) => setForm({ ...form, product_name: e.target.value })}
                className="saas-select w-full"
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
                Product Area
              </label>
              <select
                value={form.product_area}
                onChange={(e) => setForm({ ...form, product_area: e.target.value })}
                className="saas-select w-full"
              >
                <option>Dashboard &amp; Analytics</option>
                <option>Reporting &amp; Exports</option>
                <option>Ticketing &amp; Inbox</option>
                <option>Automations</option>
                <option>Integrations &amp; API</option>
                <option>Billing &amp; Account</option>
                <option>Mobile App</option>
                <option>Authentication &amp; SSO</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="saas-select w-full"
              >
                {DECISION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Linked Feedback IDs (comma-separated)
              </label>
              <input
                type="text"
                placeholder="e.g. CD-0001, CD-0014"
                value={form.related_feedback_ids}
                onChange={(e) => setForm({ ...form, related_feedback_ids: e.target.value })}
                className="saas-input w-full"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Implementation Notes (optional)
              </label>
              <input
                type="text"
                placeholder="Rollout details or engineering notes"
                value={form.implementation_notes}
                onChange={(e) => setForm({ ...form, implementation_notes: e.target.value })}
                className="saas-input w-full"
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Problem Addressed
              </label>
              <textarea
                rows={2}
                required
                placeholder="Customer pain point being fixed..."
                value={form.problem_addressed}
                onChange={(e) => setForm({ ...form, problem_addressed: e.target.value })}
                className="saas-input w-full p-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Action Taken
              </label>
              <textarea
                rows={2}
                required
                placeholder="Engineering or product change..."
                value={form.action_taken}
                onChange={(e) => setForm({ ...form, action_taken: e.target.value })}
                className="saas-input w-full p-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Expected Customer Outcome
              </label>
              <textarea
                rows={2}
                required
                placeholder="Target improvement in customer feedback..."
                value={form.expected_outcome}
                onChange={(e) => setForm({ ...form, expected_outcome: e.target.value })}
                className="saas-input w-full p-2.5"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="saas-btn-primary"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              {submitting ? 'Saving & Retaining...' : 'Save Decision to SQLite & Hindsight'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {loading ? (
          <div className="saas-card p-8 text-center text-xs text-slate-500">
            Loading tracked decisions...
          </div>
        ) : decisions.length === 0 ? (
          <div className="saas-card border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
            No decisions logged yet.
          </div>
        ) : (
          decisions.map((dec) => {
            const isEditing = editingId === dec.id;
            return (
              <div
                key={dec.id}
                className="saas-card-hover p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="id-chip">{dec.id}</span>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {dec.product_name || 'CloudDesk Analytics'}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {dec.product_area}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          STATUS_BADGE_CLS[dec.status] || STATUS_BADGE_CLS.Proposed
                        }`}
                      >
                        {dec.status}
                      </span>
                      {dec.recommendation_id && (
                        <span className="rounded bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
                          From {dec.recommendation_id}
                        </span>
                      )}
                      <span className="font-mono text-xs text-slate-500">Date: {dec.decision_date}</span>
                      <MemoryBadge status={dec.memory_status} />
                    </div>
                    <h4 className="mt-2 text-base font-bold text-slate-900">{dec.title}</h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={dec.status}
                      onChange={(e) => handleStatusChange(dec.id, e.target.value)}
                      className="saas-select py-1.5"
                    >
                      {DECISION_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          setEditingId(null);
                        } else {
                          setEditingId(dec.id);
                          setEditDraft({
                            actual_outcome: dec.actual_outcome || '',
                            implementation_notes: dec.implementation_notes || '',
                          });
                        }
                      }}
                      className="saas-btn-secondary py-1.5"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {isEditing ? 'Cancel' : 'Edit Outcome'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRunImpactForDecision(dec.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
                    >
                      Before/After Impact
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 text-xs">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          Actual Outcome Observed
                        </label>
                        <input
                          type="text"
                          value={editDraft.actual_outcome}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, actual_outcome: e.target.value })
                          }
                          placeholder="e.g. Slow-dashboard complaints dropped in April"
                          className="saas-input w-full"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-slate-700">
                          Implementation Notes
                        </label>
                        <input
                          type="text"
                          value={editDraft.implementation_notes}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, implementation_notes: e.target.value })
                          }
                          placeholder="Release notes, metrics, or unresolved edge cases"
                          className="saas-input w-full"
                        />
                      </div>
                    </div>
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => handleSaveOutcome(dec.id)}
                        className="saas-btn-primary py-1.5"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {savingEdit ? 'Saving...' : 'Save Outcome'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-3.5">
                    <div className="font-semibold text-slate-700">Problem Addressed</div>
                    <p className="mt-1 leading-relaxed text-slate-800">{dec.problem_addressed}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-3.5">
                    <div className="font-semibold text-slate-700">Action Taken</div>
                    <p className="mt-1 leading-relaxed text-slate-800">{dec.action_taken}</p>
                    {dec.implementation_notes && (
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Notes: {dec.implementation_notes}
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-3.5">
                    <div className="font-semibold text-slate-700">Expected vs Actual Outcome</div>
                    <p className="mt-1 leading-relaxed text-slate-800">{dec.expected_outcome}</p>
                    {dec.actual_outcome && (
                      <p className="mt-1.5 font-medium text-emerald-700">
                        Actual: {dec.actual_outcome}
                      </p>
                    )}
                  </div>
                </div>

                {dec.related_feedback_ids?.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-medium text-slate-500">Linked Feedback:</span>
                    {dec.related_feedback_ids.map((fid) => (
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
            );
          })
        )}
      </div>
    </div>
  );
}
