// Authentic 2026 KanjiVG SVG stroke paths & hand-placed stroke number coordinates for all 2,185 Kanji (CC BY-SA 3.0)
import rawStrokes from './kanjiStrokes.json';
import rawStrokeNumbers from './kanjiStrokeNumbers.json';

export const KANJI_STROKES: Record<string, string[]> = rawStrokes as Record<string, string[]>;
export const KANJI_STROKE_NUMBERS: Record<string, Array<[number, number]>> =
  rawStrokeNumbers as unknown as Record<string, Array<[number, number]>>;
