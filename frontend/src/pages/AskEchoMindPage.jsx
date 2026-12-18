import React, { useEffect, useState } from 'react';
import { Brain, Send, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import AIProgressPanel from '../components/AIProgressPanel';
import MarkdownProse from '../components/MarkdownProse';

const SUGGESTED_QUESTIONS = [
  'What should we improve in our products next, based on everything our customers have told us?',
  'What are customers most unhappy about across the company?',
  'Which product has the most recurring complaints?',
  'What features are customers requesting most frequently?',
  'What customer requirements remain unresolved?',
  'Did the latest product improvement reduce negative feedback?',
];

export default function AskEchoMindPage({ products, onInspectFeedback }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [productScope, setProductScope] = useState('all');
  const [budget, setBudget] = useState('low');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadHistory = async () => {
    try {
      const res = await api.getChatHistory('default', productScope);
      setMessages(res.messages || []);
    } catch {
      // ignore initial history load error
    }
  };

  useEffect(() => {
    loadHistory();
  }, [productScope]);

  const sendQuestion = async (questionText) => {
    const q = (questionText ?? input).trim();
    if (!q || loading) return;
    setError(null);
    setInput('');

    const tmpId = `tmp-${Date.now()}`;
    const optimisticUser = {
      id: tmpId,
      role: 'user',
      content: q,
      cited_feedback_ids: [],
      recalled_memories: [],
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setLoading(true);

    try {
      const res = await api.askEchoMind(q, {
        sessionId: 'default',
        companyName: 'CloudDesk Corp',
        productName: productScope,
        budget,
      });
      const assistantMsg = {
        id: `ans-${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        reflection_text: res.reflection_text,
        cited_feedback_ids: res.cited_feedback_ids || [],
        recalled_memories: res.recalled_memories || [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tmpId));
      setInput(q);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    try {
      await api.clearChatHistory('default');
      setMessages([]);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-9rem)] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Brain className="h-5 w-5 text-indigo-600" />
            Ask EchoMind AI
          </h2>
          <p className="text-xs text-slate-500">
            Answers combine SQLite exact metrics with product-scoped Hindsight Recall &amp; Reflect
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={productScope}
            onChange={(e) => setProductScope(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
            title="Filter Hindsight & SQLite context to a product"
          >
            <option value="all">Company-Wide (All Products)</option>
            {(products || []).map((p) => (
              <option key={p.name} value={p.name}>
                Product: {p.name}
              </option>
            ))}
          </select>

          <select
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            title="Hindsight Reflect reasoning depth (lower is faster on local Ollama)"
          >
            <option value="low">Reflect Depth: Fast (Low)</option>
            <option value="mid">Reflect Depth: Balanced (Mid)</option>
            <option value="high">Reflect Depth: Deep (High)</option>
          </select>

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => sendQuestion(q)}
            disabled={loading}
            className="rounded-full border border-indigo-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-indigo-700 shadow-sm transition-colors hover:bg-indigo-50 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}

      <div className="flex-1 space-y-4 overflow-y-auto rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
        {messages.length === 0 ? (
          <div className="flex min-h-[220px] flex-col items-center justify-center py-8 text-center text-slate-400">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Sparkles className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Ask about company-wide or product-specific customer feedback
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Pick a quick prompt above or type your own question below. EchoMind separates Factual
              Findings from AI Recommendations and cites exact feedback IDs.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-3xl rounded-2xl p-4 text-sm ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-slate-50/90 text-slate-800'
                }`}
              >
                {msg.role === 'user' ? (
                  <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                ) : (
                  <MarkdownProse text={msg.content} onInspectFeedback={onInspectFeedback} />
                )}

                {msg.role === 'assistant' && msg.cited_feedback_ids?.length > 0 && (
                  <div className="mt-3 border-t border-slate-200 pt-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Cited Feedback Evidence
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {msg.cited_feedback_ids.map((fid) => (
                        <button
                          key={fid}
                          type="button"
                          onClick={() => onInspectFeedback(fid)}
                          className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-semibold text-indigo-600 shadow-sm ring-1 ring-indigo-100 hover:bg-indigo-50"
                        >
                          {fid}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {msg.role === 'assistant' && msg.recalled_memories?.length > 0 && (
                  <details className="mt-2.5 text-xs text-slate-600">
                    <summary className="cursor-pointer font-semibold text-indigo-700">
                      View {msg.recalled_memories.length} Recalled Hindsight Memories
                    </summary>
                    <div className="mt-2 space-y-1.5">
                      {msg.recalled_memories.map((mem, i) => (
                        <div key={i} className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200">
                          <span className="font-mono font-semibold text-indigo-600">
                            {mem.source_feedback_id || mem.document_id || 'Memory'}
                          </span>{' '}
                          <span className="text-slate-400">({mem.type})</span>: {mem.text}
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </div>
          ))
        )}
        {loading && (
          <AIProgressPanel
            compact
            showSkeleton={false}
            title="EchoMind AI is researching your question..."
            subtitle={`Scope: ${
              productScope === 'all' ? 'Company-Wide' : productScope
            } • Depth: ${budget}`}
            stages={[
              { label: 'Hindsight Recall', detail: 'Searching relevant customer memories' },
              { label: 'Hindsight Reflect', detail: 'Connecting historical patterns' },
              { label: 'SQLite verification', detail: 'Checking exact feedback counts' },
              { label: 'Drafting answer', detail: 'Separating facts from recommendations' },
            ]}
          />
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion();
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask EchoMind AI (e.g. What should we improve next in CloudDesk Billing?)"
          className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm shadow-sm focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          Ask
        </button>
      </form>
    </div>
  );
}
