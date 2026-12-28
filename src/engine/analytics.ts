import { ALL_KANJI, JLPT_LEVELS, KANJI_BY_ID, KANJI_BY_LEVEL } from '../data';
import rawMeaningsEn from '../data/kanjiMeaningsEn.json';
import { JlptLevel, KanjiItem } from '../types/kanji';
import {
  AppLanguage,
  DailyStat,
  KanjiProgress,
  LearnerStore,
  MistakeCategory,
} from '../types/tracking';
import { getOverallAccuracy, isDueForReview, isWeakKanji } from './srs';

const MEANINGS_EN: Record<string, string> = rawMeaningsEn as Record<string, string>;

export interface MistakeMeta {
  label: string;
  short: string;
  color: string;
  advice: string;
}

const MISTAKE_LABELS_I18N: Record<AppLanguage, Record<MistakeCategory, MistakeMeta>> = {
  vi: {
    reading_on_kun: {
      label: 'Nhầm âm On / âm Kun',
      short: 'Âm On/Kun',
      color: '#D97706',
      advice:
        'Ghi nhớ quy tắc vàng: 2+ chữ Hán ghép liền thường dùng Âm On; đứng độc lập hoặc kèm đuôi Hiragana (Okurigana) thường dùng Âm Kun. Hãy đọc to từ ghép 3 lần mỗi khi học.',
    },
    meaning_recall: {
      label: 'Quên nghĩa / Âm Hán Việt',
      short: 'Nghĩa & Hán Việt',
      color: '#DC2626',
      advice:
        'Áp dụng phương pháp Chiết tự bộ thủ kết hợp Âm Hán Việt: tưởng tượng câu chuyện hình ảnh từ các bộ cấu thành thay vì học vẹt mặt chữ.',
    },
    visual_confusion: {
      label: 'Nhầm mặt chữ gần giống',
      short: 'Nhầm mặt chữ',
      color: '#7C3AED',
      advice:
        'Đặt 2 chữ dễ nhầm cạnh nhau và tô đậm duy nhất bộ thủ khác biệt (ví dụ: 持 bộ Thủ 扌= cầm tay vs 待 bộ Xích 彳= bước chờ).',
    },
    stroke_order: {
      label: 'Sai nét / Thứ tự viết',
      short: 'Thứ tự nét',
      color: '#2563EB',
      advice:
        'Tuân thủ quy tắc "Trên trước dưới sau, trái trước phải sau, ngang trước sổ sau" và tập tô từng bước 1→2→3→4 ở chế độ Luyện viết để tạo trí nhớ cơ bắp.',
    },
    vocab_context: {
      label: 'Sai ngữ cảnh / Từ ghép thực dụng',
      short: 'Từ vựng & Ngữ pháp',
      color: '#0D9488',
      advice:
        'Học chữ Hán gắn trực tiếp với câu ngữ pháp ví dụ thay vì học chữ rời rạc; chú ý tự/tha động từ và trợ từ đi kèm.',
    },
  },
  en: {
    reading_on_kun: {
      label: "On'yomi / Kun'yomi confusion",
      short: 'On / Kun',
      color: '#D97706',
      advice:
        "Rule of thumb: 2+ Kanji compounds usually take On'yomi; standalone Kanji or words with Okurigana usually take Kun'yomi. Read key compounds aloud 3 times.",
    },
    meaning_recall: {
      label: 'Meaning recall lapse',
      short: 'Meaning',
      color: '#DC2626',
      advice:
        'Break the Kanji into its core radicals and anchor a vivid 3-second visual mnemonic instead of rote memorization.',
    },
    visual_confusion: {
      label: 'Look-alike Kanji confusion',
      short: 'Visual trap',
      color: '#7C3AED',
      advice:
        'Compare the pair side-by-side and highlight only the differing radical (e.g. 持 hand 扌 = hold vs. 待 step 彳 = wait).',
    },
    stroke_order: {
      label: 'Stroke order / direction error',
      short: 'Stroke order',
      color: '#2563EB',
      advice:
        'Follow top-to-bottom, left-to-right, horizontal-before-vertical rules and practice 1→2→3→4 tracing to build muscle memory.',
    },
    vocab_context: {
      label: 'Vocabulary / grammar context error',
      short: 'Vocab & Grammar',
      color: '#0D9488',
      advice:
        'Study each Kanji inside real JLPT example sentences rather than in isolation, paying close attention to particles and verb pairs.',
    },
  },
  ja: {
    reading_on_kun: {
      label: '音読み・訓読みの混同',
      short: '音・訓読み',
      color: '#D97706',
      advice:
        '漢字2字以上の熟語は「音読み」、単独や送り仮名がつく場合は「訓読み」が多いのが基本です。熟語を声に出して3回読みましょう。',
    },
    meaning_recall: {
      label: '意味・読みの忘却',
      short: '意味・記憶',
      color: '#DC2626',
      advice:
        '丸暗記を避け、部首の組み合わせとイメージ（成り立ち）を結びつけて記憶に定着させましょう。',
    },
    visual_confusion: {
      label: '似た漢字の取り違え',
      short: '類似漢字',
      color: '#7C3AED',
      advice:
        '間違いやすい2字を並べて、異なる部首だけに注目して区別しましょう（例: 持「扌＝手」vs 待「彳＝行く」）。',
    },
    stroke_order: {
      label: '書き順・筆順ミス',
      short: '書き順',
      color: '#2563EB',
      advice:
        '「上から下・左から右・横画から縦画」の原則を意識し、1→2→3→4のなぞり書き練習で手の記憶を定着させましょう。',
    },
    vocab_context: {
      label: '語彙・文脈での誤用',
      short: '語彙・文脈',
      color: '#0D9488',
      advice:
        '漢字単体ではなくJLPTの例文や熟語の中で覚え、助詞や自他動詞の使い分けも同時に確認しましょう。',
    },
  },
};

