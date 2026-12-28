import { ALL_KANJI, KANJI_BY_ID } from '../data';
import { KANJI_STROKES } from '../data/kanjiStrokes';
import { KanjiItem } from '../types/kanji';
import { Point } from './strokeEvaluator';

const SAMPLES_PER_STROKE = 6;

interface CompactStroke {
  // Flattened [x0, y0, x1, y1, ..., x5, y5] normalized to [0..1]
  pts: Float32Array;
  dx: number;
  dy: number;
}

interface IndexedKanji {
  id: string;
  strokeCount: number;
  strokes: CompactStroke[];
}

let cachedIndexByCount: Map<number, IndexedKanji[]> | null = null;

/**
 * Fast pure-JS SVG path sampler for KanjiVG paths (M/m/L/l/H/h/V/v/C/c/S/s/Q/q).
 * Runs in ~25ms for all 2,185 Kanji without touching the DOM!
 */
function parseSvgPathToPoints(d: string): Point[] {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return [];

  const pts: Point[] = [];
  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let prevCtrlX = 0;
  let prevCtrlY = 0;
  let prevCmd = '';

  const readNum = () => (i < tokens.length ? parseFloat(tokens[i++]) : 0);
  const isCmd = (t: string) => /^[a-zA-Z]$/.test(t);

  const sampleCubic = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const mt = 1 - t;
      const x = mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3;
      const y = mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3;
      pts.push({ x, y });
    }
  };

  const sampleQuad = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number) => {
    const steps = 5;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const mt = 1 - t;
      const x = mt * mt * x0 + 2 * mt * t * x1 + t * t * x2;
      const y = mt * mt * y0 + 2 * mt * t * y1 + t * t * y2;
      pts.push({ x, y });
    }
  };

  while (i < tokens.length) {
    if (isCmd(tokens[i])) {
      cmd = tokens[i++];
    } else if (!cmd) {
      i++;
      continue;
    }

    switch (cmd) {
      case 'M': {
        cx = readNum();
        cy = readNum();
        pts.push({ x: cx, y: cy });
        cmd = 'L';
        break;
      }
      case 'm': {
        cx += readNum();
        cy += readNum();
        pts.push({ x: cx, y: cy });
        cmd = 'l';
        break;
      }
      case 'L': {
        cx = readNum();
        cy = readNum();
        pts.push({ x: cx, y: cy });
        break;
      }
      case 'l': {
        cx += readNum();
        cy += readNum();
        pts.push({ x: cx, y: cy });
        break;
      }
      case 'H': {
        cx = readNum();
        pts.push({ x: cx, y: cy });
        break;
      }
      case 'h': {
        cx += readNum();
        pts.push({ x: cx, y: cy });
        break;
      }
      case 'V': {
        cy = readNum();
        pts.push({ x: cx, y: cy });
        break;
      }
      case 'v': {
        cy += readNum();
        pts.push({ x: cx, y: cy });
        break;
      }
      case 'C': {
        const x1 = readNum();
        const y1 = readNum();
        const x2 = readNum();
        const y2 = readNum();
        const x3 = readNum();
        const y3 = readNum();
        sampleCubic(cx, cy, x1, y1, x2, y2, x3, y3);
        prevCtrlX = x2;
        prevCtrlY = y2;
        cx = x3;
        cy = y3;
        break;
      }
      case 'c': {
        const x1 = cx + readNum();
        const y1 = cy + readNum();
        const x2 = cx + readNum();
        const y2 = cy + readNum();
        const x3 = cx + readNum();
        const y3 = cy + readNum();
        sampleCubic(cx, cy, x1, y1, x2, y2, x3, y3);
        prevCtrlX = x2;
        prevCtrlY = y2;
        cx = x3;
        cy = y3;
        break;
      }
      case 'S': {
        const x1 = prevCmd === 'C' || prevCmd === 'c' || prevCmd === 'S' || prevCmd === 's' ? 2 * cx - prevCtrlX : cx;
        const y1 = prevCmd === 'C' || prevCmd === 'c' || prevCmd === 'S' || prevCmd === 's' ? 2 * cy - prevCtrlY : cy;
        const x2 = readNum();
        const y2 = readNum();
        const x3 = readNum();
        const y3 = readNum();
        sampleCubic(cx, cy, x1, y1, x2, y2, x3, y3);
        prevCtrlX = x2;
        prevCtrlY = y2;
        cx = x3;
        cy = y3;
        break;
      }
      case 's': {
        const x1 = prevCmd === 'C' || prevCmd === 'c' || prevCmd === 'S' || prevCmd === 's' ? 2 * cx - prevCtrlX : cx;
        const y1 = prevCmd === 'C' || prevCmd === 'c' || prevCmd === 'S' || prevCmd === 's' ? 2 * cy - prevCtrlY : cy;
        const x2 = cx + readNum();
        const y2 = cy + readNum();
        const x3 = cx + readNum();
        const y3 = cy + readNum();
        sampleCubic(cx, cy, x1, y1, x2, y2, x3, y3);
        prevCtrlX = x2;
        prevCtrlY = y2;
        cx = x3;
        cy = y3;
        break;
      }
      case 'Q': {
        const x1 = readNum();
        const y1 = readNum();
        const x2 = readNum();
        const y2 = readNum();
        sampleQuad(cx, cy, x1, y1, x2, y2);
        prevCtrlX = x1;
        prevCtrlY = y1;
        cx = x2;
        cy = y2;
        break;
      }
      case 'q': {
        const x1 = cx + readNum();
        const y1 = cy + readNum();
        const x2 = cx + readNum();
        const y2 = cy + readNum();
        sampleQuad(cx, cy, x1, y1, x2, y2);
        prevCtrlX = x1;
        prevCtrlY = y1;
        cx = x2;
        cy = y2;
        break;
      }
      case 'Z':
      case 'z':
        break;
      default:
        i++;
        break;
    }
    prevCmd = cmd;
  }

  return pts;
}

