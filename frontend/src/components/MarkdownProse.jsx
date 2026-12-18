import React from 'react';

const ID_PATTERN = /\b((?:CD|FB|DEMO|LIVE|PERSIST|DEC|T)-\d{2,6}|CSV-[A-Z0-9-]+)\b/g;

function renderInlineTokens(text, onInspectFeedback, keyPrefix) {
  if (!text) return null;
  // Split on bold (**...**), inline code (`...`), or Feedback/Decision IDs
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\b(?:CD|FB|DEMO|LIVE|PERSIST|DEC|T)-\d{2,6}\b|\bCSV-[A-Z0-9-]+\b)/g;
  const parts = String(text).split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    const key = `${keyPrefix}-${idx}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-slate-900">
          {renderInlineTokens(part.slice(2, -2), onInspectFeedback, `${key}-b`)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[11px] text-slate-800"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (onInspectFeedback && ID_PATTERN.test(part)) {
      ID_PATTERN.lastIndex = 0;
      return (
        <button
          key={key}
          type="button"
          onClick={() => onInspectFeedback(part)}
          className="mx-0.5 inline-flex items-center rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200/80 hover:bg-indigo-100"
          title={`Inspect ${part}`}
        >
          {part}
        </button>
      );
    }
    ID_PATTERN.lastIndex = 0;
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

export default function MarkdownProse({ text, onInspectFeedback, className = '' }) {
  if (!text) return null;

  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let listBuffer = [];
  let listType = null;
  let tableBuffer = [];

  const flushTable = (keyBase) => {
    if (!tableBuffer.length) return;
    const parseRow = (row) =>
      row
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());

    const rows = tableBuffer.map(parseRow);
    const hasSeparator = rows.length >= 2 && rows[1].every((c) => /^[-:]+$/.test(c));
    const header = hasSeparator ? rows[0] : null;
    const bodyRows = hasSeparator ? rows.slice(2) : rows;

    blocks.push(
      <div key={`tbl-${keyBase}`} className="my-2 overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          {header && (
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                {header.map((h, ci) => (
                  <th key={ci} className="px-3 py-2">
                    {renderInlineTokens(h, onInspectFeedback, `th-${keyBase}-${ci}`)}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody className="divide-y divide-slate-100">
            {bodyRows.map((cols, ri) => (
              <tr key={ri} className="hover:bg-slate-50/70">
                {cols.map((cell, ci) => (
                  <td key={ci} className="px-3 py-2 text-slate-700">
                    {renderInlineTokens(cell, onInspectFeedback, `td-${keyBase}-${ri}-${ci}`)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    tableBuffer = [];
  };

  const flushList = (keyBase) => {
    if (!listBuffer.length) return;
    if (listType === 'ol') {
      blocks.push(
        <ol key={`ol-${keyBase}`} className="list-decimal space-y-1.5 pl-5 text-slate-700">
          {listBuffer.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {renderInlineTokens(item, onInspectFeedback, `li-${keyBase}-${i}`)}
            </li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${keyBase}`} className="list-disc space-y-1.5 pl-5 text-slate-700">
          {listBuffer.map((item, i) => (
            <li key={i} className="leading-relaxed">
              {renderInlineTokens(item, onInspectFeedback, `li-${keyBase}-${i}`)}
            </li>
          ))}
        </ul>
      );
    }
    listBuffer = [];
    listType = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      flushTable(idx);
      return;
    }

    if (line.startsWith('|') && line.includes('|', 1)) {
      flushList(idx);
      tableBuffer.push(line);
      return;
    }
    flushTable(idx);

    const hMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (hMatch) {
      flushList(idx);
      const level = hMatch[1].length;
      const headingText = hMatch[2];
      const cls =
        level <= 2
          ? 'mt-3 text-sm font-bold text-slate-900 first:mt-0'
          : 'mt-2.5 text-xs font-bold uppercase tracking-wide text-indigo-800 first:mt-0';
      blocks.push(
        <div key={`h-${idx}`} className={cls}>
          {renderInlineTokens(headingText, onInspectFeedback, `h-${idx}`)}
        </div>
      );
      return;
    }

    const ulMatch = line.match(/^[-*•]\s+(.*)$/);
    if (ulMatch) {
      if (listType === 'ol') flushList(idx);
      listType = 'ul';
      listBuffer.push(ulMatch[1]);
      return;
    }

    const olMatch = line.match(/^\d+[.)]\s+(.*)$/);
    if (olMatch) {
      if (listType === 'ul') flushList(idx);
      listType = 'ol';
      listBuffer.push(olMatch[1]);
      return;
    }

    flushList(idx);
    blocks.push(
      <p key={`p-${idx}`} className="leading-relaxed text-slate-700">
        {renderInlineTokens(line, onInspectFeedback, `p-${idx}`)}
      </p>
    );
  });

  flushList(lines.length);
  flushTable(lines.length);

  return <div className={`space-y-2 text-[13px] ${className}`}>{blocks}</div>;
}