export const MISTAKE_LABELS: Record<MistakeCategory, MistakeMeta> = MISTAKE_LABELS_I18N.vi;

export function getMistakeLabel(category: MistakeCategory, lang: AppLanguage = 'vi'): MistakeMeta {
  return MISTAKE_LABELS_I18N[lang]?.[category] || MISTAKE_LABELS_I18N.vi[category];
}

export interface JlptLevelSummary {
  level: JlptLevel;
  total: number;
  mastered: number;
  review: number;
  learning: number;
  newCount: number;
  weakCount: number;
  dueCount: number;
  accuracy: number;
  completionPct: number;
}

export interface SkillAxis {
  key: 'meaning' | 'onyomi' | 'kunyomi' | 'writing' | 'vocab';
  label: string;
  attempts: number;
  correct: number;
  accuracy: number;
}

export interface InsightCard {
  id: string;
  title: string;
  detail: string;
  metric?: string;
  actionLabel?: string;
  actionType?: 'weakness_clinic' | 'writing_drill' | 'context_quiz' | 'srs_due' | 'guided_new' | 'open_kanji';
  targetKanjiIds?: string[];
  targetLevel?: JlptLevel;
}

export interface ConfusedPair {
  kanjiA: string;
  kanjiB: string;
  count: number;
}

export interface RadicalMastery {
  symbol: string;
  name: string;
  learnedCount: number;
  totalCount: number;
  accuracy: number;
}

export interface LearnerAnalytics {
  totalKanji: number;
  learnedCount: number;
  masteredCount: number;
  reviewCount: number;
  learningCount: number;
  dueNowCount: number;
  weakKanjiList: Array<{ kanji: KanjiItem; progress: KanjiProgress; accuracy: number; mistakeCount: number }>;
  overallAccuracy: number;
  totalReviews: number;
  totalMistakes: number;
  avgResponseMs: number;
  currentStreak: number;
  longestStreak: number;
  todayStat: DailyStat;
  jlptSummaries: JlptLevelSummary[];
  skillAxes: SkillAxis[];
  mistakeBreakdown: Array<{ category: MistakeCategory; count: number; pct: number }>;
  confusedPairs: ConfusedPair[];
  strongRadicals: RadicalMastery[];
  weakRadicals: RadicalMastery[];
  strengths: InsightCard[];
  weaknesses: InsightCard[];
  actionPlan: InsightCard[];
  heatmapDays: Array<{ date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }>;
}

export function getDateKey(ts: number = Date.now()): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeStreaks(dailyStats: Record<string, DailyStat>): { current: number; longest: number } {
  const activeDates = Object.values(dailyStats)
    .filter((d) => d.reviewsCount + d.newLearnedCount + d.writingPractices > 0)
    .map((d) => d.date)
    .sort();

  if (activeDates.length === 0) return { current: 0, longest: 0 };

  const set = new Set(activeDates);
  const today = new Date();
  let current = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const todayKey = getDateKey(cursor.getTime());
  if (!set.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (set.has(getDateKey(cursor.getTime()))) {
    current += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  let longest = 0;
  let run = 0;
  let prevTime: number | null = null;
  for (const dateStr of activeDates) {
    const [y, m, day] = dateStr.split('-').map(Number);
    const t = new Date(y, m - 1, day).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prevTime = t;
  }

  return { current, longest };
}

function buildHeatmap(dailyStats: Record<string, DailyStat>, weeks = 12) {
  const totalDays = weeks * 7;
  const result: Array<{ date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }> = [];
  const today = new Date();
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 86400000);
    const key = getDateKey(d.getTime());
    const stat = dailyStats[key];
    const count = stat ? stat.reviewsCount + stat.newLearnedCount + stat.writingPractices : 0;
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (count >= 25) level = 4;
    else if (count >= 14) level = 3;
    else if (count >= 6) level = 2;
    else if (count >= 1) level = 1;
    result.push({ date: key, count, level });
  }
  return result;
}

function shortKanjiGloss(k: KanjiItem | undefined, lang: AppLanguage): string {
  if (!k) return '';
  if (lang === 'en') return (MEANINGS_EN[k.id] || k.meaning).split(',')[0];
  if (lang === 'ja') return k.kunyomi[0]?.kana || k.onyomi[0]?.kana || '';
  return k.hanViet;
}

