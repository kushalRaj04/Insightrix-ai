import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, ClipboardList, Edit3, Plus } from 'lucide-react';
import { api } from '../api/client';
import { MemoryBadge } from '../components/StatusBadge';

const DECISION_STATUSES = ['Proposed', 'Approved', 'In Progress', 'Completed', 'Rejected'];

export default function DecisionsPage({
  products,
  onInspectFeedback,
  onRunImpactForDecision,
  onRefreshGlobal,
}) {
  const [decisions, setDecisions] = useState([]);
  const [productFilter, setProductFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);
  const [submitting, setSubmitting] = useState(false);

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

  return (
    <div className="space-y-6">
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

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm"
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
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
              Product Area
            </label>
            <select
              value={form.product_area}
              onChange={(e) => setForm({ ...form, product_area: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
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
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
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
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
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
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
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
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            <ClipboardList className="h-3.5 w-3.5" />
            {submitting ? 'Saving & Retaining...' : 'Save Decision to SQLite & Hindsight'}
          </button>
        </div>
      </form>

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800">Decision History ({decisions.length})</h3>
        <select
          value={productFilter}
          onChange={(e) => setProductFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
        >
          <option value="all">All Products</option>
          {productOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            Loading tracked decisions...
          </div>
        ) : decisions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
            No decisions logged yet.
          </div>
        ) : (
          decisions.map((dec) => {
            const isEditing = editingId === dec.id;
            return (
              <div
                key={dec.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-indigo-600">{dec.id}</span>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {dec.product_name || 'CloudDesk Analytics'}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {dec.product_area}
                      </span>
                      {dec.recommendation_id && (
                        <span className="rounded bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
                          From {dec.recommendation_id}
                        </span>
                      )}
                      <span className="text-xs text-slate-500">Date: {dec.decision_date}</span>
                      <MemoryBadge status={dec.memory_status} />
                    </div>
                    <h4 className="mt-1.5 text-base font-bold text-slate-900">{dec.title}</h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={dec.status}
                      onChange={(e) => handleStatusChange(dec.id, e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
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
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {isEditing ? 'Cancel' : 'Edit Outcome'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRunImpactForDecision(dec.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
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
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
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
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                        />
                      </div>
                    </div>
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => handleSaveOutcome(dec.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {savingEdit ? 'Saving...' : 'Save Outcome'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <div className="font-semibold text-slate-700">Problem Addressed</div>
                    <p className="mt-1 text-slate-800">{dec.problem_addressed}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <div className="font-semibold text-slate-700">Action Taken</div>
                    <p className="mt-1 text-slate-800">{dec.action_taken}</p>
                    {dec.implementation_notes && (
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Notes: {dec.implementation_notes}
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <div className="font-semibold text-slate-700">Expected vs Actual Outcome</div>
                    <p className="mt-1 text-slate-800">{dec.expected_outcome}</p>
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
                        className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-indigo-700 ring-1 ring-indigo-100 hover:bg-indigo-100"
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
