/**
 * Shared client-side download helpers (CSV & Markdown briefs from live loaded SQL/Hindsight data).
 */

export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function escapeCsvCell(val) {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildFeedbackCsv(records) {
  const headers = [
    'id',
    'company_name',
    'product_name',
    'created_at',
    'channel',
    'customer_name',
    'company',
    'rating',
    'sentiment',
    'feedback_type',
    'product_area',
    'category',
    'severity',
    'topic',
    'memory_status',
    'feedback_text',
  ];
  const lines = [headers.join(',')];
  for (const r of records || []) {
    lines.push(headers.map((h) => escapeCsvCell(r?.[h])).join(','));
  }
  return lines.join('\r\n');
}
