import React from 'react';
import { getStrokeNumberPositions, getStrokePaths } from '../data';

interface KanjiStrokeDiagramProps {
  kanjiId: string;
  size?: number;
  showNumbers?: boolean;
  showGrid?: boolean;
  highlightStroke?: number; // 1-based optional stroke to highlight in Navy
  className?: string;
}

/**
 * Clean textbook-style KanjiVG stroke diagram with exact official hand-placed
 * stroke numbers (1, 2, 3, 4...) — zero number collisions and crisp ink strokes.
 */
export const KanjiStrokeDiagram: React.FC<KanjiStrokeDiagramProps> = ({
  kanjiId,
  size = 110,
  showNumbers = true,
  showGrid = false,
  highlightStroke,
  className,
}) => {
  const paths = getStrokePaths(kanjiId);
  const numPos = getStrokeNumberPositions(kanjiId);
  const total = paths.length;

  if (total === 0) {
    return (
      <div
        className={`jp-serif ${className || ''}`}
        style={{
          width: size,
          height: size,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: Math.round(size * 0.62),
          fontWeight: 700,
          lineHeight: 1,
        }}
      >
        {kanjiId}
      </div>
    );
  }

  const strokeWidth = total > 20 ? 3.1 : total > 13 ? 3.5 : 3.9;
  const numFontSize = total > 20 ? 6.4 : total > 13 ? 7.2 : 8.1;

  return (
    <svg
      viewBox="-3 -3 115 115"
      width={size}
      height={size}
      className={className}
      style={{ display: 'block', flexShrink: 0 }}
      role="img"
      aria-label={`Thứ tự nét viết chữ ${kanjiId} (${total} nét)`}
    >
      {showGrid && (
        <>
          <line x1="54.5" y1="0" x2="54.5" y2="109" stroke="var(--border)" strokeWidth="0.8" strokeDasharray="3 3" />
          <line x1="0" y1="54.5" x2="109" y2="54.5" stroke="var(--border)" strokeWidth="0.8" strokeDasharray="3 3" />
        </>
      )}

      {/* Clean crisp KanjiVG ink strokes */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {paths.map((d, i) => {
          const isHighlighted = highlightStroke === i + 1;
          return (
            <path
              key={i}
              d={d}
              stroke={isHighlighted ? 'var(--accent)' : 'var(--text)'}
              strokeWidth={isHighlighted ? strokeWidth + 0.9 : strokeWidth}
            />
          );
        })}
      </g>

      {/* Official KanjiVG hand-placed stroke numbers (1, 2, 3...) */}
      {showNumbers && numPos.length > 0 && (
        <g
          style={{
            fontFamily: 'Arial, Helvetica, "Be Vietnam Pro", sans-serif',
            fontWeight: 600,
            userSelect: 'none',
            pointerEvents: 'none',
          }}
        >
          {numPos.map(([x, y], i) => {
            const isHighlighted = highlightStroke === i + 1;
            return (
              <text
                key={i}
                x={x}
                y={y}
                fontSize={numFontSize}
                fill={isHighlighted ? 'var(--accent)' : 'var(--text-secondary)'}
                fontWeight={isHighlighted ? 800 : 600}
              >
                {i + 1}
              </text>
            );
          })}
        </g>
      )}
    </svg>
  );
};
