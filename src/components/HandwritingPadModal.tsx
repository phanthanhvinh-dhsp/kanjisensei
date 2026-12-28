import React, { useMemo, useRef, useState } from 'react';
import { Eraser, PenTool, Undo2, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { KanjiItem } from '../types/kanji';
import { recognizeHandwrittenKanji } from '../utils/handwritingRecognizer';
import { Point } from '../utils/strokeEvaluator';

interface HandwritingPadModalProps {
  onClose: () => void;
  onSelectKanji: (kanji: KanjiItem) => void;
}

export const HandwritingPadModal: React.FC<HandwritingPadModalProps> = ({
  onClose,
  onSelectKanji,
}) => {
  const { t, lang, getKanjiMeaning } = useI18n();
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [livePoints, setLivePoints] = useState<Point[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const matches = useMemo(() => {
    if (strokes.length === 0) return [];
    return recognizeHandwrittenKanji(strokes, 12);
  }, [strokes]);

  const toCoords = (clientX: number, clientY: number): Point => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 260,
      y: ((clientY - rect.top) / rect.height) * 260,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDrawing(true);
    setLivePoints([toCoords(e.clientX, e.clientY)]);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawing) return;
    const pt = toCoords(e.clientX, e.clientY);
    setLivePoints((prev) => {
      const last = prev[prev.length - 1];
      if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 2.2) return prev;
      return [...prev, pt];
    });
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (livePoints.length >= 2) {
      setStrokes((prev) => [...prev, livePoints]);
    }
    setLivePoints([]);
  };

  const toPolyline = (pts: Point[]) =>
    pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 680 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Vẽ tay tìm chữ Hán"
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <PenTool size={18} color="var(--accent)" />
            <div>
              <strong style={{ fontSize: 15.5, display: 'block', lineHeight: 1.2 }}>
                {t('hwTitle')}
              </strong>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {t('hwSub')}
              </span>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>

        <div className="hw-modal-body">
          {/* Left: Interactive Drawing Pad */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <div className="hw-canvas-wrap">
              <svg
                ref={svgRef}
                viewBox="0 0 260 260"
                className="hw-canvas-svg"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                data-testid="handwriting-svg"
              >
                <line x1="130" y1="0" x2="130" y2="260" stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
                <line x1="0" y1="130" x2="260" y2="130" stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />

                {strokes.length === 0 && livePoints.length === 0 && (
                  <text
                    x="130"
                    y="135"
                    textAnchor="middle"
                    fontSize="13.5"
                    fill="var(--text-muted)"
                    style={{ userSelect: 'none', pointerEvents: 'none' }}
                  >
                    {t('hwPlaceholder')}
                  </text>
                )}

                {strokes.map((st, idx) => (
                  <polyline
                    key={idx}
                    points={toPolyline(st)}
                    fill="none"
                    stroke="var(--text)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}

                {livePoints.length > 1 && (
                  <polyline
                    points={toPolyline(livePoints)}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </svg>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: 260, gap: 6 }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
                {t('hwDrawnCount', { n: strokes.length })}
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={strokes.length === 0}
                  onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                >
                  <Undo2 size={14} /> {t('undo')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={strokes.length === 0}
                  onClick={() => setStrokes([])}
                >
                  <Eraser size={14} /> {t('clear')}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Live Recognized Kanji Candidates */}
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
              {t('hwResultsTitle')} {matches.length > 0 ? t('hwClickHint') : ''}
            </div>

            {matches.length === 0 ? (
              <div className="card-subtle" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', gap: 6, minHeight: 240 }}>
                <PenTool size={24} color="var(--text-muted)" />
                <div style={{ fontSize: 13, fontWeight: 600 }}>{t('hwEmptyTitle')}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 240 }}>
                  {t('hwEmptyDesc')}
                </div>
              </div>
            ) : (
              <div className="hw-results-grid" data-testid="handwriting-results">
                {matches.map(({ kanji, confidence }) => (
                  <button
                    key={kanji.id}
                    type="button"
                    className="hw-result-tile"
                    onClick={() => {
                      onSelectKanji(kanji);
                      onClose();
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: 10, color: 'var(--text-muted)' }}>
                      <span>{kanji.jlpt}</span>
                      <span>{confidence}%</span>
                    </div>
                    <div className="jp-serif" style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1, color: 'var(--text)' }}>
                      {kanji.char}
                    </div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent)' }}>
                      {lang === 'vi' ? kanji.hanViet : kanji.onyomi[0]?.kana || kanji.kunyomi[0]?.kana || kanji.hanViet}
                    </div>
                    <div
                      style={{
                        fontSize: 10.5,
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '100%',
                      }}
                    >
                      {getKanjiMeaning(kanji)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
