import { ALL_KANJI, KANJI_BY_ID } from '../data';
import {
  DailyStat,
  KanjiProgress,
  LearnerStore,
  MistakeCategory,
  MistakeEvent,
  ReviewRating,
  StudySessionRecord,
  UserSettings,
} from '../types/tracking';
import { getDateKey } from './analytics';
import { applySrsReview, createInitialProgress, SkillKind } from './srs';

const STORAGE_KEY = 'kanji_sensei_learner_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  learnerName: 'Người học tiếng Nhật',
  bio: '',
  avatarDataUrl: undefined,
  language: 'vi',
  targetJlpt: 'N5',
  dailyNewGoal: 5,
  dailyReviewGoal: 20,
  theme: 'light',
  autoPlayAudio: false,
  showHanVietHint: true,
};

export function createEmptyStore(): LearnerStore {
  return {
    version: 1,
    createdAt: Date.now(),
    settings: { ...DEFAULT_SETTINGS },
    progress: {},
    mistakes: [],
    dailyStats: {},
    sessions: [],
    customDecks: [],
  };
}

export function loadStore(): LearnerStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyStore();
    const parsed = JSON.parse(raw) as Partial<LearnerStore>;
    return {
      version: 1,
      createdAt: parsed.createdAt || Date.now(),
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      progress: parsed.progress || {},
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
      dailyStats: parsed.dailyStats || {},
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return createEmptyStore();
  }
}

export function saveStore(store: LearnerStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch (err) {
    console.warn('Could not persist KanjiSensei store:', err);
  }
}

