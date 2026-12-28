export interface Point {
  x: number;
  y: number;
}

export interface StrokeEvaluation {
  passed: boolean;
  score: number; // 0..100
  feedback: string;
}

/**
 * Samples N evenly spaced points along an SVG path d string (in KanjiVG 109x109 coordinates).
 */
export function sampleSvgPath(d: string, samples = 24): Point[] {
  if (typeof document === 'undefined') return [];
  const ns = 'http://www.w3.org/2000/svg';
  const pathEl = document.createElementNS(ns, 'path');
  pathEl.setAttribute('d', d);
  const totalLen = pathEl.getTotalLength();
  if (!totalLen || !Number.isFinite(totalLen)) return [];
  const pts: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const p = pathEl.getPointAtLength((totalLen * i) / samples);
    pts.push({ x: p.x, y: p.y });
  }
  return pts;
}

export function resamplePolyline(points: Point[], samples = 24): Point[] {
  if (points.length === 0) return [];
  if (points.length === 1) return Array.from({ length: samples + 1 }, () => points[0]);
  const dists: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    total += Math.hypot(dx, dy);
    dists.push(total);
  }
  if (total < 1e-3) return Array.from({ length: samples + 1 }, () => points[0]);

  const out: Point[] = [];
  let seg = 0;
  for (let i = 0; i <= samples; i++) {
    const target = (total * i) / samples;
    while (seg < dists.length - 2 && dists[seg + 1] < target) {
      seg++;
    }
    const segLen = dists[seg + 1] - dists[seg] || 1;
    const t = Math.max(0, Math.min(1, (target - dists[seg]) / segLen));
    out.push({
      x: points[seg].x + (points[seg + 1].x - points[seg].x) * t,
      y: points[seg].y + (points[seg + 1].y - points[seg].y) * t,
    });
  }
  return out;
}

function directionHint(expected: Point[]): string {
  const s = expected[0];
  const e = expected[expected.length - 1];
  const dx = e.x - s.x;
  const dy = e.y - s.y;
  if (Math.abs(dx) > Math.abs(dy) * 1.4) {
    return dx > 0 ? 'từ trái sang phải' : 'từ phải sang trái';
  }
  if (Math.abs(dy) > Math.abs(dx) * 1.4) {
    return dy > 0 ? 'từ trên xuống dưới' : 'từ dưới lên trên';
  }
  if (dx > 0 && dy > 0) return 'chéo xuống sang phải';
  if (dx < 0 && dy > 0) return 'phẩy chéo xuống sang trái';
  return 'theo đúng chiều mũi tên gợi ý';
}

/**
 * Evaluates a user-drawn stroke (normalized to 0..109 SVG coordinate space)
 * against the authentic KanjiVG path for stroke k.
 */
export function evaluateUserStroke(userPoints: Point[], expectedPathD: string): StrokeEvaluation {
  const expected = sampleSvgPath(expectedPathD, 24);
  if (expected.length < 2 || userPoints.length < 2) {
    return { passed: false, score: 0, feedback: 'Nét vẽ quá ngắn, hãy kéo dứt khoát hơn nhé.' };
  }

  const sampledUser = resamplePolyline(userPoints, 24);
  const expStart = expected[0];
  const expEnd = expected[expected.length - 1];
  const usrStart = sampledUser[0];
  const usrEnd = sampledUser[sampledUser.length - 1];

  const expLen = Math.hypot(expEnd.x - expStart.x, expEnd.y - expStart.y);
  const usrLen = Math.hypot(usrEnd.x - usrStart.x, usrEnd.y - usrStart.y);

  // Average pointwise distance along normalized curve
  let avgDist = 0;
  let avgReverseDist = 0;
  for (let i = 0; i < sampledUser.length; i++) {
    avgDist += Math.hypot(sampledUser[i].x - expected[i].x, sampledUser[i].y - expected[i].y);
    const revIdx = expected.length - 1 - i;
    avgReverseDist += Math.hypot(sampledUser[i].x - expected[revIdx].x, sampledUser[i].y - expected[revIdx].y);
  }
  avgDist /= sampledUser.length;
  avgReverseDist /= sampledUser.length;

  const startDist = Math.hypot(usrStart.x - expStart.x, usrStart.y - expStart.y);
  const endDist = Math.hypot(usrEnd.x - expEnd.x, usrEnd.y - expEnd.y);

  // Detect backwards stroke explicitly!
  if (expLen > 12 && avgReverseDist + 6 < avgDist) {
    return {
      passed: false,
      score: 25,
      feedback: `Ngược chiều nét rồi! Nét này cần kéo ${directionHint(expected)}.`,
    };
  }

  // Short dot strokes (like 点) are more forgiving on length/direction
  const isDot = expLen < 14;
  const maxAvgDist = isDot ? 24 : 21;
  const maxStartDist = isDot ? 28 : 26;

  if (startDist > maxStartDist) {
    return {
      passed: false,
      score: Math.max(15, Math.round(100 - startDist * 2.2)),
      feedback: 'Điểm đặt bút hơi lệch — hãy bắt đầu ngay chấm đỏ nhé!',
    };
  }

  if (!isDot && usrLen < expLen * 0.35) {
    return {
      passed: false,
      score: 40,
      feedback: `Nét hơi ngắn, hãy kéo dài hơn ${directionHint(expected)}.`,
    };
  }

  if (avgDist <= maxAvgDist && endDist <= 30) {
    const score = Math.max(70, Math.min(100, Math.round(108 - avgDist * 1.9)));
    return {
      passed: true,
      score,
      feedback: score >= 90 ? 'Tuyệt đẹp! Chuẩn nét Nhật Bản!' : 'Chuẩn xác! Tiếp tục nét kế tiếp nhé.',
    };
  }

  return {
    passed: false,
    score: Math.max(20, Math.round(95 - avgDist * 2.5)),
    feedback: `Hơi lệch khung một chút — kéo nét ${directionHint(expected)} theo đường nét đứt.`,
  };
}
