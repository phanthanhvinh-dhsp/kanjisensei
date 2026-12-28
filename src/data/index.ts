import { JlptLevel, KanjiItem } from '../types/kanji';
import rawCatalog from './kanjiCatalog.json';
import { KANJI_STROKE_NUMBERS, KANJI_STROKES } from './kanjiStrokes';
import { RADICAL_DICT } from './radicals';
import { SIMILAR_KANJI_GROUPS, SimilarKanjiGroup } from './similarGroups';

export { RADICAL_DICT, SIMILAR_KANJI_GROUPS };
export type { SimilarKanjiGroup };

export const JLPT_LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export const JLPT_META: Record<
  JlptLevel,
  { label: string; subtitle: string; color: string; bg: string; targetHours: string }
> = {
  N5: {
    label: 'JLPT N5',
    subtitle: '80 Hán tự N5',
    color: '#0E9F6E',
    bg: 'rgba(14, 159, 110, 0.11)',
    targetHours: '1–2 tháng',
  },
  N4: {
    label: 'JLPT N4',
    subtitle: '167 Hán tự N4',
    color: '#2563EB',
    bg: 'rgba(37, 99, 235, 0.11)',
    targetHours: '2–3 tháng',
  },
  N3: {
    label: 'JLPT N3',
    subtitle: '369 Hán tự N3',
    color: '#D97706',
    bg: 'rgba(217, 119, 6, 0.12)',
    targetHours: '3–4 tháng',
  },
  N2: {
    label: 'JLPT N2',
    subtitle: '365 Hán tự N2',
    color: '#6D28D9',
    bg: 'rgba(109, 40, 217, 0.11)',
    targetHours: '4–5 tháng',
  },
  N1: {
    label: 'JLPT N1',
    subtitle: '1.204 Hán tự N1',
    color: '#163A70',
    bg: 'rgba(22, 58, 112, 0.11)',
    targetHours: '6+ tháng',
  },
};

export const ALL_KANJI: KanjiItem[] = rawCatalog as KanjiItem[];

export const KANJI_BY_ID: Record<string, KanjiItem> = Object.fromEntries(
  ALL_KANJI.map((item) => [item.id, item])
);

export const KANJI_BY_LEVEL: Record<JlptLevel, KanjiItem[]> = {
  N5: ALL_KANJI.filter((k) => k.jlpt === 'N5'),
  N4: ALL_KANJI.filter((k) => k.jlpt === 'N4'),
  N3: ALL_KANJI.filter((k) => k.jlpt === 'N3'),
  N2: ALL_KANJI.filter((k) => k.jlpt === 'N2'),
  N1: ALL_KANJI.filter((k) => k.jlpt === 'N1'),
};

export const SIMILAR_GROUP_BY_ID: Record<string, SimilarKanjiGroup> = Object.fromEntries(
  SIMILAR_KANJI_GROUPS.map((g) => [g.id, g])
);

export function getStrokePaths(kanjiId: string): string[] {
  return KANJI_STROKES[kanjiId] || [];
}

export function getStrokeNumberPositions(kanjiId: string): Array<[number, number]> {
  return KANJI_STROKE_NUMBERS[kanjiId] || [];
}

export function getAllTopics(): string[] {
  return Array.from(new Set(ALL_KANJI.map((k) => k.topic)));
}
