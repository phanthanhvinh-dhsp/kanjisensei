import { KanjiProgress, MasteryStatus, ReviewRating } from '../types/tracking';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export function createInitialProgress(kanjiId: string): KanjiProgress {
  return {
    kanjiId,
    status: 'new',
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: 0,
    firstLearnedAt: null,
    lastReviewedAt: null,
    meaningStats: { attempts: 0, correct: 0 },
    onyomiStats: { attempts: 0, correct: 0 },
    kunyomiStats: { attempts: 0, correct: 0 },
    writingStats: { attempts: 0, correct: 0 },
    vocabContextStats: { attempts: 0, correct: 0 },
    avgResponseMs: 0,
    totalReviews: 0,
    userNote: '',
    bookmarked: false,
  };
}

export function getOverallAccuracy(p: KanjiProgress): number {
  const attempts =
    p.meaningStats.attempts +
    p.onyomiStats.attempts +
    p.kunyomiStats.attempts +
    p.writingStats.attempts +
    p.vocabContextStats.attempts;
  const correct =
    p.meaningStats.correct +
    p.onyomiStats.correct +
    p.kunyomiStats.correct +
    p.writingStats.correct +
    p.vocabContextStats.correct;
  if (attempts === 0) return 0;
  return Math.round((correct / attempts) * 100);
}

export function computeMasteryStatus(p: KanjiProgress): MasteryStatus {
  if (!p.firstLearnedAt && p.totalReviews === 0) return 'new';
  const acc = getOverallAccuracy(p);
  if (p.intervalDays >= 21 && p.repetitions >= 4 && acc >= 80) {
    return 'mastered';
  }
  if (p.intervalDays >= 5 && p.repetitions >= 2) {
    return 'review';
  }
  return 'learning';
}

export function previewNextIntervals(
  p: KanjiProgress,
  lang: 'vi' | 'en' | 'ja' = 'vi'
): Record<ReviewRating, string> {
  const now = Date.now();
  const labels = {} as Record<ReviewRating, string>;
  ([1, 2, 3, 4] as ReviewRating[]).forEach((rating) => {
    const next = applySrsReview(p, rating, undefined, undefined, now);
    const diffMs = Math.max(0, next.dueAt - now);
    if (diffMs < 60 * MINUTE_MS) {
      const m = Math.max(1, Math.round(diffMs / MINUTE_MS));
      labels[rating] = lang === 'en' ? `${m} min` : lang === 'ja' ? `${m}分` : `${m} phút`;
    } else if (diffMs < 24 * 60 * MINUTE_MS) {
      const h = Math.round(diffMs / (60 * MINUTE_MS));
      labels[rating] = lang === 'en' ? `${h}h` : lang === 'ja' ? `${h}時間` : `${h} giờ`;
    } else {
      const days = Math.round(diffMs / DAY_MS);
      labels[rating] = lang === 'en' ? `${days}d` : lang === 'ja' ? `${days}日` : `${days} ngày`;
    }
  });
  return labels;
}

export type SkillKind = 'meaning' | 'onyomi' | 'kunyomi' | 'writing' | 'vocab';

/**
 * Enhanced SM-2 / FSRS-inspired Spaced Repetition update.
 * - Rating 1 (Quên): resets repetitions, increments lapses, schedules in 10 minutes
 * - Rating 2 (Khó): reduces ease slightly, shortens growth
 * - Rating 3 (Tốt): standard optimal retention interval
 * - Rating 4 (Rất dễ): boosts ease and interval
 */