function resamplePoints(pts: Point[], count: number): Point[] {
  if (pts.length === 0) return Array.from({ length: count }, () => ({ x: 0.5, y: 0.5 }));
  if (pts.length === 1) return Array.from({ length: count }, () => pts[0]);

  const cumLen = new Float32Array(pts.length);
  for (let i = 1; i < pts.length; i++) {
    cumLen[i] = cumLen[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  const total = cumLen[pts.length - 1];
  if (total < 1e-4) return Array.from({ length: count }, () => pts[0]);

  const out: Point[] = [];
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const target = (k / (count - 1)) * total;
    while (seg < pts.length - 2 && cumLen[seg + 1] < target) seg++;
    const segLen = cumLen[seg + 1] - cumLen[seg] || 1;
    const t = Math.max(0, Math.min(1, (target - cumLen[seg]) / segLen));
    out.push({
      x: pts[seg].x + (pts[seg + 1].x - pts[seg].x) * t,
      y: pts[seg].y + (pts[seg + 1].y - pts[seg].y) * t,
    });
  }
  return out;
}

function normalizeStrokes(rawStrokes: Point[][], minBoxSize = 24): CompactStroke[] {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const st of rawStrokes) {
    for (const p of st) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
  }
  if (!Number.isFinite(minX)) return [];

  const w = maxX - minX;
  const h = maxY - minY;
  const scale = Math.max(w, h, minBoxSize);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  return rawStrokes.map((st) => {
    const resampled = resamplePoints(st, SAMPLES_PER_STROKE);
    const flat = new Float32Array(SAMPLES_PER_STROKE * 2);
    for (let k = 0; k < SAMPLES_PER_STROKE; k++) {
      flat[k * 2] = 0.5 + (resampled[k].x - cx) / scale;
      flat[k * 2 + 1] = 0.5 + (resampled[k].y - cy) / scale;
    }
    const vx = flat[(SAMPLES_PER_STROKE - 1) * 2] - flat[0];
    const vy = flat[(SAMPLES_PER_STROKE - 1) * 2 + 1] - flat[1];
    const len = Math.hypot(vx, vy) || 1;
    return { pts: flat, dx: vx / len, dy: vy / len };
  });
}

function getIndex(): Map<number, IndexedKanji[]> {
  if (cachedIndexByCount) return cachedIndexByCount;
  const map = new Map<number, IndexedKanji[]>();
  for (const k of ALL_KANJI) {
    const paths = KANJI_STROKES[k.id];
    if (!paths || paths.length === 0) continue;
    const rawPts = paths.map(parseSvgPathToPoints);
    const strokes = normalizeStrokes(rawPts, 28);
    const count = strokes.length;
    if (!map.has(count)) map.set(count, []);
    map.get(count)!.push({ id: k.id, strokeCount: count, strokes });
  }
  cachedIndexByCount = map;
  return map;
}

