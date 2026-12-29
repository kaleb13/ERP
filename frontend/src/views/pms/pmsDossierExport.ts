// ═════════════════════════════════════════════════════════════════════════════
// PMS DETAIL DOSSIER — PRINT, DOWNLOAD & CSV EXPORT HELPERS
// Used by full-page PMS detail views (`EvaluationCriteriaSetDetail.vue` &
// `EvaluationSchemeDetail.vue`) for top-right 3-dot menu (`Download`, `Print`,
// `Export`) and section-header `Download` / `Print` icon actions.
// ═════════════════════════════════════════════════════════════════════════════

export interface DossierKeyValue {
  label: string;
  value: string;
}

export interface DossierExportSpec {
  title: string;
  code: string;
  subtitle?: string;
  statusLabel?: string;
  metadata: DossierKeyValue[];
  tableTitle: string;
  columns: string[];
  rows: string[][];
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeCsvCell(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (/[",\r\n]/.test(cleaned)) {
    return `"${cleaned.replace(/"/g, '""')}"`;
  }
  return cleaned;
}

function toSlugFilename(raw: string, fallback: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallback
  );
}

export function buildDossierPrintableHtml(spec: DossierExportSpec): string {
  const metaHtml = spec.metadata
    .map(
      (item) =>
        `<div class="kv-item"><span class="kv-label">${escapeHtml(item.label)}</span><span class="kv-value">${escapeHtml(item.value)}</span></div>`
    )
    .join('');

  const headCells = spec.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
  const bodyRows =
    spec.rows.length === 0
      ? `<tr><td colspan="${spec.columns.length}">No records defined.</td></tr>`
      : spec.rows
          .map(
            (r) =>
              `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`
          )
          .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(spec.title)} (${escapeHtml(spec.code)})</title>
  <style>
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: rgb(64, 64, 64); margin: 28px; font-size: 13px; line-height: 1.45; }
    .print-head { border-bottom: 1px solid rgb(229, 229, 229); padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .print-title { margin: 0; font-size: 18px; font-weight: 600; }
    .print-sub { margin: 4px 0 0; font-size: 13px; color: rgb(115, 115, 115); }
    .print-badge { display: inline-block; padding: 2px 10px; border-radius: 999px; border: 1px solid rgb(229, 229, 229); background: rgb(250, 250, 250); font-size: 11px; font-weight: 600; }
    .kv-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 16px; margin: 12px 0 20px; }
    .kv-item { display: flex; flex-direction: column; gap: 2px; }
    .kv-label { font-size: 11px; color: rgb(115, 115, 115); font-weight: 500; }
    .kv-value { font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; }
    h2 { font-size: 14px; font-weight: 600; margin: 18px 0 8px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0 18px; }
    th, td { text-align: left; padding: 8px 12px; border-bottom: 1px solid rgb(229, 229, 229); font-variant-numeric: tabular-nums; }
    th { background: rgb(250, 250, 250); font-size: 11px; font-weight: 600; }
  </style>
</head>
<body>
  <div class="print-head">
    <div>
      <h1 class="print-title">${escapeHtml(spec.title)}</h1>
      <p class="print-sub">${escapeHtml(spec.code)}${spec.subtitle ? ` — ${escapeHtml(spec.subtitle)}` : ''}</p>
    </div>
    ${spec.statusLabel ? `<span class="print-badge">${escapeHtml(spec.statusLabel)}</span>` : ''}
  </div>
  <div class="kv-grid">${metaHtml}</div>
  <h2>${escapeHtml(spec.tableTitle)}</h2>
  <table>
    <thead><tr>${headCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
</body>
</html>`;
}

export function triggerDossierPrint(spec: DossierExportSpec): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const html = buildDossierPrintableHtml(spec);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  }, 60);
}

export function triggerDossierDownload(spec: DossierExportSpec): string {
  const filename = `${toSlugFilename(spec.code || spec.title, 'pms-dossier')}-summary.html`;
  if (typeof window === 'undefined' || typeof document === 'undefined') return filename;
  const html = buildDossierPrintableHtml(spec);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

export function triggerDossierCsvExport(spec: DossierExportSpec): string {
  const filename = `${toSlugFilename(spec.code || spec.title, 'pms-export')}.csv`;
  if (typeof window === 'undefined' || typeof document === 'undefined') return filename;

  const lines: string[] = [
    [escapeCsvCell('Record'), escapeCsvCell(spec.title)].join(','),
    [escapeCsvCell('Code'), escapeCsvCell(spec.code)].join(',')
  ];
  if (spec.statusLabel) {
    lines.push([escapeCsvCell('Status / State'), escapeCsvCell(spec.statusLabel)].join(','));
  }
  if (spec.metadata.length > 0) {
    lines.push('');
    lines.push([escapeCsvCell('Field'), escapeCsvCell('Value')].join(','));
    for (const item of spec.metadata) {
      lines.push([escapeCsvCell(item.label), escapeCsvCell(item.value)].join(','));
    }
  }
  lines.push('');
  lines.push(escapeCsvCell(spec.tableTitle));
  lines.push(spec.columns.map((c) => escapeCsvCell(c)).join(','));
  for (const row of spec.rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(','));
  }

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

