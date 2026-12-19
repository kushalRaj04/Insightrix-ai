import React, { useEffect, useRef, useState } from 'react';
import { Brain, Check, Copy, Send, Sparkles, Trash2, User } from 'lucide-react';
import { api } from '../api/client';
import AIProgressPanel from '../components/AIProgressPanel';
import MarkdownProse from '../components/MarkdownProse';

const SUGGESTED_QUESTIONS = [
  { tag: 'Roadmap', text: 'What should we improve in our products next, based on everything our customers have told us?' },
  { tag: 'Complaints', text: 'What are customers most unhappy about across the company?' },
  { tag: 'Cross-Product', text: 'Which product has the most recurring complaints?' },
  { tag: 'Features', text: 'What features are customers requesting most frequently?' },
  { tag: 'Backlog', text: 'What customer requirements remain unresolved?' },
  { tag: 'Impact', text: 'Did the latest product improvement reduce negative feedback?' },
];

export default function AskEchoMindPage({ products, onInspectFeedback }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [productScope, setProductScope] = useState('all');
  const [budget, setBudget] = useState('low');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const bottomRef = useRef(null);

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

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading]);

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

  const handleCopyAnswer = async (msg) => {
    try {
      await navigator.clipboard.writeText(msg.content || '');
      setCopiedMsgId(msg.id);
      setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-9rem)] flex-col gap-4 animate-fade-in">
      <div className="saas-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Brain className="h-5 w-5 text-indigo-600" />
            Ask Insightrix AI
          </h2>
          <p className="text-xs text-slate-500">
            Answers combine SQLite exact metrics with product-scoped Hindsight Recall &amp; Reflect
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={productScope}
            onChange={(e) => setProductScope(e.target.value)}
            className="saas-select"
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
            className="saas-select"
            title="Hindsight Reflect reasoning depth (lower is faster on local Ollama)"
          >
            <option value="low">Reflect Depth: Fast (Low)</option>
            <option value="mid">Reflect Depth: Balanced (Mid)</option>
            <option value="high">Reflect Depth: Deep (High)</option>
          </select>

          <button
            type="button"
            onClick={handleClear}
            className="saas-btn-secondary py-2"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q.text}
            type="button"
            onClick={() => sendQuestion(q.text)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white px-3 py-1.5 text-left text-xs font-medium text-indigo-800 shadow-xs transition-all hover:border-indigo-300 hover:bg-indigo-50 disabled:opacity-50"
          >
            <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
              {q.tag}
            </span>
            <span>{q.text}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}

      <div className="saas-card flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center py-8 text-center text-slate-400">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <Sparkles className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Ask about company-wide or product-specific customer feedback
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Pick a quick prompt above or type your own question below. Insightrix AI separates Factual
              Findings from AI Recommendations and cites exact feedback IDs.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`animate-fade-in flex items-start gap-2.5 ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.role === 'assistant' && (
                <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
                  <Brain className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-3xl rounded-2xl p-4 text-sm ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'border border-slate-200/90 bg-slate-50/90 text-slate-800'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="mb-2 flex items-center justify-between border-b border-slate-200/70 pb-1.5 text-[11px] text-slate-500">
                    <span className="font-semibold text-indigo-700">Insightrix AI Grounded Answer</span>
                    <button
                      type="button"
                      onClick={() => handleCopyAnswer(msg)}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
                    >
                      {copiedMsgId === msg.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                )}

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
                          className="id-chip"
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

              {msg.role === 'user' && (
                <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))
        )}
        {loading && (
          <AIProgressPanel
            compact
            showSkeleton={false}
            title="Insightrix AI is researching your question..."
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
        <div ref={bottomRef} />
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
          placeholder="Ask Insightrix AI (e.g. What should we improve next in CloudDesk Billing?)"
          className="saas-input flex-1 px-4 py-3 text-sm shadow-sm"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="saas-btn-primary px-5 py-3 text-sm"
        >
          <Send className="h-4 w-4" />
          Ask
        </button>
      </form>
    </div>
  );
}
