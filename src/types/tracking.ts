import { JlptLevel } from './kanji';

export type MasteryStatus = 'new' | 'learning' | 'review' | 'mastered';

export type MistakeCategory =
  | 'reading_on_kun'
  | 'meaning_recall'
  | 'visual_confusion'
  | 'stroke_order'
  | 'vocab_context';

export type ReviewRating = 1 | 2 | 3 | 4; // 1=Quên, 2=Khó, 3=Tốt, 4=Rất dễ

export interface SkillStat {
  attempts: number;
  correct: number;
}

export interface KanjiProgress {
  kanjiId: string;
  status: MasteryStatus;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  dueAt: number;
  firstLearnedAt: number | null;
  lastReviewedAt: number | null;
  meaningStats: SkillStat;
  onyomiStats: SkillStat;
  kunyomiStats: SkillStat;
  writingStats: SkillStat;
  vocabContextStats: SkillStat;
  avgResponseMs: number;
  totalReviews: number;
  userNote: string;
  bookmarked: boolean;
}

export interface MistakeEvent {
  id: string;
  timestamp: number;
  kanjiId: string;
  jlpt: JlptLevel;
  category: MistakeCategory;
  detail: string;
  confusedWith?: string;
}

export interface DailyStat {
  date: string; // YYYY-MM-DD
  reviewsCount: number;
  newLearnedCount: number;
  correctCount: number;
  wrongCount: number;
  studySeconds: number;
  writingPractices: number;
}

export type StudyMode =
  | 'srs_due'
  | 'guided_new'
  | 'flashcard'
  | 'typing_recall'
  | 'context_quiz'
  | 'writing_drill'
  | 'weakness_clinic';

export interface CustomKanjiDeck {
  id: string;
  name: string;
  kanjiIds: string[];
  createdAt: number;
}

export interface StudySessionRecord {
  id: string;
  mode: StudyMode;
  startedAt: number;
  finishedAt: number;
  durationSec: number;
  totalItems: number;
  correctCount: number;
  wrongCount: number;
  mistakeIds: string[];
  kanjiIds: string[];
  newlyLearnedIds: string[];
  masteredIds: string[];
}

export type AppLanguage = 'vi' | 'en' | 'ja';

export interface LocalizedText {
  vi: string;
  en: string;
  ja: string;
}

export interface AgentProgressNote {
  id: string;
  generatedAt: number;
  trigger: 'session_complete' | 'review_update' | 'manual_refresh' | 'auto_sync';
  sessionId?: string;
  sessionMode?: StudyMode;
  sessionAccuracy?: number;
  sessionItems?: number;
  newlyLearnedChars: string[];
  newlyMasteredChars: string[];
  weakCharsToWatch: string[];
  headline: LocalizedText;
  summary: LocalizedText;
  strengthPoint: LocalizedText;
  weaknessPoint: LocalizedText;
  nextAction: {
    label: LocalizedText;
    detail: LocalizedText;
    mode: StudyMode;
    targetLevel?: JlptLevel;
    targetKanjiIds?: string[];
  };
  metricsSnapshot: {
    masteredCount: number;
    learnedCount: number;
    dueNowCount: number;
    overallAccuracy: number;
    streak: number;
    totalReviews: number;
  };
}

export interface UserSettings {
  learnerName: string;
  bio?: string;
  avatarDataUrl?: string;
  language?: AppLanguage;
  targetJlpt: JlptLevel;
  dailyNewGoal: number;
  dailyReviewGoal: number;
  theme: 'light' | 'dark';
  autoPlayAudio: boolean;
  showHanVietHint: boolean;
}

export interface LearnerStore {
  version: number;
  createdAt: number;
  settings: UserSettings;
  progress: Record<string, KanjiProgress>;
  mistakes: MistakeEvent[];
  dailyStats: Record<string, DailyStat>;
  sessions: StudySessionRecord[];
  customDecks?: CustomKanjiDeck[];
  customKanjiNotesCount?: number;
  agentNote?: AgentProgressNote;
  agentHistory?: AgentProgressNote[];
}