const SKILL_AXIS_LABELS: Record<AppLanguage, Record<SkillAxis['key'], string>> = {
  vi: {
    meaning: 'Nghĩa & Hán Việt',
    onyomi: 'Âm On (Từ ghép)',
    kunyomi: 'Âm Kun (Độc lập)',
    writing: 'Viết từng nét 1-2-3-4',
    vocab: 'Từ vựng & Ngữ pháp',
  },
  en: {
    meaning: 'Meaning & Recall',
    onyomi: "On'yomi (Compounds)",
    kunyomi: "Kun'yomi (Native)",
    writing: '1-2-3-4 Stroke Writing',
    vocab: 'Vocab & Grammar',
  },
  ja: {
    meaning: '意味・漢字定着',
    onyomi: '音読み（熟語）',
    kunyomi: '訓読み（単独・送り仮名）',
    writing: '書き順・筆順 (1-2-3-4)',
    vocab: '語彙・文法文脈',
  },
};

export function analyzeLearnerProfile(
  store: LearnerStore,
  lang: AppLanguage = 'vi',
  now: number = Date.now()
): LearnerAnalytics {
  const progressMap = store.progress;
  const mistakes = store.mistakes;
  const todayKey = getDateKey(now);
  const todayStat: DailyStat = store.dailyStats[todayKey] || {
    date: todayKey,
    reviewsCount: 0,
    newLearnedCount: 0,
    correctCount: 0,
    wrongCount: 0,
    studySeconds: 0,
    writingPractices: 0,
  };

  let masteredCount = 0;
  let reviewCount = 0;
  let learningCount = 0;
  let dueNowCount = 0;
  let totalReviews = 0;
  let totalAttempts = 0;
  let totalCorrect = 0;
  let respSum = 0;
  let respCount = 0;

  const skillTotals = {
    meaning: { attempts: 0, correct: 0 },
    onyomi: { attempts: 0, correct: 0 },
    kunyomi: { attempts: 0, correct: 0 },
    writing: { attempts: 0, correct: 0 },
    vocab: { attempts: 0, correct: 0 },
  };

  const mistakeCountByKanji: Record<string, number> = {};
  const mistakeCountByCat: Record<MistakeCategory, number> = {
    reading_on_kun: 0,
    meaning_recall: 0,
    visual_confusion: 0,
    stroke_order: 0,
    vocab_context: 0,
  };
  const pairCounts: Record<string, number> = {};

  for (const m of mistakes) {
    mistakeCountByKanji[m.kanjiId] = (mistakeCountByKanji[m.kanjiId] || 0) + 1;
    mistakeCountByCat[m.category] = (mistakeCountByCat[m.category] || 0) + 1;
    if (m.confusedWith) {
      const sorted = [m.kanjiId, m.confusedWith].sort().join('|');
      pairCounts[sorted] = (pairCounts[sorted] || 0) + 1;
    }
  }

  const weakKanjiList: LearnerAnalytics['weakKanjiList'] = [];

  for (const kanji of ALL_KANJI) {
    const p = progressMap[kanji.id];
    if (!p || p.status === 'new') continue;

    if (p.status === 'mastered') masteredCount++;
    else if (p.status === 'review') reviewCount++;
    else learningCount++;

    if (isDueForReview(p, now)) dueNowCount++;
    totalReviews += p.totalReviews;

    skillTotals.meaning.attempts += p.meaningStats.attempts;
    skillTotals.meaning.correct += p.meaningStats.correct;
    skillTotals.onyomi.attempts += p.onyomiStats.attempts;
    skillTotals.onyomi.correct += p.onyomiStats.correct;
    skillTotals.kunyomi.attempts += p.kunyomiStats.attempts;
    skillTotals.kunyomi.correct += p.kunyomiStats.correct;
    skillTotals.writing.attempts += p.writingStats.attempts;
    skillTotals.writing.correct += p.writingStats.correct;
    skillTotals.vocab.attempts += p.vocabContextStats.attempts;
    skillTotals.vocab.correct += p.vocabContextStats.correct;

    const kAttempts =
      p.meaningStats.attempts +
      p.onyomiStats.attempts +
      p.kunyomiStats.attempts +
      p.writingStats.attempts +
      p.vocabContextStats.attempts;
    const kCorrect =
      p.meaningStats.correct +
      p.onyomiStats.correct +
      p.kunyomiStats.correct +
      p.writingStats.correct +
      p.vocabContextStats.correct;
    totalAttempts += kAttempts;
    totalCorrect += kCorrect;

    if (p.avgResponseMs > 0) {
      respSum += p.avgResponseMs;
      respCount += 1;
    }

    const acc = getOverallAccuracy(p);
    const mCount = mistakeCountByKanji[kanji.id] || 0;
    if (isWeakKanji(p) || mCount >= 2) {
      weakKanjiList.push({ kanji, progress: p, accuracy: acc, mistakeCount: mCount });
    }
  }

  weakKanjiList.sort((a, b) => {
    const scoreA = a.mistakeCount * 20 + a.progress.lapses * 25 + (100 - a.accuracy);
    const scoreB = b.mistakeCount * 20 + b.progress.lapses * 25 + (100 - b.accuracy);
    return scoreB - scoreA;
  });

  const jlptSummaries: JlptLevelSummary[] = JLPT_LEVELS.map((level) => {
    const items = KANJI_BY_LEVEL[level];
    let mastered = 0;
    let review = 0;
    let learning = 0;
    let weakCount = 0;
    let dueCount = 0;
    let att = 0;
    let cor = 0;

    for (const item of items) {
      const p = progressMap[item.id];
      if (!p || p.status === 'new') continue;
      if (p.status === 'mastered') mastered++;
      else if (p.status === 'review') review++;
      else learning++;
      if (isWeakKanji(p) || (mistakeCountByKanji[item.id] || 0) >= 2) weakCount++;
      if (isDueForReview(p, now)) dueCount++;
      const a =
        p.meaningStats.attempts +
        p.onyomiStats.attempts +
        p.kunyomiStats.attempts +
        p.writingStats.attempts +
        p.vocabContextStats.attempts;
      const c =
        p.meaningStats.correct +
        p.onyomiStats.correct +
        p.kunyomiStats.correct +
        p.writingStats.correct +
        p.vocabContextStats.correct;
      att += a;
      cor += c;
    }

    const learned = mastered + review + learning;
    return {
      level,
      total: items.length,
      mastered,
      review,
      learning,
      newCount: items.length - learned,
      weakCount,
      dueCount,
      accuracy: att > 0 ? Math.round((cor / att) * 100) : 0,
      completionPct:
        items.length > 0
          ? Math.round(((mastered + review * 0.65 + learning * 0.25) / items.length) * 100)
          : 0,
    };
  });

  const axisLabels = SKILL_AXIS_LABELS[lang];
  const skillAxes: SkillAxis[] = (['meaning', 'onyomi', 'kunyomi', 'writing', 'vocab'] as const).map(
    (key) => ({
      key,
      label: axisLabels[key],
      attempts: skillTotals[key].attempts,
      correct: skillTotals[key].correct,
      accuracy:
        skillTotals[key].attempts > 0
          ? Math.round((skillTotals[key].correct / skillTotals[key].attempts) * 100)
          : 0,
    })
  );

  const totalMistakes = mistakes.length;
  const mistakeBreakdown = (Object.keys(mistakeCountByCat) as MistakeCategory[])
    .map((category) => ({
      category,
      count: mistakeCountByCat[category],
      pct: totalMistakes > 0 ? Math.round((mistakeCountByCat[category] / totalMistakes) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const confusedPairs: ConfusedPair[] = Object.entries(pairCounts)
    .map(([key, count]) => {
      const [kanjiA, kanjiB] = key.split('|');
      return { kanjiA, kanjiB, count };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  // Radical mastery analysis
  const radMap: Record<string, { name: string; total: number; learned: number; att: number; cor: number }> = {};
  for (const k of ALL_KANJI) {
    const p = progressMap[k.id];
    const primary = k.radicals[0];
    if (!primary) continue;
    if (!radMap[primary.symbol]) {
      radMap[primary.symbol] = { name: primary.name, total: 0, learned: 0, att: 0, cor: 0 };
    }
    radMap[primary.symbol].total += 1;
    if (p && p.status !== 'new') {
      radMap[primary.symbol].learned += 1;
      const a =
        p.meaningStats.attempts +
        p.onyomiStats.attempts +
        p.kunyomiStats.attempts +
        p.writingStats.attempts +
        p.vocabContextStats.attempts;
      const c =
        p.meaningStats.correct +
        p.onyomiStats.correct +
        p.kunyomiStats.correct +
        p.writingStats.correct +
        p.vocabContextStats.correct;
      radMap[primary.symbol].att += a;
      radMap[primary.symbol].cor += c;
    }
  }

  const radMasteries: RadicalMastery[] = Object.entries(radMap)
    .filter(([, v]) => v.learned >= 2 && v.att >= 3)
    .map(([symbol, v]) => ({
      symbol,
      name: v.name,
      learnedCount: v.learned,
      totalCount: v.total,
      accuracy: Math.round((v.cor / v.att) * 100),
    }));

  const strongRadicals = [...radMasteries].sort((a, b) => b.accuracy - a.accuracy).slice(0, 4);
  const weakRadicals = [...radMasteries]
    .filter((r) => r.accuracy < 80)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 4);

  const streaks = computeStreaks(store.dailyStats);
  const overallAccuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
  const avgResponseMs = respCount > 0 ? Math.round(respSum / respCount) : 0;
  const learnedCount = masteredCount + reviewCount + learningCount;

  // Generate fully localized (VI / EN / JA) Strengths, Weaknesses & Action Plan
  const strengths: InsightCard[] = [];
  const weaknesses: InsightCard[] = [];
  const actionPlan: InsightCard[] = [];
  const tgt = store.settings.targetJlpt;

  if (learnedCount === 0) {
    strengths.push({
      id: 'start_ready',
      title:
        lang === 'en'
          ? 'Ready for science-backed Kanji mastery'
          : lang === 'ja'
          ? '科学的な漢字学習を始める準備が整いました'
          : 'Khởi đầu khoa học ngay từ ngày đầu',
      detail:
        lang === 'en'
          ? 'Progress Agent is ready to track your stroke order, recall speed, and mistake patterns automatically with Spaced Repetition.'
          : lang === 'ja'
          ? '進捗エージェントが書き順・反応速度・ミスの傾向をSRSで自動記録し、最適な学習アドバイスを更新します。'
          : 'Hệ thống đã sẵn sàng ghi nhận từng nét viết, thời gian phản xạ và từng loại lỗi sai của bạn theo chuẩn SRS lặp lại ngắt quãng.',
      actionLabel:
        lang === 'en'
          ? `Start first 5 ${tgt} Kanji`
          : lang === 'ja'
          ? `${tgt}の最初の5字を学ぶ`
          : `Bắt đầu học 5 chữ ${tgt} đầu tiên`,
      actionType: 'guided_new',
      targetLevel: tgt,
    });
    actionPlan.push({
      id: 'plan_first',
      title:
        lang === 'en'
          ? `Learn ${tgt} with Radicals + 1-2-3-4 Stroke Order`
          : lang === 'ja'
          ? `部首分解＋筆順で ${tgt} を学習開始`
          : `Học bài mới ${tgt} theo phương pháp Chiết tự + Viết nét`,
      detail:
        lang === 'en'
          ? 'Each 5-Kanji lesson combines radicals & mnemonics, 1-2-3-4 stroke practice, On/Kun readings, and active recall.'
          : lang === 'ja'
          ? '5字ずつのレッスンで部首→書き順1-2-3-4→音訓読みと例文→アクティブリコール確認を一気に進められます。'
          : 'Mỗi lượt học 5 chữ gồm 4 bước: Bộ thủ & câu chuyện nhớ → Tập viết từng nét 1-2-3-4 → Nghe âm On/Kun & từ ghép → Kiểm tra gợi nhớ chủ động.',
      actionLabel:
        lang === 'en' ? `Open ${tgt} Lesson` : lang === 'ja' ? `${tgt} レッスンを開始` : `Mở bài học ${tgt}`,
      actionType: 'guided_new',
      targetLevel: tgt,
    });
  } else {
    // Strengths
    const testedSkills = skillAxes.filter((s) => s.attempts >= 3);
    if (testedSkills.length > 0) {
      const bestSkill = [...testedSkills].sort((a, b) => b.accuracy - a.accuracy)[0];
      if (bestSkill.accuracy >= 75) {
        strengths.push({
          id: 'best_skill',
          title:
            lang === 'en'
              ? `Top Strength: ${bestSkill.label}`
              : lang === 'ja'
              ? `最大の強み：${bestSkill.label}`
              : `Thế mạnh vượt trội: ${bestSkill.label}`,
          detail:
            lang === 'en'
              ? `You achieved ${bestSkill.accuracy}% accuracy (${bestSkill.correct}/${bestSkill.attempts} reviews) in this skill — a strong foundation to expand into compounds and sentences.`
              : lang === 'ja'
              ? `このスキルで正答率 ${bestSkill.accuracy}%（${bestSkill.correct}/${bestSkill.attempts}回）を達成しています。熟語や長文読解へ広げる好機です。`
              : `Bạn đạt độ chính xác ${bestSkill.accuracy}% (${bestSkill.correct}/${bestSkill.attempts} lượt) ở kỹ năng này — đây là bàn đạp tuyệt vời để mở rộng sang từ ghép và câu dài hơn.`,
          metric: `${bestSkill.accuracy}%`,
        });
      }
    }

    const activeLevels = jlptSummaries.filter((j) => j.mastered + j.review + j.learning >= 3);
    if (activeLevels.length > 0) {
      const bestLevel = [...activeLevels].sort((a, b) => b.accuracy - a.accuracy)[0];
      if (bestLevel.accuracy >= 78) {
        const studied = bestLevel.mastered + bestLevel.review + bestLevel.learning;
        strengths.push({
          id: 'best_level',
          title:
            lang === 'en'
              ? `Solid ${bestLevel.level} Foundation`
              : lang === 'ja'
              ? `${bestLevel.level} の基礎が安定しています`
              : `Nền tảng ${bestLevel.level} vững chắc`,
          detail:
            lang === 'en'
              ? `Studied ${studied}/${bestLevel.total} ${bestLevel.level} Kanji (${bestLevel.mastered} mastered) at ${bestLevel.accuracy}% accuracy.`
              : lang === 'ja'
              ? `${bestLevel.level} 漢字 ${studied}/${bestLevel.total}字を学習済み（習得済み ${bestLevel.mastered}字）、正答率 ${bestLevel.accuracy}% です。`
              : `Đã học ${studied}/${bestLevel.total} chữ ${bestLevel.level} (${bestLevel.mastered} chữ thuộc bền vững) với tỷ lệ đúng ${bestLevel.accuracy}%.`,
          metric:
            lang === 'en'
              ? `${bestLevel.mastered} mastered`
              : lang === 'ja'
              ? `${bestLevel.mastered}字習得`
              : `${bestLevel.mastered} thuộc`,
        });
      }
    }

    if (strongRadicals.length > 0 && strongRadicals[0].accuracy >= 80) {
      const topRad = strongRadicals[0];
      strengths.push({
        id: 'best_radical',
        title:
          lang === 'en'
            ? `Strong Mastery of Radical 「${topRad.symbol}」`
            : lang === 'ja'
            ? `部首「${topRad.symbol}」グループの定着が優秀`
            : `Nắm cực chắc nhóm ${topRad.name} (${topRad.symbol})`,
        detail:
          lang === 'en'
            ? `Kanji containing 「${topRad.symbol}」 average ${topRad.accuracy}% accuracy. Use this radical anchor to unlock N3–N1 Kanji in the same family faster.`
            : lang === 'ja'
            ? `部首「${topRad.symbol}」を含む漢字は正答率 ${topRad.accuracy}% です。同部首のN3〜N1漢字もスムーズに覚えられます。`
            : `Nhóm chữ có bộ ${topRad.symbol} đạt ${topRad.accuracy}% độ chính xác. Bạn có thể tận dụng tư duy chiết tự bộ thủ này để học nhanh các chữ N3–N1 cùng họ.`,
        metric: `${topRad.accuracy}%`,
      });
    }

    if (streaks.current >= 3) {
      strengths.push({
        id: 'streak_strength',
        title:
          lang === 'en'
            ? `Consistent ${streaks.current}-Day Study Streak`
            : lang === 'ja'
            ? `${streaks.current}日連続の継続学習を達成中`
            : `Kỷ luật duy trì chuỗi ${streaks.current} ngày liên tiếp`,
        detail:
          lang === 'en'
            ? 'Daily reviews lock Kanji into long-term memory up to 3× more effectively than cramming on weekends.'
            : lang === 'ja'
            ? '毎日の継続復習は、週末のまとめ学習に比べてSRSによる長期記憶の定着効率が約3倍高まります。'
            : 'Học đều mỗi ngày giúp thuật toán SRS khóa ký ức vào trí nhớ dài hạn hiệu quả gấp 3 lần so với học dồn cuối tuần.',
        metric: lang === 'en' ? `${streaks.current}d` : lang === 'ja' ? `${streaks.current}日` : `${streaks.current} ngày`,
      });
    }

    if (avgResponseMs > 0 && avgResponseMs <= 3200 && overallAccuracy >= 75) {
      const sec = (avgResponseMs / 1000).toFixed(1);
      strengths.push({
        id: 'fluency_strength',
        title:
          lang === 'en'
            ? 'Fast Kanji Recognition Reflex'
            : lang === 'ja'
            ? '漢字の瞬間認識スピードが優秀'
            : 'Phản xạ nhận mặt chữ nhanh nhạy',
        detail:
          lang === 'en'
            ? `Average recall time is only ${sec}s per Kanji — approaching fluent automatic reading speed.`
            : lang === 'ja'
            ? `1字あたりの平均解答時間はわずか ${sec}秒で、自然な読解スピードに近づいています。`
            : `Thời gian gợi nhớ trung bình chỉ ${sec} giây/chữ — đã tiệm cận phản xạ đọc tự động của người bản xứ.`,
        metric: `${sec}s`,
      });
    }

    // Weaknesses
    if (mistakeBreakdown.length > 0 && mistakeBreakdown[0].count > 0) {
      const topErr = mistakeBreakdown[0];
      const meta = getMistakeLabel(topErr.category, lang);
      weaknesses.push({
        id: 'top_mistake',
        title:
          lang === 'en'
            ? `Most Common Mistake: ${meta.label}`
            : lang === 'ja'
            ? `最も多いミス：${meta.label}`
            : `Lỗi sai phổ biến nhất: ${meta.label}`,
        detail:
          lang === 'en'
            ? `${topErr.pct}% of errors (${topErr.count}/${totalMistakes}). How to fix: ${meta.advice}`
            : lang === 'ja'
            ? `全ミスの ${topErr.pct}%（${topErr.count}/${totalMistakes}件）。対策：${meta.advice}`
            : `Chiếm ${topErr.pct}% (${topErr.count}/${totalMistakes} lỗi). Cách khắc phục: ${meta.advice}`,
        metric: lang === 'en' ? `${topErr.pct}%` : lang === 'ja' ? `${topErr.pct}%` : `${topErr.pct}% lỗi`,
        actionLabel:
          topErr.category === 'stroke_order'
            ? lang === 'en'
              ? 'Practice Stroke Writing'
              : lang === 'ja'
              ? '書き順ドリルで対策'
              : 'Luyện viết khắc phục nét'
            : lang === 'en'
            ? 'Open Weakness Clinic'
            : lang === 'ja'
            ? '弱点クリニックへ'
            : 'Mở phòng khám điểm yếu',
        actionType: topErr.category === 'stroke_order' ? 'writing_drill' : 'weakness_clinic',
      });
    }

    if (weakKanjiList.length > 0) {
      const topChars = weakKanjiList
        .slice(0, 5)
        .map((w) => {
          const gloss = shortKanjiGloss(w.kanji, lang);
          return gloss ? `${w.kanji.char} (${gloss})` : w.kanji.char;
        })
        .join(', ');
      weaknesses.push({
        id: 'leech_kanji',
        title:
          lang === 'en'
            ? `${weakKanjiList.length} Leech Kanji Need Extra Focus`
            : lang === 'ja'
            ? `忘れやすい苦手漢字が ${weakKanjiList.length}字 あります`
            : `Có ${weakKanjiList.length} chữ "cứng đầu" dễ quên lại`,
        detail:
          lang === 'en'
            ? `Most frequently missed: ${topChars}. Add a personal mnemonic note and drill them in small batches.`
            : lang === 'ja'
            ? `特にミスが多い漢字：${topChars}。自分用の覚え方メモを追加し、少数ずつ集中復習しましょう。`
            : `Các chữ hay sai nhất hiện tại: ${topChars}. Nên viết lại câu chuyện chiết tự cá nhân và ôn tập trung theo cụm nhỏ.`,
        metric:
          lang === 'en'
            ? `${weakKanjiList.length} kanji`
            : lang === 'ja'
            ? `${weakKanjiList.length}字`
            : `${weakKanjiList.length} chữ`,
        actionLabel:
          lang === 'en' ? 'Drill Weak Kanji Now' : lang === 'ja' ? '弱点を今すぐ復習' : 'Chữa điểm yếu ngay',
        actionType: 'weakness_clinic',
        targetKanjiIds: weakKanjiList.slice(0, 8).map((w) => w.kanji.id),
      });
    }

    if (confusedPairs.length > 0) {
      const topPair = confusedPairs[0];
      const kA = KANJI_BY_ID[topPair.kanjiA];
      const kB = KANJI_BY_ID[topPair.kanjiB];
      const gA = shortKanjiGloss(kA, lang);
      const gB = shortKanjiGloss(kB, lang);
      weaknesses.push({
        id: 'confused_pair',
        title:
          lang === 'en'
            ? `Frequently Confused Pair: ${topPair.kanjiA} ↔ ${topPair.kanjiB}`
            : lang === 'ja'
            ? `混同しやすい漢字ペア：${topPair.kanjiA} ↔ ${topPair.kanjiB}`
            : `Hay nhầm cặp chữ gần giống: ${topPair.kanjiA} ↔ ${topPair.kanjiB}`,
        detail:
          lang === 'en'
            ? `Mixed up ${topPair.count} times between ${topPair.kanjiA} (${gA}) and ${topPair.kanjiB} (${gB}). Focus directly on the differing radical.`
            : lang === 'ja'
            ? `${topPair.kanjiA}（${gA}）と ${topPair.kanjiB}（${gB}）を ${topPair.count}回取り違えています。異なる部首を比べて覚えましょう。`
            : `Đã nhầm ${topPair.count} lần giữa ${topPair.kanjiA} (${gA}) và ${topPair.kanjiB} (${gB}). Hãy so sánh kỹ bộ thủ khác biệt của hai chữ này.`,
        metric: `×${topPair.count}`,
        actionLabel:
          lang === 'en'
            ? `Compare & Drill ${topPair.kanjiA} / ${topPair.kanjiB}`
            : lang === 'ja'
            ? `${topPair.kanjiA} / ${topPair.kanjiB} を比較復習`
            : `So sánh & ôn ${topPair.kanjiA} / ${topPair.kanjiB}`,
        actionType: 'weakness_clinic',
        targetKanjiIds: [topPair.kanjiA, topPair.kanjiB],
      });
    }

    const weakestSkill = [...testedSkills].sort((a, b) => a.accuracy - b.accuracy)[0];
    if (weakestSkill && weakestSkill.accuracy < 78) {
      weaknesses.push({
        id: 'weak_skill',
        title:
          lang === 'en'
            ? `Skill to Strengthen: ${weakestSkill.label}`
            : lang === 'ja'
            ? `強化すべきスキル：${weakestSkill.label}`
            : `Kỹ năng cần bồi đắp: ${weakestSkill.label}`,
        detail:
          lang === 'en'
            ? `Currently at ${weakestSkill.accuracy}% (${weakestSkill.correct}/${weakestSkill.attempts}), below your ${overallAccuracy}% overall average.`
            : lang === 'ja'
            ? `現在は ${weakestSkill.accuracy}%（${weakestSkill.correct}/${weakestSkill.attempts}回）で、全体平均 ${overallAccuracy}% を下回っています。`
            : `Hiện mới đạt ${weakestSkill.accuracy}% (${weakestSkill.correct}/${weakestSkill.attempts} lượt), thấp hơn mức trung bình ${overallAccuracy}% của bạn.`,
        metric: `${weakestSkill.accuracy}%`,
        actionLabel:
          weakestSkill.key === 'writing'
            ? lang === 'en'
              ? 'Practice Stroke Writing'
              : lang === 'ja'
              ? '書き順練習を始める'
              : 'Luyện viết từng nét'
            : lang === 'en'
            ? 'Run Context Quiz'
            : lang === 'ja'
            ? '文脈クイズに挑戦'
            : 'Luyện trắc nghiệm ngữ cảnh',
        actionType: weakestSkill.key === 'writing' ? 'writing_drill' : 'context_quiz',
      });
    }

    // Complex strokes check (>= 12 strokes)
    const complexProgress = ALL_KANJI.filter((k) => k.strokeCount >= 12)
      .map((k) => progressMap[k.id])
      .filter((p): p is KanjiProgress => Boolean(p && p.totalReviews >= 2));
    if (complexProgress.length >= 3) {
      const avgComplexAcc = Math.round(
        complexProgress.reduce((s, p) => s + getOverallAccuracy(p), 0) / complexProgress.length
      );
      if (avgComplexAcc < 75) {
        weaknesses.push({
          id: 'complex_strokes',
          title:
            lang === 'en'
              ? 'Lower Accuracy on Complex Kanji (12+ Strokes)'
              : lang === 'ja'
              ? '画数の多い漢字（12画以上）で正答率が低下'
              : 'Giảm độ chính xác ở nhóm chữ nhiều nét (≥12 nét)',
          detail:
            lang === 'en'
              ? `Accuracy on complex Kanji is ${avgComplexAcc}%. Tip: chunk each character into 2–3 familiar radical blocks instead of individual strokes.`
              : lang === 'ja'
              ? `複雑な漢字の正答率は ${avgComplexAcc}% です。1画ずつではなく2〜3個の部首パーツに分解して覚えましょう。`
              : `Tỷ lệ đúng ở nhóm chữ phức tạp chỉ đạt ${avgComplexAcc}%. Bí quyết: tách chữ thành 2–3 khối bộ thủ quen thuộc thay vì nhớ từng nét rời.`,
          metric: `${avgComplexAcc}%`,
          actionLabel:
            lang === 'en' ? 'Practice Stroke Breakdown' : lang === 'ja' ? '書き順分解を練習' : 'Luyện phân tách & viết nét',
          actionType: 'writing_drill',
        });
      }
    }

    // Action Plan
    if (dueNowCount > 0) {
      actionPlan.push({
        id: 'plan_due',
        title:
          lang === 'en'
            ? `Priority #1: Clear ${dueNowCount} Due SRS Reviews Today`
            : lang === 'ja'
            ? `最優先 #1：本日の復習予定 ${dueNowCount}字 を完了`
            : `Ưu tiên #1: Hoàn thành ${dueNowCount} chữ đến hạn ôn SRS hôm nay`,
        detail:
          lang === 'en'
            ? 'Reviewing right before forgetting doubles your memory interval (e.g. 4 days → 10 days) with minimal effort.'
            : lang === 'ja'
            ? '忘れる直前に復習することで、少ない労力で記憶間隔を2倍以上（例：4日→10日）に伸ばせます。'
            : 'Ôn đúng thời điểm chuẩn bị quên giúp tăng gấp đôi chu kỳ nhớ (ví dụ từ 4 ngày lên 10 ngày) mà tốn ít công sức nhất.',
        actionLabel:
          lang === 'en'
            ? `Review ${dueNowCount} Due`
            : lang === 'ja'
            ? `${dueNowCount}字を今すぐ復習`
            : `Ôn ngay ${dueNowCount} chữ`,
        actionType: 'srs_due',
      });
    }
    if (weakKanjiList.length > 0) {
      actionPlan.push({
        id: 'plan_weak',
        title:
          lang === 'en'
            ? 'Priority #2: Fix Your Top 5 Weakest Kanji'
            : lang === 'ja'
            ? '優先 #2：最も苦手な上位5字を集中的に克服'
            : 'Ưu tiên #2: Xử lý dứt điểm 5 chữ hay sai nhất',
        detail:
          lang === 'en'
            ? 'Weakness Clinic combines meaning recall, On/Kun distinction, and writing practice to eliminate blind spots.'
            : lang === 'ja'
            ? '弱点クリニックで意味・音訓・書き順をまとめて確認し、記憶の抜けを解消しましょう。'
            : 'Phòng khám điểm yếu sẽ kết hợp hỏi nghĩa, phân biệt âm On/Kun và bắt buộc tự viết nét để xóa hoàn toàn điểm mù.',
        actionLabel:
          lang === 'en' ? 'Open Weakness Clinic' : lang === 'ja' ? '弱点クリニックを開く' : 'Vào Phòng khám điểm yếu',
        actionType: 'weakness_clinic',
      });
    }
    const targetSum = jlptSummaries.find((j) => j.level === tgt);
    if (targetSum && targetSum.newCount > 0) {
      actionPlan.push({
        id: 'plan_grow',
        title:
          lang === 'en'
            ? `Advance Your ${tgt} Goal (${targetSum.newCount} New Left)`
            : lang === 'ja'
            ? `目標 ${tgt} を進める（残り新出 ${targetSum.newCount}字）`
            : `Phát triển tiếp mục tiêu ${tgt} (còn ${targetSum.newCount} chữ mới)`,
        detail:
          lang === 'en'
            ? `Maintain ${store.settings.dailyNewGoal} new Kanji/day with Chunking + Active Recall to complete ${tgt}.`
            : lang === 'ja'
            ? `1日 ${store.settings.dailyNewGoal}字のペースで分割学習＋アクティブリコールを続け、${tgt} 完全制覇を目指しましょう。`
            : `Duy trì tốc độ ${store.settings.dailyNewGoal} chữ mới/ngày theo phương pháp Chunking + Active Recall để chinh phục toàn bộ khung ${tgt}.`,
        actionLabel:
          lang === 'en'
            ? `Learn ${Math.min(5, targetSum.newCount)} New ${tgt}`
            : lang === 'ja'
            ? `${tgt} 新出 ${Math.min(5, targetSum.newCount)}字を学ぶ`
            : `Học ${Math.min(5, targetSum.newCount)} chữ mới ${tgt}`,
        actionType: 'guided_new',
        targetLevel: tgt,
      });
    }
  }

  return {
    totalKanji: ALL_KANJI.length,
    learnedCount,
    masteredCount,
    reviewCount,
    learningCount,
    dueNowCount,
    weakKanjiList,
    overallAccuracy,
    totalReviews,
    totalMistakes,
    avgResponseMs,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    todayStat,
    jlptSummaries,
    skillAxes,
    mistakeBreakdown,
    confusedPairs,
    strongRadicals,
    weakRadicals,
    strengths,
    weaknesses,
    actionPlan,
    heatmapDays: buildHeatmap(store.dailyStats, 12),
  };
}
