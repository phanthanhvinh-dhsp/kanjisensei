export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export interface RadicalInfo {
  symbol: string;
  name: string;
  meaning: string;
}

export interface ReadingItem {
  kana: string;
  romaji: string;
}

export interface VocabItem {
  word: string;
  reading: string;
  hanViet?: string;
  meaning: string;
  partOfSpeech: string;
  readingKind: 'on' | 'kun' | 'mixed';
}

export interface GrammarExample {
  sentence: string;
  reading: string;
  translation: string;
  grammarPoint: string;
  grammarNote: string;
}

export interface KanjiItem {
  id: string;
  char: string;
  jlpt: JlptLevel;
  hanViet: string;
  meaning: string;
  strokeCount: number;
  topic: string;
  grade?: number;
  freq?: number;
  pdfPages?: number[];
  similarGroupIds?: string[];
  radicals: RadicalInfo[];
  mnemonic: string;
  onyomi: ReadingItem[];
  kunyomi: ReadingItem[];
  readingTip: string;
  vocab: VocabItem[];
  grammarExample: GrammarExample;
  confusableWith: string[];
}