function strokeDistance(a: CompactStroke, b: CompactStroke): number {
  let dist = 0;
  for (let k = 0; k < SAMPLES_PER_STROKE; k++) {
    const dx = a.pts[k * 2] - b.pts[k * 2];
    const dy = a.pts[k * 2 + 1] - b.pts[k * 2 + 1];
    const w = k === 0 || k === SAMPLES_PER_STROKE - 1 ? 1.45 : 1.0;
    dist += Math.hypot(dx, dy) * w;
  }
  const avgDist = dist / (SAMPLES_PER_STROKE + 0.9);
  // Start-point & endpoint relative vector matching distinguishes 十 vs 丁 vs 下 sharply!
  const lenA = Math.hypot(
    a.pts[(SAMPLES_PER_STROKE - 1) * 2] - a.pts[0],
    a.pts[(SAMPLES_PER_STROKE - 1) * 2 + 1] - a.pts[1]
  );
  const lenB = Math.hypot(
    b.pts[(SAMPLES_PER_STROKE - 1) * 2] - b.pts[0],
    b.pts[(SAMPLES_PER_STROKE - 1) * 2 + 1] - b.pts[1]
  );
  const lenPenalty = Math.abs(lenA - lenB) * 0.25;
  const dot = a.dx * b.dx + a.dy * b.dy;
  const dirPenalty = (1 - Math.max(-1, Math.min(1, dot))) * 0.18;
  return avgDist + lenPenalty + dirPenalty;
}

export interface HandwritingMatch {
  kanji: KanjiItem;
  confidence: number; // 0..100
}

/**
 * Recognizes handwritten Kanji strokes against all 2,185 KanjiVG entries 100% offline.
 * Combines order-aware matching with order-tolerant best-stroke matching so learners
 * who don't know exact stroke order still find the Kanji cleanly!
 */
export function recognizeHandwrittenKanji(
  userRawStrokes: Point[][],
  limit = 12
): HandwritingMatch[] {
  const validStrokes = userRawStrokes.filter((st) => st.length >= 2);
  if (validStrokes.length === 0) return [];

  const userNorm = normalizeStrokes(validStrokes, 42);
  const n = userNorm.length;
  const idxMap = getIndex();

  const candidateBuckets: IndexedKanji[] = [];
  const delta = n <= 3 ? 1 : n <= 12 ? 1 : 2;
  for (let c = Math.max(1, n - delta); c <= n + delta; c++) {
    const arr = idxMap.get(c);
    if (arr) candidateBuckets.push(...arr);
  }

  const scored: Array<{ id: string; cost: number }> = [];

  for (const cand of candidateBuckets) {
    const m = cand.strokeCount;
    const minLen = Math.min(n, m);

    // 1. Order-preserving stroke cost
    let orderedCost = 0;
    for (let i = 0; i < minLen; i++) {
      orderedCost += strokeDistance(userNorm[i], cand.strokes[i]);
    }
    orderedCost /= minLen;

    // 2. Order-tolerant greedy matching (helps hugely when user writes strokes out of order)
    let unorderedCost = orderedCost;
    if (n >= 2 && m >= 2) {
      const used = new Uint8Array(m);
      let sum = 0;
      for (let i = 0; i < n; i++) {
        let bestD = Infinity;
        let bestJ = -1;
        for (let j = 0; j < m; j++) {
          if (used[j]) continue;
          const d = strokeDistance(userNorm[i], cand.strokes[j]);
          if (d < bestD) {
            bestD = d;
            bestJ = j;
          }
        }
        if (bestJ >= 0) {
          used[bestJ] = 1;
          sum += bestD;
        } else {
          sum += 0.45;
        }
      }
      unorderedCost = sum / n;
    }

    // Blend: 55% exact order + 45% order-tolerant + stroke-count diff penalty + gentle JLPT commonality tie-break
    const countPenalty = Math.abs(n - m) * 0.13;
    const item = KANJI_BY_ID[cand.id];
    const commonBonus =
      item?.jlpt === 'N5' ? -0.025 : item?.jlpt === 'N4' ? -0.015 : item?.jlpt === 'N3' ? -0.008 : 0;
    const finalCost = orderedCost * 0.55 + unorderedCost * 0.45 + countPenalty + commonBonus;
    scored.push({ id: cand.id, cost: finalCost });
  }

  scored.sort((a, b) => a.cost - b.cost);

  const results: HandwritingMatch[] = [];
  for (const s of scored.slice(0, limit)) {
    const kanji = KANJI_BY_ID[s.id];
    if (!kanji) continue;
    const conf = Math.max(12, Math.min(99, Math.round((1 - s.cost / 0.85) * 100)));
    results.push({ kanji, confidence: conf });
  }
  return results;
}