export function recordReviewAction(
  store: LearnerStore,
  params: {
    kanjiId: string;
    rating: ReviewRating;
    skill: SkillKind;
    responseMs?: number;
    mistake?: { category: MistakeCategory; detail: string; confusedWith?: string };
    isWritingPractice?: boolean;
  }
): { nextStore: LearnerStore; createdMistake?: MistakeEvent; prevStatus: string; nextStatus: string } {
  const now = Date.now();
  const prev = store.progress[params.kanjiId] || createInitialProgress(params.kanjiId);
  const prevStatus = prev.status;
  const wasNew = prev.status === 'new';
  const nextProg = applySrsReview(prev, params.rating, params.skill, params.responseMs, now);

  const dateKey = getDateKey(now);
  const existingDay: DailyStat = store.dailyStats[dateKey] || {
    date: dateKey,
    reviewsCount: 0,
    newLearnedCount: 0,
    correctCount: 0,
    wrongCount: 0,
    studySeconds: 0,
    writingPractices: 0,
  };

  const isCorrect = params.rating >= 2;
  const updatedDay: DailyStat = {
    ...existingDay,
    reviewsCount: existingDay.reviewsCount + 1,
    newLearnedCount: existingDay.newLearnedCount + (wasNew ? 1 : 0),
    correctCount: existingDay.correctCount + (isCorrect ? 1 : 0),
    wrongCount: existingDay.wrongCount + (isCorrect ? 0 : 1),
    studySeconds: existingDay.studySeconds + Math.min(60, Math.max(4, Math.round((params.responseMs || 6000) / 1000))),
    writingPractices: existingDay.writingPractices + (params.isWritingPractice ? 1 : 0),
  };

  let createdMistake: MistakeEvent | undefined;
  let nextMistakes = store.mistakes;
  if (!isCorrect && params.mistake) {
    const k = KANJI_BY_ID[params.kanjiId];
    createdMistake = {
      id: `m_${now}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: now,
      kanjiId: params.kanjiId,
      jlpt: k?.jlpt || 'N5',
      category: params.mistake.category,
      detail: params.mistake.detail,
      confusedWith: params.mistake.confusedWith,
    };
    nextMistakes = [createdMistake, ...store.mistakes].slice(0, 600);
  }

  const nextStore: LearnerStore = {
    ...store,
    progress: {
      ...store.progress,
      [params.kanjiId]: nextProg,
    },
    mistakes: nextMistakes,
    dailyStats: {
      ...store.dailyStats,
      [dateKey]: updatedDay,
    },
  };

  return { nextStore, createdMistake, prevStatus, nextStatus: nextProg.status };
}

export function appendSessionRecord(store: LearnerStore, session: StudySessionRecord): LearnerStore {
  return {
    ...store,
    sessions: [session, ...store.sessions].slice(0, 100),
  };
}

export function exportStoreToJson(store: LearnerStore): void {
  const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kanjisensei-backup-${getDateKey()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Generates a realistic 14-day learner profile so users can immediately experience
 * strict tracking, SRS due queues, strengths/weaknesses diagnostics, and mistake patterns.
 */
export function buildDemoLearnerStore(): LearnerStore {
  const now = Date.now();
  const DAY = 86400000;
  const store = createEmptyStore();
  store.createdAt = now - 18 * DAY;
  store.settings = {
    ...DEFAULT_SETTINGS,
    learnerName: 'Minh Anh (Hồ sơ mẫu)',
    targetJlpt: 'N4',
    dailyNewGoal: 5,
    dailyReviewGoal: 20,
  };

  // Mastered N5 (22 chars)
  const n5Mastered = ['一', '二', '三', '人', '日', '月', '火', '水', '木', '金', '土', '山', '川', '田', '口', '目', '手', '足', '力', '学', '校', '休'];
  // Reviewing / Due N5 (8 chars)
  const n5Review = ['先', '生', '見', '行', '来', '食', '飲', '話'];
  // Learning / Weak N5 (5 chars)
  const n5Weak = ['読', '書', '聞', '時', '間'];
  // N4 active study (12 chars)
  const n4Good = ['思', '知', '歩', '走', '働', '勉'];
  const n4Weak = ['持', '待', '強', '習', '試', '験'];
  // N3 preview (5 chars)
  const n3Start = ['感', '覚', '認', '確', '信'];

  const makeProg = (
    id: string,
    opts: Partial<KanjiProgress> & { accBias: number; daysUntilDue: number; reps: number; interval: number; lapses?: number }
  ): KanjiProgress => {
    const base = createInitialProgress(id);
    const attM = Math.max(3, opts.reps + 1);
    const attOn = Math.max(2, opts.reps);
    const attKun = Math.max(2, opts.reps - 1);
    const attW = Math.max(2, Math.floor(opts.reps * 0.8));
    const attV = Math.max(2, Math.floor(opts.reps * 0.9));
    const corr = (a: number, bias: number) => Math.min(a, Math.max(0, Math.round(a * bias)));
    const p: KanjiProgress = {
      ...base,
      easeFactor: opts.lapses && opts.lapses >= 2 ? 1.85 : 2.55,
      intervalDays: opts.interval,
      repetitions: opts.reps,
      lapses: opts.lapses || 0,
      dueAt: now + opts.daysUntilDue * DAY,
      firstLearnedAt: now - (14 + (id.codePointAt(0)! % 5)) * DAY,
      lastReviewedAt: now - Math.max(1, Math.abs(opts.daysUntilDue)) * DAY,
      meaningStats: { attempts: attM, correct: corr(attM, Math.min(1, opts.accBias + 0.08)) },
      onyomiStats: { attempts: attOn, correct: corr(attOn, opts.accBias - 0.06) },
      kunyomiStats: { attempts: attKun, correct: corr(attKun, opts.accBias - 0.09) },
      writingStats: { attempts: attW, correct: corr(attW, opts.accBias - 0.04) },
      vocabContextStats: { attempts: attV, correct: corr(attV, opts.accBias) },
      avgResponseMs: opts.accBias > 0.85 ? 2150 : 4450,
      totalReviews: attM + attOn + attKun,
      status: opts.interval >= 21 && opts.reps >= 4 && opts.accBias >= 0.8 ? 'mastered' : opts.interval >= 5 ? 'review' : 'learning',
    };
    return p;
  };

  n5Mastered.forEach((id, i) => {
    store.progress[id] = makeProg(id, { accBias: 0.94, daysUntilDue: 5 + (i % 14), reps: 6, interval: 28 });
  });
  n5Review.forEach((id, i) => {
    store.progress[id] = makeProg(id, { accBias: 0.84, daysUntilDue: i < 4 ? -1 : 3, reps: 3, interval: 9 });
  });
  n5Weak.forEach((id, i) => {
    store.progress[id] = makeProg(id, { accBias: 0.62, daysUntilDue: -1, reps: 1, interval: 1, lapses: 2 + (i % 2) });
  });
  n4Good.forEach((id, i) => {
    store.progress[id] = makeProg(id, { accBias: 0.86, daysUntilDue: i < 2 ? 0 : 4, reps: 3, interval: 8 });
  });
  n4Weak.forEach((id, i) => {
    store.progress[id] = makeProg(id, { accBias: 0.56, daysUntilDue: -2, reps: 1, interval: 1, lapses: 2 + (i % 2) });
  });
  n3Start.forEach((id, i) => {
    store.progress[id] = makeProg(id, { accBias: 0.74, daysUntilDue: i < 2 ? 0 : 2, reps: 2, interval: 3, lapses: i % 2 });
  });

  // Rich realistic mistake log so diagnosis is insightful
  const demoMistakes: Array<Omit<MistakeEvent, 'id'>> = [
    { timestamp: now - 1 * DAY, kanjiId: '持', jlpt: 'N4', category: 'visual_confusion', confusedWith: '待', detail: 'Nhầm 持 (TRÌ - cầm tay, bộ 扌) với 待 (ĐÃI - chờ đợi, bộ 彳).' },
    { timestamp: now - 2 * DAY, kanjiId: '待', jlpt: 'N4', category: 'visual_confusion', confusedWith: '持', detail: 'Chọn nhầm 持 thay vì 待 trong câu 「ちょっと待ってください」.' },
    { timestamp: now - 3 * DAY, kanjiId: '持', jlpt: 'N4', category: 'visual_confusion', confusedWith: '待', detail: 'Nhầm mặt chữ giữa 持 (cầm) và 待 (chờ).' },
    { timestamp: now - 1 * DAY, kanjiId: '聞', jlpt: 'N5', category: 'visual_confusion', confusedWith: '間', detail: 'Nhầm 聞 (VĂN - bộ Nhĩ 耳 bên trong 門) với 間 (GIAN - bộ Nhật 日).' },
    { timestamp: now - 1 * DAY, kanjiId: '読', jlpt: 'N5', category: 'reading_on_kun', detail: 'Đọc nhầm âm Kun よむ thành âm On ドク trong câu đọc động từ 読む.' },
    { timestamp: now - 2 * DAY, kanjiId: '強', jlpt: 'N4', category: 'reading_on_kun', detail: 'Nhầm cách đọc 勉強 (べんきょう) với âm Kun つよい.' },
    { timestamp: now - 2 * DAY, kanjiId: '時', jlpt: 'N5', category: 'reading_on_kun', detail: 'Quên cách đọc đặc biệt 時計 (とけい), chọn nhầm じけい.' },
    { timestamp: now - 3 * DAY, kanjiId: '習', jlpt: 'N4', category: 'reading_on_kun', detail: 'Nhầm 練習 (れんしゅう) sang âm Kun ならう.' },
    { timestamp: now - 4 * DAY, kanjiId: '間', jlpt: 'N5', category: 'reading_on_kun', detail: 'Đọc nhầm 間に合う (まにあう) thành かんにあう.' },
    { timestamp: now - 1 * DAY, kanjiId: '験', jlpt: 'N4', category: 'stroke_order', detail: 'Sai thứ tự nét phần phải (僉) khi tập viết chữ 験 (18 nét).' },
    { timestamp: now - 2 * DAY, kanjiId: '試', jlpt: 'N4', category: 'stroke_order', detail: 'Viết nhầm thứ tự nét phẩy của bộ 式 trong chữ 試 (13 nét).' },
    { timestamp: now - 4 * DAY, kanjiId: '書', jlpt: 'N5', category: 'stroke_order', detail: 'Vẽ nét sổ thẳng giữa trước khi hoàn thành các nét ngang phần trên.' },
    { timestamp: now - 3 * DAY, kanjiId: '覚', jlpt: 'N3', category: 'meaning_recall', detail: 'Nhầm nghĩa chữ 覚 (GIÁC - ghi nhớ/tỉnh giấc) với chữ 学 (HỌC).' },
    { timestamp: now - 5 * DAY, kanjiId: '確', jlpt: 'N3', category: 'vocab_context', detail: 'Chưa phân biệt rõ 確認 (xác nhận) và 正確 (chính xác) trong câu ví dụ.' },
  ];

  store.mistakes = demoMistakes.map((m, idx) => ({ ...m, id: `demo_m_${idx}` }));

  // 14 days of realistic daily heatmap + active 9-day streak
  const activityPattern = [12, 18, 9, 0, 15, 22, 16, 11, 26, 19, 14, 28, 21, 16];
  activityPattern.forEach((cnt, idx) => {
    const daysAgo = activityPattern.length - 1 - idx;
    const key = getDateKey(now - daysAgo * DAY);
    if (cnt > 0) {
      store.dailyStats[key] = {
        date: key,
        reviewsCount: Math.round(cnt * 0.72),
        newLearnedCount: Math.max(1, Math.round(cnt * 0.16)),
        correctCount: Math.round(cnt * 0.8),
        wrongCount: Math.max(1, Math.round(cnt * 0.2)),
        studySeconds: cnt * 42,
        writingPractices: Math.max(1, Math.round(cnt * 0.25)),
      };
    }
  });

  store.sessions = [
    {
      id: 'demo_s_1',
      mode: 'srs_due',
      startedAt: now - 3 * 3600000,
      finishedAt: now - 2.8 * 3600000,
      durationSec: 460,
      totalItems: 14,
      correctCount: 11,
      wrongCount: 3,
      mistakeIds: ['demo_m_0', 'demo_m_4', 'demo_m_9'],
      kanjiIds: ['持', '待', '読', '書', '聞', '験', '思', '知'],
      newlyLearnedIds: [],
      masteredIds: ['学', '校'],
    },
    {
      id: 'demo_s_2',
      mode: 'guided_new',
      startedAt: now - 26 * 3600000,
      finishedAt: now - 25.6 * 3600000,
      durationSec: 620,
      totalItems: 5,
      correctCount: 4,
      wrongCount: 1,
      mistakeIds: ['demo_m_5'],
      kanjiIds: ['感', '覚', '認', '確', '信'],
      newlyLearnedIds: ['感', '覚', '認', '確', '信'],
      masteredIds: [],
    },
  ];

  // Ensure every kanji exists cleanly when looked up
  void ALL_KANJI;
  return store;
}
