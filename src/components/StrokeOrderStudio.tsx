import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Grid,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { getStrokeNumberPositions, getStrokePaths } from '../data';
import { useI18n } from '../i18n';
import { evaluateUserStroke, Point, sampleSvgPath } from '../utils/strokeEvaluator';

type BoardMode = 'animate' | 'trace' | 'memory';

interface StrokeOrderStudioProps {
  kanjiId: string;
  initialMode?: BoardMode;
  compact?: boolean;
  onPracticeComplete?: (result: { passedAll: boolean; mistakes: number; avgScore: number }) => void;
  onStrokeMistake?: (strokeIndex: number, feedback: string) => void;
}

export const StrokeOrderStudio: React.FC<StrokeOrderStudioProps> = ({
  kanjiId,
  initialMode = 'animate',
  compact = false,
  onPracticeComplete,
  onStrokeMistake,
}) => {
  const { t, lang } = useI18n();
  const paths = getStrokePaths(kanjiId);
  const officialNumberCoords = getStrokeNumberPositions(kanjiId);
  const totalStrokes = paths.length;

  const [mode, setMode] = useState<BoardMode>(initialMode);
  const [animStep, setAnimStep] = useState<number>(totalStrokes);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isStepping, setIsStepping] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [showNumbers, setShowNumbers] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [showStepStrip, setShowStepStrip] = useState<boolean>(!compact);

  // Interactive Tracing / Memory state
  const [traceIdx, setTraceIdx] = useState<number>(0);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [livePoints, setLivePoints] = useState<Point[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'idle' | 'ok' | 'err' | 'done'; text: string }>({
    type: 'idle',
    text: 'Đặt bút tại vị trí nét 1 và kéo theo nét đứt.',
  });
  const [hintFlash, setHintFlash] = useState<boolean>(false);
  const [peekGuide, setPeekGuide] = useState<boolean>(false);
  const [mistakeCount, setMistakeCount] = useState<number>(0);
  const [scores, setScores] = useState<number[]>([]);

  const svgRef = useRef<SVGSVGElement | null>(null);

  // Exact official KanjiVG hand-placed stroke numbers (with safe geometric fallback)
  const strokeMeta = useMemo(() => {
    return paths.map((d, idx) => {
      const pts = sampleSvgPath(d, 4);
      const start = pts[0] || { x: 54, y: 54 };
      const official = officialNumberCoords[idx];
      if (official) {
        return { start, labelX: official[0], labelY: official[1], n: idx + 1, isOfficial: true };
      }
      const next = pts[1] || start;
      const dx = next.x - start.x;
      const dy = next.y - start.y;
      const len = Math.hypot(dx, dy) || 1;
      const lx = Math.max(4, Math.min(100, start.x - (dx / len) * 5.2));
      const ly = Math.max(8, Math.min(104, start.y - (dy / len) * 5.2 + 2));
      return { start, labelX: lx, labelY: ly, n: idx + 1, isOfficial: false };
    });
  }, [paths, officialNumberCoords]);

  useEffect(() => {
    setIsPlaying(false);
    setIsStepping(false);
    setAnimStep(totalStrokes);
    setTraceIdx(0);
    setLivePoints([]);
    setMistakeCount(0);
    setScores([]);
    setHintFlash(false);
    setPeekGuide(false);
    setFeedback({
      type: 'idle',
      text:
        lang === 'en'
          ? mode === 'memory'
            ? `Write stroke 1/${totalStrokes} from memory (click "Show hint" if needed).`
            : `Start at stroke 1/${totalStrokes} and trace along the dashed guide.`
          : lang === 'ja'
          ? mode === 'memory'
            ? `記憶を頼りに1/${totalStrokes}画目を書いてみましょう。`
            : `1/${totalStrokes}画目のガイドに沿ってなぞりましょう。`
          : mode === 'memory'
          ? `Tự nhớ lại và viết nét 1/${totalStrokes} (bấm "Gợi ý mờ" nếu quên).`
          : `Đặt bút vào vị trí nét 1/${totalStrokes} để tập tô theo nét đứt.`,
    });
  }, [kanjiId, mode, totalStrokes, lang]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode, kanjiId]);

  useEffect(() => {
    if (!isPlaying || mode !== 'animate') return;
    if (animStep >= totalStrokes) {
      setIsPlaying(false);
      return;
    }
    const delayMs = Math.round(740 / speed);
    const timer = window.setTimeout(() => {
      setAnimStep((prev) => {
        const next = prev + 1;
        if (next >= totalStrokes) setIsPlaying(false);
        return next;
      });
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, animStep, totalStrokes, speed, mode]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    setIsStepping(true);
    if (animStep >= totalStrokes || animStep === 0) {
      setAnimStep(1);
    }
    setIsPlaying(true);
  };

  const resetPractice = () => {
    setTraceIdx(0);
    setLivePoints([]);
    setMistakeCount(0);
    setScores([]);
    setHintFlash(false);
    setFeedback({
      type: 'idle',
      text:
        mode === 'memory'
          ? `Tự nhớ lại và viết nét 1/${totalStrokes}.`
          : `Đặt bút vào vị trí nét 1/${totalStrokes} để tập tô.`,
    });
  };

  const toSvgCoords = (clientX: number, clientY: number): Point => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    // Matches viewBox="-3 -3 115 115"
    return {
      x: -3 + ((clientX - rect.left) / rect.width) * 115,
      y: -3 + ((clientY - rect.top) / rect.height) * 115,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (mode === 'animate' || traceIdx >= totalStrokes) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDrawing(true);
    setHintFlash(false);
    setLivePoints([toSvgCoords(e.clientX, e.clientY)]);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawing) return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    setLivePoints((prev) => {
      const last = prev[prev.length - 1];
      if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 1.2) return prev;
      return [...prev, pt];
    });
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    if (traceIdx >= totalStrokes || livePoints.length < 2) {
      setLivePoints([]);
      return;
    }

    const res = evaluateUserStroke(livePoints, paths[traceIdx]);
    setLivePoints([]);

    if (res.passed) {
      const nextScores = [...scores, res.score];
      setScores(nextScores);
      const nextIdx = traceIdx + 1;
      setTraceIdx(nextIdx);
      if (nextIdx >= totalStrokes) {
        const avg = Math.round(nextScores.reduce((a, b) => a + b, 0) / nextScores.length);
        setFeedback({
          type: 'done',
          text: `Hoàn thành xuất sắc ${totalStrokes}/${totalStrokes} nét! Độ chuẩn xác: ${avg}%.`,
        });
        onPracticeComplete?.({ passedAll: mistakeCount <= 1, mistakes: mistakeCount, avgScore: avg });
      } else {
        setFeedback({
          type: 'ok',
          text: `Nét ${traceIdx + 1} đạt ${res.score}% — ${res.feedback} (Tiếp nét ${nextIdx + 1}/${totalStrokes})`,
        });
      }
    } else {
      setMistakeCount((m) => m + 1);
      setHintFlash(true);
      setFeedback({ type: 'err', text: `Nét ${traceIdx + 1}: ${res.feedback}` });
      onStrokeMistake?.(traceIdx + 1, res.feedback);
    }
  };

  const livePolylineStr = livePoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  if (totalStrokes === 0) {
    return (
      <div className="card-subtle" style={{ textAlign: 'center', padding: 28 }}>
        Không tìm thấy dữ liệu nét vẽ cho chữ {kanjiId}.
      </div>
    );
  }

  const activeStepForAnim = Math.max(0, Math.min(totalStrokes, animStep));
  const currentTargetStroke = traceIdx < totalStrokes ? traceIdx : -1;
  // Clean textbook diagram mode when resting at full view; Navy highlight when playing/stepping
  const showActiveHighlight = isPlaying || (isStepping && activeStepForAnim < totalStrokes) || isStepping;
  const baseStrokeWidth = totalStrokes > 20 ? 3.1 : totalStrokes > 14 ? 3.5 : 3.9;
  const numFontSize = totalStrokes > 20 ? 6.4 : totalStrokes > 14 ? 7.2 : 8.1;
  const gridVisible = mode !== 'animate' || showGrid;

  return (
    <div>
      {/* Mode Switcher */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        <button
          className={`btn btn-sm ${mode === 'animate' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setMode('animate')}
          type="button"
        >
          <Play size={14} /> {t('modeAnimate', { n: totalStrokes })}
        </button>
        <button
          className={`btn btn-sm ${mode === 'trace' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setMode('trace')}
          type="button"
        >
          <PenTool size={14} /> {t('modeTrace')}
        </button>
        <button
          className={`btn btn-sm ${mode === 'memory' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setMode('memory')}
          type="button"
        >
          <Sparkles size={14} /> {t('modeMemory')}
        </button>
      </div>

      {/* Clean Textbook KanjiVG Board */}
      <div
        className="genkou-board"
        style={{
          cursor: mode === 'animate' ? 'default' : traceIdx >= totalStrokes ? 'default' : 'crosshair',
        }}
      >
        <svg
          ref={svgRef}
          viewBox="-3 -3 115 115"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {gridVisible && (
            <>
              <line x1="54.5" y1="0" x2="54.5" y2="109" stroke="var(--border)" strokeWidth="0.7" strokeDasharray="3 3" />
              <line x1="0" y1="54.5" x2="109" y2="54.5" stroke="var(--border)" strokeWidth="0.7" strokeDasharray="3 3" />
            </>
          )}

          {/* Ghost underlay (only when stepping/animating partway or tracing/peeking) */}
          {((mode === 'animate' && activeStepForAnim < totalStrokes) || mode === 'trace' || peekGuide) &&
            paths.map((d, i) => (
              <path
                key={`ghost-${i}`}
                d={d}
                fill="none"
                stroke="var(--border-strong)"
                strokeWidth={baseStrokeWidth - 0.3}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={mode === 'memory' ? 0.25 : 0.34}
              />
            ))}

          {/* Animate / Clean Numbered Diagram mode strokes */}
          {mode === 'animate' &&
            paths.slice(0, activeStepForAnim).map((d, i) => {
              const isCurrent = showActiveHighlight && i === activeStepForAnim - 1;
              return (
                <path
                  key={`anim-${kanjiId}-${i}-${isCurrent ? activeStepForAnim : 'static'}`}
                  d={d}
                  fill="none"
                  stroke={isCurrent ? 'var(--accent)' : 'var(--text)'}
                  strokeWidth={isCurrent ? baseStrokeWidth + 0.6 : baseStrokeWidth}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={isCurrent ? 'stroke-anim-active' : undefined}
                  style={
                    isCurrent
                      ? ({ '--stroke-dur': `${(0.62 / speed).toFixed(2)}s` } as React.CSSProperties)
                      : undefined
                  }
                />
              );
            })}

          {/* Subtle start marker ONLY while actively playing/stepping a stroke */}
          {mode === 'animate' && showActiveHighlight && activeStepForAnim > 0 && strokeMeta[activeStepForAnim - 1] && (
            <circle
              cx={strokeMeta[activeStepForAnim - 1].start.x}
              cy={strokeMeta[activeStepForAnim - 1].start.y}
              r="2.8"
              fill="var(--accent)"
              className="start-dot-pulse"
            />
          )}

          {/* Official KanjiVG Hand-Placed Stroke Numbers (clean, crisp, zero collisions!) */}
          {mode === 'animate' &&
            showNumbers &&
            strokeMeta.slice(0, activeStepForAnim).map((m) => {
              const isCurrent = showActiveHighlight && m.n === activeStepForAnim;
              return (
                <text
                  key={`num-${m.n}`}
                  x={m.labelX}
                  y={m.labelY}
                  fontSize={numFontSize}
                  fontWeight={isCurrent ? 800 : 600}
                  textAnchor={m.isOfficial ? 'start' : 'middle'}
                  fill={isCurrent ? 'var(--accent)' : 'var(--text-secondary)'}
                  style={{
                    fontFamily: 'Arial, Helvetica, "Be Vietnam Pro", sans-serif',
                    pointerEvents: 'none',
                    userSelect: 'none',
                  }}
                >
                  {m.n}
                </text>
              );
            })}

          {/* Trace / Memory completed strokes */}
          {mode !== 'animate' &&
            paths.slice(0, traceIdx).map((d, i) => (
              <path
                key={`done-${i}`}
                d={d}
                fill="none"
                stroke="var(--text)"
                strokeWidth={baseStrokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

          {/* Current expected stroke dashed hint in Trace/Memory mode */}
          {mode !== 'animate' && currentTargetStroke >= 0 && (mode === 'trace' || hintFlash || peekGuide) && (
            <>
              <path
                d={paths[currentTargetStroke]}
                fill="none"
                stroke="var(--accent)"
                strokeWidth={hintFlash ? baseStrokeWidth + 0.6 : baseStrokeWidth - 0.5}
                strokeDasharray={hintFlash ? undefined : '4 3.5'}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={hintFlash ? 0.92 : 0.78}
                className={hintFlash ? 'stroke-anim-active' : undefined}
              />
              {strokeMeta[currentTargetStroke] && (
                <>
                  <circle
                    cx={strokeMeta[currentTargetStroke].start.x}
                    cy={strokeMeta[currentTargetStroke].start.y}
                    r="3.2"
                    fill="var(--accent)"
                    className="start-dot-pulse"
                  />
                  <text
                    x={strokeMeta[currentTargetStroke].labelX}
                    y={strokeMeta[currentTargetStroke].labelY}
                    fontSize={numFontSize}
                    fontWeight="800"
                    textAnchor={strokeMeta[currentTargetStroke].isOfficial ? 'start' : 'middle'}
                    fill="var(--accent)"
                    style={{ fontFamily: 'Arial, Helvetica, "Be Vietnam Pro", sans-serif' }}
                  >
                    {strokeMeta[currentTargetStroke].n}
                  </text>
                </>
              )}
            </>
          )}

          {/* User live brush polyline */}
          {livePoints.length > 1 && (
            <polyline
              points={livePolylineStr}
              fill="none"
              stroke="var(--indigo)"
              strokeWidth="4.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.9"
            />
          )}
        </svg>
      </div>

      {/* Controls Bar */}
      {mode === 'animate' ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            marginTop: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            <button className="btn btn-sm btn-primary" onClick={handleTogglePlay} type="button">
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              {isPlaying ? t('pauseStrokes') : animStep >= totalStrokes ? t('playStrokes') : t('resumeStrokes')}
            </button>
            <button
              className="btn btn-sm btn-secondary"
              type="button"
              disabled={activeStepForAnim <= 1}
              onClick={() => {
                setIsPlaying(false);
                setIsStepping(true);
                setAnimStep((s) => Math.max(1, s - 1));
              }}
              aria-label={t('prevPage')}
            >
              <ChevronLeft size={15} />
            </button>
            <span style={{ fontSize: 12, fontWeight: 700, minWidth: 58, textAlign: 'center' }}>
              {activeStepForAnim}/{totalStrokes}
            </span>
            <button
              className="btn btn-sm btn-secondary"
              type="button"
              disabled={activeStepForAnim >= totalStrokes}
              onClick={() => {
                setIsPlaying(false);
                setIsStepping(true);
                setAnimStep((s) => Math.min(totalStrokes, s + 1));
              }}
              aria-label={t('nextPage')}
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            <button
              className="btn btn-sm btn-ghost"
              type="button"
              onClick={() => setSpeed((s) => (s === 0.6 ? 1 : s === 1 ? 1.5 : 0.6))}
            >
              {speed === 0.6 ? '0.6x' : speed === 1 ? '1x' : '1.5x'}
            </button>
            <button
              className={`btn btn-sm ${showNumbers ? 'btn-secondary' : 'btn-ghost'}`}
              type="button"
              onClick={() => setShowNumbers((v) => !v)}
            >
              {t('strokeNumbersBtn')}
            </button>
            <button
              className={`btn btn-sm ${showGrid ? 'btn-secondary' : 'btn-ghost'}`}
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              aria-label="Grid"
            >
              <Grid size={14} />
            </button>
          </div>
        </div>
      ) : (
        <div style={{ marginTop: 12 }}>
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              fontSize: 12.5,
              fontWeight: 600,
              background:
                feedback.type === 'done'
                  ? 'var(--jade-soft)'
                  : feedback.type === 'err'
                  ? 'var(--danger-soft)'
                  : feedback.type === 'ok'
                  ? 'var(--indigo-soft)'
                  : 'var(--bg-subtle)',
              color:
                feedback.type === 'done'
                  ? 'var(--jade)'
                  : feedback.type === 'err'
                  ? 'var(--danger)'
                  : feedback.type === 'ok'
                  ? 'var(--indigo)'
                  : 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {feedback.type === 'done' && <CheckCircle2 size={16} />}
            <span>{feedback.text}</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 8,
              gap: 8,
            }}
          >
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
              {lang === 'en'
                ? `Progress: ${traceIdx}/${totalStrokes}${mistakeCount > 0 ? ` · Mistakes: ${mistakeCount}` : ''}`
                : lang === 'ja'
                ? `進捗: ${traceIdx}/${totalStrokes}画${mistakeCount > 0 ? ` · ミス: ${mistakeCount}` : ''}`
                : `Tiến độ: ${traceIdx}/${totalStrokes} nét${mistakeCount > 0 ? ` · Lỗi nét: ${mistakeCount}` : ''}`}
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {mode === 'memory' && traceIdx < totalStrokes && (
                <button
                  className="btn btn-sm btn-secondary"
                  type="button"
                  onClick={() => setPeekGuide((p) => !p)}
                >
                  {peekGuide ? <EyeOff size={14} /> : <Eye size={14} />}
                  {peekGuide ? t('hideHint') : t('showHint')}
                </button>
              )}
              <button className="btn btn-sm btn-secondary" type="button" onClick={resetPractice}>
                <RotateCcw size={14} /> {t('traceAgain')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step-by-Step 1, 2, 3, 4 Breakdown Strip */}
      <div style={{ marginTop: 14 }}>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ padding: '4px 6px', fontSize: 12, fontWeight: 700 }}
          onClick={() => setShowStepStrip((v) => !v)}
        >
          {showStepStrip ? '▼' : '▶'} {t('stepBreakdown', { n: totalStrokes })}
        </button>

        {showStepStrip && (
          <div className="step-strip" style={{ maxHeight: 230, overflowY: 'auto', paddingRight: 2 }}>
            {paths.map((_, stepIdx) => {
              const stepNum = stepIdx + 1;
              const isSelected =
                mode === 'animate' ? isStepping && activeStepForAnim === stepNum : traceIdx === stepIdx;
              return (
                <button
                  key={`step-card-${stepNum}`}
                  type="button"
                  className={`step-mini-card ${isSelected ? 'active' : ''}`}
                  onClick={() => {
                    setMode('animate');
                    setIsPlaying(false);
                    setIsStepping(true);
                    setAnimStep(stepNum);
                  }}
                  title={`${t('stepLabel', { n: stepNum })} / ${totalStrokes}`}
                >
                  <svg viewBox="-3 -3 115 115" width="52" height="52">
                    {paths.slice(0, stepNum).map((d, idx) => (
                      <path
                        key={idx}
                        d={d}
                        fill="none"
                        stroke={idx === stepIdx ? 'var(--accent)' : 'var(--text)'}
                        strokeWidth={idx === stepIdx ? '5.6' : '3.8'}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={idx === stepIdx ? 1 : 0.72}
                      />
                    ))}
                    {strokeMeta[stepIdx] && (
                      <text
                        x={strokeMeta[stepIdx].labelX}
                        y={strokeMeta[stepIdx].labelY}
                        fontSize="11"
                        fontWeight="800"
                        textAnchor={strokeMeta[stepIdx].isOfficial ? 'start' : 'middle'}
                        fill="var(--accent)"
                        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
                      >
                        {stepNum}
                      </text>
                    )}
                  </svg>
                  <span className="step-mini-label">{t('stepLabel', { n: stepNum })}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
