import { getStrokeNumberPositions, getStrokePaths } from '../data';
import { KanjiItem } from '../types/kanji';

function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderStrokeSvgString(kanjiId: string, mode: 'numbered' | 'ghost'): string {
  const paths = getStrokePaths(kanjiId);
  const nums = getStrokeNumberPositions(kanjiId);
  const total = paths.length;
  const sw = total > 18 ? 3.2 : total > 12 ? 3.6 : 4.0;
  const nfs = total > 18 ? 6.6 : total > 12 ? 7.4 : 8.2;

  const gridLines =
    mode === 'ghost'
      ? `<line x1="54.5" y1="0" x2="54.5" y2="109" stroke="#cbd5e1" stroke-width="0.9" stroke-dasharray="3 3"/>
         <line x1="0" y1="54.5" x2="109" y2="54.5" stroke="#cbd5e1" stroke-width="0.9" stroke-dasharray="3 3"/>`
      : '';

  const strokeColor = mode === 'numbered' ? '#0f1f3d' : '#cbd5e1';
  const strokePaths = paths
    .map(
      (d) =>
        `<path d="${d}" fill="none" stroke="${strokeColor}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`
    )
    .join('');

  const numberTexts =
    mode === 'numbered'
      ? nums
          .map(
            ([x, y], i) =>
              `<text x="${x}" y="${y}" font-size="${nfs}" font-family="Arial, sans-serif" font-weight="600" fill="#475874">${i + 1}</text>`
          )
          .join('')
      : '';

  return `<svg viewBox="-3 -3 115 115" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">${gridLines}${strokePaths}${numberTexts}</svg>`;
}

/**
 * Opens a crisp, textbook-grade A4 Japanese Kanji writing worksheet ready to print
 * or Save as PDF (with official KanjiVG 1-2-3 numbered model + trace guides + blank practice squares).
 */
export function openPrintableKanjiWorksheet(items: KanjiItem[], sheetTitle: string): void {
  const slice = items.slice(0, 24);
  if (slice.length === 0) return;

  const rowsHtml = slice
    .map((k) => {
      const onStr = k.onyomi.slice(0, 2).map((r) => r.kana).join(', ');
      const kunStr = k.kunyomi.slice(0, 2).map((r) => r.kana).join(', ');
      const vocabHint = k.vocab[0] ? `${k.vocab[0].word} (${k.vocab[0].reading}): ${k.vocab[0].meaning}` : '';
      return `
        <div class="ws-row">
          <div class="ws-meta">
            <div class="ws-meta-top">
              <span class="ws-hv">${escapeHtml(k.hanViet)}</span>
              <span class="ws-badge">${escapeHtml(k.jlpt)} · ${k.strokeCount} nét</span>
            </div>
            <div class="ws-meaning">${escapeHtml(k.meaning)}</div>
            <div class="ws-readings">
              ${onStr ? `<span><strong>On:</strong> ${escapeHtml(onStr)}</span>` : ''}
              ${kunStr ? `<span><strong>Kun:</strong> ${escapeHtml(kunStr)}</span>` : ''}
            </div>
            ${vocabHint ? `<div class="ws-vocab">${escapeHtml(vocabHint)}</div>` : ''}
          </div>
          <div class="ws-boxes">
            <div class="ws-box model">${renderStrokeSvgString(k.id, 'numbered')}</div>
            <div class="ws-box ghost">${renderStrokeSvgString(k.id, 'ghost')}</div>
            <div class="ws-box ghost">${renderStrokeSvgString(k.id, 'ghost')}</div>
            <div class="ws-box blank"></div>
            <div class="ws-box blank"></div>
            <div class="ws-box blank"></div>
            <div class="ws-box blank"></div>
          </div>
        </div>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Phiếu luyện viết Hán tự — ${escapeHtml(sheetTitle)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 18px;
      font-family: -apple-system, BlinkMacSystemFont, "Be Vietnam Pro", "Segoe UI", sans-serif;
      color: #0f1f3d;
      background: #f3f6fb;
    }
    .toolbar {
      max-width: 794px;
      margin: 0 auto 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: #163a70;
      color: #fff;
      padding: 11px 16px;
      border-radius: 10px;
    }
    .toolbar button {
      background: #fff;
      color: #163a70;
      border: none;
      padding: 7px 14px;
      border-radius: 7px;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    .sheet {
      max-width: 794px;
      margin: 0 auto;
      background: #fff;
      padding: 18px 20px;
      border-radius: 10px;
      box-shadow: 0 4px 18px rgba(15, 31, 61, 0.08);
    }
    .sheet-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      border-bottom: 2px solid #163a70;
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .sheet-head h1 {
      margin: 0;
      font-size: 17px;
      color: #163a70;
    }
    .sheet-head span {
      font-size: 11.5px;
      color: #64748b;
    }
    .ws-row {
      display: grid;
      grid-template-columns: 195px 1fr;
      gap: 10px;
      align-items: center;
      padding: 7px 0;
      border-bottom: 1px dashed #cbd5e1;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .ws-meta-top {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 2px;
    }
    .ws-hv {
      font-size: 13px;
      font-weight: 800;
      color: #163a70;
    }
    .ws-badge {
      font-size: 10px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 99px;
      background: #eaf0f8;
      color: #163a70;
    }
    .ws-meaning {
      font-size: 11.5px;
      font-weight: 600;
      color: #1e293b;
    }
    .ws-readings {
      font-size: 10.5px;
      color: #475569;
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 2px;
    }
    .ws-vocab {
      font-size: 10px;
      color: #64748b;
      margin-top: 2px;
    }
    .ws-boxes {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 5px;
    }
    .ws-box {
      aspect-ratio: 1;
      border: 1.2px solid #94a3b8;
      border-radius: 4px;
      position: relative;
      background: #fff;
      overflow: hidden;
    }
    .ws-box.model {
      border-color: #163a70;
      border-width: 1.5px;
    }
    .ws-box.blank::before,
    .ws-box.blank::after {
      content: "";
      position: absolute;
      border-color: #e2e8f0;
    }
    .ws-box.blank::before {
      left: 50%;
      top: 0;
      bottom: 0;
      border-left: 1px dashed #cbd5e1;
    }
    .ws-box.blank::after {
      top: 50%;
      left: 0;
      right: 0;
      border-top: 1px dashed #cbd5e1;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .sheet { box-shadow: none; padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>KanjiSensei — Phiếu luyện viết A4</strong> (${slice.length} chữ · ${escapeHtml(sheetTitle)})</div>
    <button onclick="window.print()">In / Lưu PDF (A4)</button>
  </div>
  <div class="sheet">
    <div class="sheet-head">
      <h1>Phiếu tập viết Hán tự — ${escapeHtml(sheetTitle)}</h1>
      <span>KanjiSensei · Số nét chuẩn KanjiVG · ${slice.length} chữ</span>
    </div>
    ${rowsHtml}
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=920,height=980');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  } else {
    // Fallback if popup blocked: download printable HTML file cleanly!
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phieu-luyen-viet-kanji.html`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