export function applySrsReview(
  prev: KanjiProgress,
  rating: ReviewRating,
  skill?: SkillKind,
  responseMs?: number,
  now: number = Date.now()
): KanjiProgress {
  const next: KanjiProgress = {
    ...prev,
    meaningStats: { ...prev.meaningStats },
    onyomiStats: { ...prev.onyomiStats },
    kunyomiStats: { ...prev.kunyomiStats },
    writingStats: { ...prev.writingStats },
    vocabContextStats: { ...prev.vocabContextStats },
  };

  if (!next.firstLearnedAt) {
    next.firstLearnedAt = now;
  }
  next.lastReviewedAt = now;
  next.totalReviews += 1;

  const isCorrect = rating >= 2;
  if (skill) {
    const map = {
      meaning: next.meaningStats,
      onyomi: next.onyomiStats,
      kunyomi: next.kunyomiStats,
      writing: next.writingStats,
      vocab: next.vocabContextStats,
    }[skill];
    map.attempts += 1;
    if (isCorrect) map.correct += 1;
  }

  if (responseMs && responseMs > 0 && responseMs < 60000) {
    next.avgResponseMs =
      next.avgResponseMs === 0
        ? Math.round(responseMs)
        : Math.round(next.avgResponseMs * 0.7 + responseMs * 0.3);
  }

  if (rating === 1) {
    // Forgot -> relearn quickly (10 minutes)
    if (next.repetitions > 0) {
      next.lapses += 1;
    }
    next.repetitions = 0;
    next.intervalDays = 0;
    next.easeFactor = Math.max(1.3, Number((next.easeFactor - 0.22).toFixed(2)));
    next.dueAt = now + 10 * MINUTE_MS;
  } else if (rating === 2) {
    // Hard
    next.easeFactor = Math.max(1.3, Number((next.easeFactor - 0.14).toFixed(2)));
    if (next.repetitions === 0) {
      next.intervalDays = 0.5; // 12 hours
      next.repetitions = 1;
      next.dueAt = now + 12 * 60 * MINUTE_MS;
    } else {
      const nextDays = Math.max(1, Math.round(next.intervalDays * 1.2));
      next.intervalDays = nextDays;
      next.repetitions += 1;
      next.dueAt = now + nextDays * DAY_MS;
    }
  } else if (rating === 3) {
    // Good
    if (next.repetitions === 0) {
      next.intervalDays = 1;
    } else if (next.repetitions === 1) {
      next.intervalDays = 4;
    } else if (next.repetitions === 2) {
      next.intervalDays = 10;
    } else {
      next.intervalDays = Math.min(180, Math.round(next.intervalDays * next.easeFactor));
    }
    next.repetitions += 1;
    next.dueAt = now + next.intervalDays * DAY_MS;
  } else {
    // Easy (4)
    next.easeFactor = Math.min(3.0, Number((next.easeFactor + 0.15).toFixed(2)));
    if (next.repetitions === 0) {
      next.intervalDays = 3;
    } else if (next.repetitions === 1) {
      next.intervalDays = 8;
    } else {
      next.intervalDays = Math.min(240, Math.round(next.intervalDays * next.easeFactor * 1.3));
    }
    next.repetitions += 1;
    next.dueAt = now + next.intervalDays * DAY_MS;
  }

  next.status = computeMasteryStatus(next);
  return next;
}

export function isDueForReview(p: KanjiProgress | undefined, now: number = Date.now()): boolean {
  if (!p || p.status === 'new') return false;
  return p.dueAt <= now;
}

export function isWeakKanji(p: KanjiProgress | undefined): boolean {
  if (!p || p.totalReviews === 0) return false;
  const acc = getOverallAccuracy(p);
  return p.lapses >= 2 || (p.totalReviews >= 2 && acc < 72);
}

export function formatDueRelative(
  dueAt: number,
  now: number = Date.now(),
  lang: 'vi' | 'en' | 'ja' = 'vi'
): string {
  if (!dueAt) return lang === 'en' ? 'New' : lang === 'ja' ? '未学習' : 'Chưa học';
  const diff = dueAt - now;
  if (diff <= 0) {
    const overdueHours = Math.floor(Math.abs(diff) / (60 * MINUTE_MS));
    if (overdueHours < 1) return lang === 'en' ? 'Due now' : lang === 'ja' ? '今すぐ復習' : 'Cần ôn ngay';
    if (overdueHours < 24) {
      return lang === 'en'
        ? `${overdueHours}h overdue`
        : lang === 'ja'
        ? `${overdueHours}時間超過`
        : `Quá hạn ${overdueHours} giờ`;
    }
    const d = Math.floor(overdueHours / 24);
    return lang === 'en' ? `${d}d overdue` : lang === 'ja' ? `${d}日超過` : `Quá hạn ${d} ngày`;
  }
  if (diff < 60 * MINUTE_MS) {
    const m = Math.ceil(diff / MINUTE_MS);
    return lang === 'en' ? `In ${m}m` : lang === 'ja' ? `${m}分後` : `Sau ${m} phút`;
  }
  if (diff < DAY_MS) {
    const h = Math.ceil(diff / (60 * MINUTE_MS));
    return lang === 'en' ? `In ${h}h` : lang === 'ja' ? `${h}時間後` : `Sau ${h} giờ`;
  }
  const d = Math.ceil(diff / DAY_MS);
  return lang === 'en' ? `In ${d}d` : lang === 'ja' ? `${d}日後` : `Sau ${d} ngày`;
}
