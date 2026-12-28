import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Clock,
  GraduationCap,
  HelpCircle,
  Keyboard,
  Lightbulb,
  PenTool,
  RotateCcw,
  Sparkles,
  Stethoscope,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import { ALL_KANJI, JLPT_LEVELS, KANJI_BY_ID, KANJI_BY_LEVEL } from '../data';
import { getMistakeLabel, LearnerAnalytics } from '../engine/analytics';
import { computeTotalXp, formatDurationExact, getRankProgress } from '../engine/ranks';
import { createInitialProgress, isDueForReview, previewNextIntervals, SkillKind } from '../engine/srs';
import { getEnglishMeaningById, useI18n } from '../i18n';
import { JlptLevel, KanjiItem } from '../types/kanji';
import {
  AppLanguage,
  LearnerStore,
  MistakeCategory,
  MistakeEvent,
  ReviewRating,
  StudyMode,
  StudySessionRecord,
} from '../types/tracking';
import {
  convertRomajiToHiragana,
  kataToHiragana,
  normalizeJapaneseReading,
  normalizeVietnameseText,
} from '../utils/romajiToKana';
import { speakJapanese } from '../utils/speech';
import { KanjiStrokeDiagram } from './KanjiStrokeDiagram';
import { StrokeOrderStudio } from './StrokeOrderStudio';
import { BuddyMood, SakuraBurst, StudyBuddy } from './StudyBuddy';

export interface LaunchStudyRequest {
  mode: StudyMode;
  level?: JlptLevel;
  kanjiIds?: string[];
  nonce: number;
}

interface StudyArenaViewProps {
  store: LearnerStore;
  analytics: LearnerAnalytics;
  launchRequest: LaunchStudyRequest | null;
  onClearLaunch: () => void;
  onRecordReview: (params: {
    kanjiId: string;
    rating: ReviewRating;
    skill: SkillKind;
    responseMs?: number;
    mistake?: { category: MistakeCategory; detail: string; confusedWith?: string };
    isWritingPractice?: boolean;
  }) => { createdMistake?: MistakeEvent; prevStatus: string; nextStatus: string };
  onCompleteSession: (session: StudySessionRecord) => void;
  onOpenKanjiDetail: (kanji: KanjiItem) => void;
  onGoToAnalytics: () => void;
}

type QuizQuestionKind = 'reading' | 'meaning' | 'visual_trap' | 'context_grammar';

interface QuizQuestion {
  kanji: KanjiItem;
  kind: QuizQuestionKind;
  promptTitle: string;
  promptMain: string;
  promptSub?: string;
  options: Array<{ label: string; sub?: string; isCorrect: boolean; kanjiChar?: string }>;
  explanation: string;
  skill: SkillKind;
  mistakeCategory: MistakeCategory;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuizQuestion(
  kanji: KanjiItem,
  index: number,
  lang: AppLanguage,
  getMeaning: (k: KanjiItem) => string
): QuizQuestion {
  const pool = ALL_KANJI.filter((k) => k.id !== kanji.id);
  const sameLevel = pool.filter((k) => k.jlpt === kanji.jlpt);
  const distractorsPool = sameLevel.length >= 6 ? sameLevel : pool;
  const localizedMeaning = getMeaning(kanji);

  const kinds: QuizQuestionKind[] = ['reading', 'visual_trap', 'context_grammar', 'meaning'];
  const kind = kinds[index % kinds.length];

  if (kind === 'reading' && kanji.vocab.length > 0) {
    const targetVocab = kanji.vocab[0];
    const kindTag =
      targetVocab.readingKind === 'on' ? 'On' : targetVocab.readingKind === 'kun' ? 'Kun' : 'On+Kun';
    const wrongReadings = new Set<string>();
    const options: QuizQuestion['options'] = [
      {
        label: targetVocab.reading,
        isCorrect: true,
      },
    ];
    wrongReadings.add(targetVocab.reading);

    const altReadings = [
      ...kanji.onyomi.map((r) => r.kana.replace(/-/g, '')),
      ...kanji.kunyomi.map((r) => r.kana.replace(/-/g, '')),
    ];
    for (const alt of altReadings) {
      if (options.length < 4 && alt && !wrongReadings.has(alt)) {
        const hira = alt.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
        if (!wrongReadings.has(hira) && hira !== targetVocab.reading) {
          wrongReadings.add(hira);
          options.push({ label: hira, isCorrect: false });
        }
      }
    }

    for (const d of shuffle(distractorsPool)) {
      if (options.length >= 4) break;
      const r = d.vocab[0]?.reading;
      if (r && !wrongReadings.has(r)) {
        wrongReadings.add(r);
        options.push({ label: r, isCorrect: false });
      }
    }

    return {
      kanji,
      kind,
      promptTitle:
        lang === 'en'
          ? `Select the correct reading (${kanji.jlpt})`
          : lang === 'ja'
          ? `正しい読み方を選んでください (${kanji.jlpt})`
          : `Chọn cách đọc chuẩn của từ vựng (${kanji.jlpt})`,
      promptMain: targetVocab.word,
      promptSub:
        lang === 'en'
          ? `${localizedMeaning}`
          : lang === 'ja'
          ? `${localizedMeaning}`
          : `Nghĩa: ${targetVocab.meaning} (${kanji.hanViet})`,
      options: shuffle(options),
      explanation: `${targetVocab.word} → 「${targetVocab.reading}」 [${kindTag}] (${lang === 'vi' ? targetVocab.meaning : localizedMeaning}).`,
      skill: targetVocab.readingKind === 'kun' ? 'kunyomi' : 'onyomi',
      mistakeCategory: 'reading_on_kun',
    };
  }

  if (kind === 'visual_trap') {
    const confusables = kanji.confusableWith
      .map((c) => KANJI_BY_ID[c])
      .filter((x): x is KanjiItem => Boolean(x));
    const others = shuffle(distractorsPool.filter((k) => !kanji.confusableWith.includes(k.id)));
    const picks = [...confusables, ...others].slice(0, 3);
    const strokeSuffix = lang === 'en' ? 'strokes' : lang === 'ja' ? '画' : 'nét';
    const options = shuffle([
      { label: kanji.char, sub: `${kanji.strokeCount} ${strokeSuffix}`, isCorrect: true, kanjiChar: kanji.char },
      ...picks.map((p) => ({ label: p.char, sub: `${p.strokeCount} ${strokeSuffix}`, isCorrect: false, kanjiChar: p.char })),
    ]);

    return {
      kanji,
      kind,
      promptTitle:
        lang === 'en'
          ? 'Identify the matching Kanji (watch out for look-alikes)'
          : lang === 'ja'
          ? '意味・読みに合う漢字を選んでください'
          : 'Nhận diện đúng mặt chữ Hán (Tránh chữ gần giống)',
      promptMain: lang === 'vi' ? kanji.hanViet : localizedMeaning,
      promptSub:
        lang === 'vi'
          ? `Nghĩa: ${kanji.meaning} • Bộ thủ: ${kanji.radicals.map((r) => r.name).join(' + ')}`
          : `Radicals: ${kanji.radicals.map((r) => r.symbol).join(' + ')}`,
      options,
      explanation: `「${kanji.char}」 — ${lang === 'vi' ? `${kanji.hanViet}: ${kanji.meaning}` : localizedMeaning}.`,
      skill: 'meaning',
      mistakeCategory: 'visual_confusion',
    };
  }

  if (kind === 'context_grammar') {
    const targetVocab =
      kanji.vocab.find((v) => kanji.grammarExample.sentence.includes(v.word)) || kanji.vocab[0];
    const hasWordInSentence = kanji.grammarExample.sentence.includes(targetVocab.word);
    const blanked = hasWordInSentence
      ? kanji.grammarExample.sentence.replace(targetVocab.word, '【　　】')
      : kanji.grammarExample.sentence.replace(kanji.char, '【　】');
    const correctAnswer = hasWordInSentence ? targetVocab.word : kanji.char;

    const picks = shuffle(distractorsPool).slice(0, 3);
    const options = shuffle([
      {
        label: correctAnswer,
        sub: hasWordInSentence ? targetVocab.reading : kanji.onyomi[0]?.kana || kanji.kunyomi[0]?.kana,
        isCorrect: true,
        kanjiChar: kanji.char,
      },
      ...picks.map((p) => ({
        label: hasWordInSentence ? p.vocab[0]?.word || p.char : p.char,
        sub: hasWordInSentence ? p.vocab[0]?.reading : p.onyomi[0]?.kana || p.kunyomi[0]?.kana,
        isCorrect: false,
        kanjiChar: p.char,
      })),
    ]);

    return {
      kanji,
      kind,
      promptTitle:
        lang === 'en'
          ? `Fill in the blank (${kanji.grammarExample.grammarPoint})`
          : lang === 'ja'
          ? `文脈に合う語を選んでください (${kanji.grammarExample.grammarPoint})`
          : `Điền từ đúng vào câu ngữ pháp (${kanji.grammarExample.grammarPoint})`,
      promptMain: blanked,
      promptSub:
        lang === 'vi'
          ? `Dịch: "${kanji.grammarExample.translation}"`
          : `${kanji.grammarExample.reading} (${localizedMeaning})`,
      options,
      explanation: `「${kanji.grammarExample.sentence}」 — ${kanji.grammarExample.translation}`,
      skill: 'vocab',
      mistakeCategory: 'vocab_context',
    };
  }

  const picks = shuffle(distractorsPool).slice(0, 3);
  const options = shuffle([
    { label: lang === 'vi' ? `${kanji.hanViet} — ${kanji.meaning}` : localizedMeaning, isCorrect: true },
    ...picks.map((p) => ({
      label: lang === 'vi' ? `${p.hanViet} — ${p.meaning}` : getMeaning(p),
      isCorrect: false,
      kanjiChar: p.char,
    })),
  ]);

  return {
    kanji,
    kind: 'meaning',
    promptTitle:
      lang === 'en'
        ? `Select the correct meaning (${kanji.jlpt})`
        : lang === 'ja'
        ? `正しい読み・意味を選んでください (${kanji.jlpt})`
        : `Chọn Âm Hán Việt & Nghĩa đúng của chữ Hán (${kanji.jlpt})`,
    promptMain: kanji.char,
    promptSub: lang === 'en' ? `${kanji.strokeCount} strokes` : lang === 'ja' ? `${kanji.strokeCount}画` : `Số nét: ${kanji.strokeCount} nét`,
    options,
    explanation: `「${kanji.char}」 — ${lang === 'vi' ? `${kanji.hanViet}: ${kanji.meaning}` : localizedMeaning}`,
    skill: 'meaning',
    mistakeCategory: 'meaning_recall',
  };
}

interface ActiveSessionState {
  mode: StudyMode;
  queue: KanjiItem[];
  index: number;
  phase: 'learn' | 'quiz' | 'flashcard' | 'typing' | 'writing' | 'summary';
  startedAt: number;
  finishedAt?: number;
  durationSec?: number;
  xpAtStart: number;
  itemShownAt: number;
  correctCount: number;
  wrongCount: number;
  sessionMistakes: MistakeEvent[];
  wrongKanjiIds: string[];
  newlyLearnedIds: string[];
  masteredIds: string[];
}

function getAcceptedReadings(kanji: KanjiItem): Set<string> {
  const set = new Set<string>();
  const add = (raw: string) => {
    if (!raw) return;
    const hiraFull = kataToHiragana(raw).replace(/[.\-‐・\s]/g, '');
    if (hiraFull) set.add(hiraFull);
    // Also accept stem before okurigana dot/hyphen (e.g. まな-ぶ -> まな & まなぶ)
    const stem = kataToHiragana(raw.split(/[.\-‐]/)[0]).trim();
    if (stem) set.add(stem);
  };
  kanji.onyomi.forEach((r) => add(r.kana));
  kanji.kunyomi.forEach((r) => add(r.kana));
  // If single-kanji vocab exists, accept its reading too
  kanji.vocab
    .filter((v) => v.word === kanji.char)
    .forEach((v) => add(v.reading));
  return set;
}

export const StudyArenaView: React.FC<StudyArenaViewProps> = ({
  store,
  analytics,
  launchRequest,
  onClearLaunch,
  onRecordReview,
  onCompleteSession,
  onOpenKanjiDetail,
  onGoToAnalytics,
}) => {
  const { t, lang, getKanjiMeaning } = useI18n();
  const [selectedLevel, setSelectedLevel] = useState<JlptLevel | 'ALL'>(store.settings.targetJlpt);
  const [session, setSession] = useState<ActiveSessionState | null>(null);

  // Per-card interaction states
  const [flipped, setFlipped] = useState(false);
  const [selectedOptionIdx, setSelectedOptionIdx] = useState<number | null>(null);
  const [writingDone, setWritingDone] = useState<{ passedAll: boolean; mistakes: number; avgScore: number } | null>(
    null
  );
  const [guidedLearnTraced, setGuidedLearnTraced] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [combo, setCombo] = useState(0);
  const [reactionMood, setReactionMood] = useState<BuddyMood | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const reactionTimerRef = useRef<number | null>(null);

  const triggerReaction = (mood: BuddyMood, withBurst = false) => {
    if (reactionTimerRef.current) window.clearTimeout(reactionTimerRef.current);
    setReactionMood(mood);
    if (withBurst) setBurstKey((k) => k + 1);
    reactionTimerRef.current = window.setTimeout(() => {
      setReactionMood(null);
    }, 1500);
  };

  // WaniKani-style Typing Recall state
  const [typingKind, setTypingKind] = useState<'reading' | 'hanviet'>('reading');
  const [typingInput, setTypingInput] = useState('');
  const [typingResult, setTypingResult] = useState<{
    correct: boolean;
    submitted: string;
    expectedDisplay: string;
    nextSession: ActiveSessionState;
  } | null>(null);
  const typingInputRef = useRef<HTMLInputElement | null>(null);

  const lastHandledNonceRef = useRef<number>(0);

  const startSession = (mode: StudyMode, opts?: { level?: JlptLevel; kanjiIds?: string[]; maxItems?: number }) => {
    const lvl = opts?.level || (selectedLevel === 'ALL' ? undefined : selectedLevel);
    const basePool = lvl ? KANJI_BY_LEVEL[lvl] : ALL_KANJI;
    let queue: KanjiItem[] = [];

    if (opts?.kanjiIds && opts.kanjiIds.length > 0) {
      queue = opts.kanjiIds.map((id) => KANJI_BY_ID[id]).filter((k): k is KanjiItem => Boolean(k));
    } else if (mode === 'srs_due') {
      const due = ALL_KANJI.filter((k) => isDueForReview(store.progress[k.id]));
      queue = due.slice(0, opts?.maxItems || 15);
      if (queue.length === 0) {
        queue = basePool.filter((k) => store.progress[k.id] && store.progress[k.id].status !== 'new').slice(0, 8);
      }
    } else if (mode === 'guided_new') {
      const targetPool = lvl ? KANJI_BY_LEVEL[lvl] : KANJI_BY_LEVEL[store.settings.targetJlpt];
      const unlearned = targetPool.filter((k) => !store.progress[k.id] || store.progress[k.id].status === 'new');
      queue = (unlearned.length > 0 ? unlearned : targetPool).slice(0, Math.min(5, store.settings.dailyNewGoal));
    } else if (mode === 'weakness_clinic') {
      queue = analytics.weakKanjiList.map((w) => w.kanji).slice(0, 10);
      if (queue.length === 0) {
        queue = shuffle(basePool).slice(0, 6);
      }
    } else if (mode === 'writing_drill') {
      const learnedInPool = basePool.filter((k) => store.progress[k.id] && store.progress[k.id].status !== 'new');
      queue = shuffle(learnedInPool.length >= 4 ? learnedInPool : basePool).slice(0, 6);
    } else if (mode === 'context_quiz') {
      const learnedInPool = basePool.filter((k) => store.progress[k.id] && store.progress[k.id].status !== 'new');
      queue = shuffle(learnedInPool.length >= 5 ? learnedInPool : basePool).slice(0, 10);
    } else if (mode === 'typing_recall') {
      const learnedInPool = basePool.filter((k) => store.progress[k.id] && store.progress[k.id].status !== 'new');
      queue = shuffle(learnedInPool.length >= 4 ? learnedInPool : basePool).slice(0, opts?.maxItems || 10);
    } else {
      const learnedInPool = basePool.filter((k) => store.progress[k.id] && store.progress[k.id].status !== 'new');
      queue = shuffle(learnedInPool.length >= 4 ? learnedInPool : basePool).slice(0, opts?.maxItems || 10);
    }

    if (queue.length === 0) {
      queue = ALL_KANJI.slice(0, 5);
    }

    const now = Date.now();
    const initialPhase: ActiveSessionState['phase'] =
      mode === 'guided_new'
        ? 'learn'
        : mode === 'writing_drill'
        ? 'writing'
        : mode === 'typing_recall'
        ? 'typing'
        : mode === 'context_quiz' || mode === 'weakness_clinic'
        ? 'quiz'
        : 'flashcard';

    if (initialPhase === 'quiz') {
      setQuizQuestions(queue.map((k, idx) => buildQuizQuestion(k, idx, lang, getKanjiMeaning)));
    } else {
      setQuizQuestions([]);
    }

    setFlipped(false);
    setSelectedOptionIdx(null);
    setWritingDone(null);
    setGuidedLearnTraced(false);
    setTypingInput('');
    setTypingResult(null);
    setCombo(0);
    setReactionMood(null);

    const xpAtStart = computeTotalXp(store, analytics.currentStreak);

    setSession({
      mode,
      queue,
      index: 0,
      phase: initialPhase,
      startedAt: now,
      xpAtStart,
      itemShownAt: now,
      correctCount: 0,
      wrongCount: 0,
      sessionMistakes: [],
      wrongKanjiIds: [],
      newlyLearnedIds: [],
      masteredIds: [],
    });
  };

  useEffect(() => {
    if (launchRequest && launchRequest.nonce !== lastHandledNonceRef.current) {
      lastHandledNonceRef.current = launchRequest.nonce;
      if (launchRequest.level) setSelectedLevel(launchRequest.level);
      startSession(launchRequest.mode, {
        level: launchRequest.level,
        kanjiIds: launchRequest.kanjiIds,
      });
      onClearLaunch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchRequest]);

  const finishAndSaveSession = (s: ActiveSessionState) => {
    const finishedAt = Date.now();
    const durationSec = Math.max(1, Math.round((finishedAt - s.startedAt) / 1000));
    const rec: StudySessionRecord = {
      id: `sess_${finishedAt}`,
      mode: s.mode,
      startedAt: s.startedAt,
      finishedAt,
      durationSec,
      totalItems: s.correctCount + s.wrongCount,
      correctCount: s.correctCount,
      wrongCount: s.wrongCount,
      mistakeIds: s.sessionMistakes.map((m) => m.id),
      kanjiIds: s.queue.map((k) => k.id),
      newlyLearnedIds: s.newlyLearnedIds,
      masteredIds: s.masteredIds,
    };
    onCompleteSession(rec);
    setSession({ ...s, phase: 'summary', finishedAt, durationSec });
  };

  const advanceOrFinish = (updated: ActiveSessionState) => {
    const nextIdx = updated.index + 1;
    setFlipped(false);
    setSelectedOptionIdx(null);
    setWritingDone(null);
    setGuidedLearnTraced(false);
    setTypingInput('');
    setTypingResult(null);

    if (updated.phase === 'learn') {
      if (nextIdx < updated.queue.length) {
        setSession({ ...updated, index: nextIdx, itemShownAt: Date.now() });
      } else {
        setQuizQuestions(updated.queue.map((k, idx) => buildQuizQuestion(k, idx, lang, getKanjiMeaning)));
        setSession({ ...updated, phase: 'quiz', index: 0, itemShownAt: Date.now() });
      }
      return;
    }

    if (nextIdx < updated.queue.length) {
      setSession({ ...updated, index: nextIdx, itemShownAt: Date.now() });
    } else {
      finishAndSaveSession(updated);
    }
  };

  const currentKanji = session ? session.queue[session.index] : undefined;
  const currentProgress = currentKanji
    ? store.progress[currentKanji.id] || createInitialProgress(currentKanji.id)
    : undefined;

  const nextIntervalLabels = useMemo(() => {
    if (!currentProgress) return null;
    return previewNextIntervals(currentProgress, lang);
  }, [currentProgress, lang]);

  // Auto-focus typing input when showing a new typing card
  useEffect(() => {
    if (session?.phase === 'typing' && !typingResult) {
      window.setTimeout(() => typingInputRef.current?.focus(), 30);
    }
  }, [session?.phase, session?.index, typingResult, typingKind]);

  // Shared Flashcard rate handler (used by click AND keyboard shortcuts 1-4)
  const submitFlashcardRating = (rating: ReviewRating) => {
    if (!session || !currentKanji || session.phase !== 'flashcard' || !flipped) return;
    const responseMs = Date.now() - session.itemShownAt;
    const isWrong = rating === 1;
    const res = onRecordReview({
      kanjiId: currentKanji.id,
      rating,
      skill: 'meaning',
      responseMs,
      mistake: isWrong
        ? {
            category: 'meaning_recall',
            detail: `Quên mặt chữ / nghĩa của 「${currentKanji.char}」 (${currentKanji.hanViet} - ${currentKanji.meaning}) khi ôn SRS.`,
          }
        : undefined,
    });

    const updated: ActiveSessionState = {
      ...session,
      correctCount: session.correctCount + (isWrong ? 0 : 1),
      wrongCount: session.wrongCount + (isWrong ? 1 : 0),
      sessionMistakes: res.createdMistake ? [...session.sessionMistakes, res.createdMistake] : session.sessionMistakes,
      wrongKanjiIds: isWrong ? [...session.wrongKanjiIds, currentKanji.id] : session.wrongKanjiIds,
      newlyLearnedIds:
        res.prevStatus === 'new' ? [...session.newlyLearnedIds, currentKanji.id] : session.newlyLearnedIds,
      masteredIds:
        res.prevStatus !== 'mastered' && res.nextStatus === 'mastered'
          ? [...session.masteredIds, currentKanji.id]
          : session.masteredIds,
    };
    if (isWrong) {
      setCombo(0);
      triggerReaction('encourage', false);
    } else {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      triggerReaction('happy', rating === 4 || nextCombo >= 2);
    }
    advanceOrFinish(updated);
  };

  // Shared Quiz choice handler (used by click AND keyboard shortcuts 1-4)
  const submitQuizOption = (idx: number) => {
    if (!session || session.phase !== 'quiz' || selectedOptionIdx !== null) return;
    const question = quizQuestions[session.index];
    if (!question || !question.options[idx]) return;
    setSelectedOptionIdx(idx);
    const chosen = question.options[idx];
    const responseMs = Date.now() - session.itemShownAt;
    const isCorrect = chosen.isCorrect;

    let mistakePayload: { category: MistakeCategory; detail: string; confusedWith?: string } | undefined;
    if (!isCorrect) {
      const confusedWith =
        question.mistakeCategory === 'visual_confusion' ||
        (chosen.kanjiChar && question.kanji.confusableWith.includes(chosen.kanjiChar))
          ? chosen.kanjiChar
          : undefined;
      mistakePayload = {
        category: confusedWith ? 'visual_confusion' : question.mistakeCategory,
        confusedWith,
        detail:
          question.kind === 'reading'
            ? `Chọn sai cách đọc 「${chosen.label}」 cho ${question.promptMain} (đúng là 「${question.options.find((o) => o.isCorrect)?.label}」).`
            : question.kind === 'visual_trap'
            ? `Nhầm chữ 「${chosen.label}」 với 「${question.kanji.char}」 (${question.kanji.hanViet} - ${question.kanji.meaning}).`
            : question.kind === 'context_grammar'
            ? `Điền nhầm 「${chosen.label}」 vào câu ngữ pháp 「${question.kanji.grammarExample.sentence}」.`
            : `Nhầm nghĩa của 「${question.kanji.char}」 (${question.kanji.hanViet}) với 「${chosen.label}」.`,
      };
    }

    const res = onRecordReview({
      kanjiId: question.kanji.id,
      rating: isCorrect ? 3 : 1,
      skill: question.skill,
      responseMs,
      mistake: mistakePayload,
    });

    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        correctCount: prev.correctCount + (isCorrect ? 1 : 0),
        wrongCount: prev.wrongCount + (isCorrect ? 0 : 1),
        sessionMistakes: res.createdMistake ? [...prev.sessionMistakes, res.createdMistake] : prev.sessionMistakes,
        wrongKanjiIds: isCorrect ? prev.wrongKanjiIds : [...prev.wrongKanjiIds, question.kanji.id],
        newlyLearnedIds:
          res.prevStatus === 'new' ? [...prev.newlyLearnedIds, question.kanji.id] : prev.newlyLearnedIds,
        masteredIds:
          res.prevStatus !== 'mastered' && res.nextStatus === 'mastered'
            ? [...prev.masteredIds, question.kanji.id]
            : prev.masteredIds,
      };
    });
  };

  // Keyboard shortcuts during active study sessions (Space, 1-4, Enter, A)
  useEffect(() => {
    if (!session || !currentKanji || session.phase === 'summary') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (session.phase === 'typing') {
        if (typingResult && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          advanceOrFinish(typingResult.nextSession);
        } else if (!inInput && (e.key === 'a' || e.key === 'A')) {
          e.preventDefault();
          speakJapanese(currentKanji.vocab[0]?.word || currentKanji.char);
        }
        return;
      }

      if (inInput) return;

      if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        speakJapanese(currentKanji.vocab[0]?.word || currentKanji.char);
        return;
      }

      if (session.phase === 'flashcard') {
        if (!flipped && (e.key === ' ' || e.key === 'Enter')) {
          e.preventDefault();
          setFlipped(true);
        } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          submitFlashcardRating(Number(e.key) as ReviewRating);
        }
      } else if (session.phase === 'quiz') {
        if (selectedOptionIdx === null && ['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          submitQuizOption(Number(e.key) - 1);
        } else if (selectedOptionIdx !== null && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          advanceOrFinish(session);
        }
      } else if (session.phase === 'learn' && e.key === 'Enter') {
        e.preventDefault();
        advanceOrFinish(session);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, currentKanji, flipped, selectedOptionIdx, typingResult, quizQuestions]);

  // ====== LOBBY VIEW ======
  if (!session) {
    const dueCount = analytics.dueNowCount;
    const weakCount = analytics.weakKanjiList.length;
    const targetLevelForNew: JlptLevel = selectedLevel === 'ALL' ? store.settings.targetJlpt : selectedLevel;
    const unlearnedInLevel = KANJI_BY_LEVEL[targetLevelForNew].filter(
      (k) => !store.progress[k.id] || store.progress[k.id].status === 'new'
    ).length;

    const studyModes = [
      {
        id: 'srs_due' as const,
        icon: Brain,
        title: t('mode1Title').replace(/^\d+\.\s*/, ''),
        desc: t('mode1Desc'),
        badge: dueCount > 0 ? t('dueBadge', { n: dueCount }) : t('cleanQueueBadge'),
        badgeAlert: dueCount > 0,
        cta: dueCount > 0 ? t('mode1BtnDue', { n: dueCount }) : t('mode1BtnFree'),
        primary: true,
        onClick: () => startSession('srs_due'),
      },
      {
        id: 'typing_recall' as const,
        icon: Keyboard,
        title: t('mode2Title').replace(/^\d+\.\s*/, ''),
        desc: t('mode2Desc'),
        badge: t('mode2Badge'),
        badgeAlert: false,
        cta: t('mode2Btn'),
        primary: false,
        onClick: () => startSession('typing_recall'),
      },
      {
        id: 'guided_new' as const,
        icon: GraduationCap,
        title: t('mode3Title').replace(/^\d+\.\s*/, ''),
        desc: t('mode3Desc'),
        badge: `${targetLevelForNew} · ${t('charsUnit', { n: unlearnedInLevel })}`,
        badgeAlert: false,
        cta: t('mode3Btn', { level: targetLevelForNew }),
        primary: false,
        onClick: () => startSession('guided_new', { level: targetLevelForNew }),
      },
      {
        id: 'weakness_clinic' as const,
        icon: Stethoscope,
        title: t('mode4Title').replace(/^\d+\.\s*/, ''),
        desc: t('mode4Desc'),
        badge: t('mode4Badge', { n: weakCount }),
        badgeAlert: weakCount > 0,
        cta: t('mode4Btn'),
        primary: false,
        onClick: () => startSession('weakness_clinic'),
      },
      {
        id: 'context_quiz' as const,
        icon: HelpCircle,
        title: t('mode5Title').replace(/^\d+\.\s*/, ''),
        desc: t('mode5Desc'),
        badge: t('mode5Badge'),
        badgeAlert: false,
        cta: t('mode5Btn'),
        primary: false,
        onClick: () => startSession('context_quiz'),
      },
      {
        id: 'writing_drill' as const,
        icon: PenTool,
        title: t('mode6Title').replace(/^\d+\.\s*/, ''),
        desc: t('mode6Desc'),
        badge: t('mode6Badge'),
        badgeAlert: false,
        cta: t('mode6Btn'),
        primary: false,
        onClick: () => startSession('writing_drill'),
      },
    ];

    return (
      <div>
        <div className="section-header">
          <div>
            <h1 className="page-title">{t('studyTitle')}</h1>
            <p className="page-subtitle">{t('studySub')}</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => startSession(dueCount > 0 ? 'srs_due' : 'typing_recall', { maxItems: 10 })}
            >
              <Zap size={15} /> {t('quickSprintBtn')}
            </button>
          </div>
        </div>

        {/* Choose Level Scope */}
        <div className="filter-tabs" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`tab-chip ${selectedLevel === 'ALL' ? 'active' : ''}`}
            onClick={() => setSelectedLevel('ALL')}
          >
            {t('allLevelsChip')}
          </button>
          {JLPT_LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              className={`tab-chip ${selectedLevel === lvl ? 'active' : ''}`}
              onClick={() => setSelectedLevel(lvl)}
            >
              {t('levelChip', { level: lvl })}
            </button>
          ))}
        </div>

        {/* Clean Vertical Study Mode List */}
        <div className="study-mode-list card" data-testid="study-mode-list">
          {studyModes.map((m) => {
            const Icon = m.icon;
            return (
              <div
                key={m.id}
                role="button"
                tabIndex={0}
                className={`study-mode-row ${m.primary ? 'is-primary' : ''}`}
                onClick={m.onClick}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    m.onClick();
                  }
                }}
                data-testid={`study-mode-${m.id}`}
              >
                <div className={`study-mode-icon ${m.primary ? 'primary' : ''}`}>
                  <Icon size={18} strokeWidth={2} />
                </div>

                <div className="study-mode-info">
                  <div className="study-mode-title-row">
                    <span className="study-mode-title">{m.title}</span>
                    <span className={`study-mode-meta ${m.badgeAlert ? 'alert' : ''}`}>
                      {m.badge}
                    </span>
                  </div>
                  <p className="study-mode-desc">{m.desc}</p>
                </div>

                <div className="study-mode-action">
                  <span className={`btn btn-sm ${m.primary ? 'btn-primary' : 'btn-secondary'}`}>
                    {m.cta}
                    <ArrowRight size={14} className="study-mode-arrow" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ====== POST-SESSION DIAGNOSTIC SUMMARY ======
  if (session.phase === 'summary') {
    const total = session.correctCount + session.wrongCount;
    const acc = total > 0 ? Math.round((session.correctCount / total) * 100) : 100;
    const uniqueWrongIds = Array.from(new Set(session.wrongKanjiIds));
    const durationSec =
      session.durationSec ?? Math.max(1, Math.round(((session.finishedAt || Date.now()) - session.startedAt) / 1000));
    const avgSecPerItem = total > 0 ? Math.max(1, Math.round(durationSec / total)) : durationSec;

    const xpBefore = session.xpAtStart;
    const xpNow = computeTotalXp(store, analytics.currentStreak);
    const xpEarned = Math.max(0, xpNow - xpBefore);
    const rankBefore = getRankProgress(xpBefore);
    const rankNow = getRankProgress(xpNow);
    const rankedUp = rankNow.current.tier > rankBefore.current.tier;
    const barBeforePct = rankedUp ? 0 : rankBefore.tierProgressPct;
    const barNowPct = rankNow.tierProgressPct;

    // XP breakdown tags
    const xpParts: string[] = [];
    if (session.masteredIds.length > 0) {
      xpParts.push(
        lang === 'en'
          ? `${session.masteredIds.length} mastered (+${session.masteredIds.length * 25})`
          : lang === 'ja'
          ? `習得${session.masteredIds.length}字 (+${session.masteredIds.length * 25})`
          : `${session.masteredIds.length} chữ thuộc (+${session.masteredIds.length * 25})`
      );
    }
    if (session.newlyLearnedIds.length > 0) {
      xpParts.push(
        lang === 'en'
          ? `${session.newlyLearnedIds.length} new (+${session.newlyLearnedIds.length * 6})`
          : lang === 'ja'
          ? `新出${session.newlyLearnedIds.length}字 (+${session.newlyLearnedIds.length * 6})`
          : `${session.newlyLearnedIds.length} chữ mới (+${session.newlyLearnedIds.length * 6})`
      );
    }
    if (total > 0) {
      xpParts.push(
        lang === 'en'
          ? `${total} reviews (+${total * 2})`
          : lang === 'ja'
          ? `復習${total}回 (+${total * 2})`
          : `${total} lượt ôn (+${total * 2})`
      );
    }
    const baseXpFromCards =
      session.masteredIds.length * 25 + session.newlyLearnedIds.length * 6 + total * 2;
    const streakBonusXp = Math.max(0, xpEarned - baseXpFromCards);
    if (streakBonusXp > 0) {
      xpParts.push(
        lang === 'en'
          ? `Streak bonus (+${streakBonusXp})`
          : lang === 'ja'
          ? `連続学習 (+${streakBonusXp})`
          : `Chuỗi chuyên cần (+${streakBonusXp})`
      );
    }

    // Group mistakes by category in this session
    const catCounts: Partial<Record<MistakeCategory, number>> = {};
    session.sessionMistakes.forEach((m) => {
      catCounts[m.category] = (catCounts[m.category] || 0) + 1;
    });

    return (
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        <div className="card" style={{ marginBottom: 18, textAlign: 'center', padding: 28, position: 'relative', overflow: 'hidden' }}>
          <SakuraBurst active={rankedUp} />
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <StudyBuddy
              mood={acc >= 70 ? 'victory' : 'encourage'}
              combo={combo}
              lang={lang}
              size={62}
            />
          </div>
          <h1 className="page-title" style={{ fontSize: 26 }}>
            {lang === 'en' ? 'Session Complete!' : lang === 'ja' ? '学習セッション完了！' : 'Hoàn thành phiên học!'}
          </h1>
          <p className="page-subtitle">
            {lang === 'en'
              ? acc >= 85
                ? 'Outstanding accuracy! Your long-term Kanji memory is getting much stronger.'
                : acc >= 65
                ? 'Solid session — review the detected mistakes below right while memory is fresh.'
                : 'Important blind spots spotted! Fixing these right now doubles next-session retention.'
              : lang === 'ja'
              ? acc >= 85
                ? '素晴らしい正答率です！長期記憶への定着が順調に進んでいます。'
                : acc >= 65
                ? '良いペースです。記憶が新しいうちに下のミスを確認しましょう。'
                : '重要な弱点が見つかりました。今すぐ見直すことで次回の定着率が大きく上がります。'
              : acc >= 85
              ? 'Phong độ tuyệt vời! Trí nhớ dài hạn của bạn đang được củng cố rất chắc chắn.'
              : acc >= 65
              ? 'Kết quả khá tốt — hãy xem kỹ các lỗi sai vừa phát hiện bên dưới để sửa ngay khi trí nhớ còn nóng!'
              : 'Phát hiện nhiều điểm mù quan trọng! Đây là tin tốt vì sửa ngay bây giờ giúp bạn nhớ gấp đôi lần sau.'}
          </p>

          <div className="summary-stat-grid">
            <div className="card-subtle summary-stat-tile">
              <div className="summary-stat-label">{t('statAccuracy')}</div>
              <div className="summary-stat-value" style={{ color: acc >= 80 ? 'var(--jade)' : 'var(--danger)' }}>
                {acc}%
              </div>
              <div className="summary-stat-sub">
                {session.correctCount} / {total}
                {session.sessionMistakes.length > 0
                  ? ` · ${session.sessionMistakes.length} ${lang === 'en' ? 'err' : lang === 'ja' ? 'ミス' : 'lỗi'}`
                  : ''}
              </div>
            </div>

            <div className="card-subtle summary-stat-tile" data-testid="summary-duration">
              <div className="summary-stat-label">
                <Clock size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                {lang === 'en' ? 'Completion Time' : lang === 'ja' ? '所要時間' : 'Thời gian hoàn thành'}
              </div>
              <div className="summary-stat-value" style={{ color: 'var(--accent)' }}>
                {formatDurationExact(durationSec, lang)}
              </div>
              <div className="summary-stat-sub">
                {lang === 'en'
                  ? `~${avgSecPerItem}s / kanji`
                  : lang === 'ja'
                  ? `約${avgSecPerItem}秒 / 字`
                  : `~${avgSecPerItem} giây / chữ`}
              </div>
            </div>

            <div className="card-subtle summary-stat-tile summary-stat-xp" data-testid="summary-xp">
              <div className="summary-stat-label">
                <Zap size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                {lang === 'en' ? 'XP Earned' : lang === 'ja' ? '獲得経験値' : 'Điểm kinh nghiệm'}
              </div>
              <div className="summary-stat-value" style={{ color: '#b45309' }}>
                +{xpEarned} XP
              </div>
              <div className="summary-stat-sub">
                {lang === 'en'
                  ? `Total ${xpNow.toLocaleString()} XP`
                  : lang === 'ja'
                  ? `累計 ${xpNow.toLocaleString()} XP`
                  : `Tổng ${xpNow.toLocaleString()} XP`}
              </div>
            </div>

            <div className="card-subtle summary-stat-tile">
              <div className="summary-stat-label">
                {lang === 'en' ? 'New Progress' : lang === 'ja' ? '新規進捗' : 'Tiến triển mới'}
              </div>
              <div className="summary-stat-value" style={{ color: 'var(--indigo)' }}>
                +{session.newlyLearnedIds.length}
              </div>
              <div className="summary-stat-sub">
                {session.masteredIds.length > 0
                  ? `+${session.masteredIds.length} ${t('statusMastered')}`
                  : session.sessionMistakes.length > 0
                  ? lang === 'en'
                    ? `${uniqueWrongIds.length} to review`
                    : lang === 'ja'
                    ? `復習 ${uniqueWrongIds.length}字`
                    : `${uniqueWrongIds.length} chữ cần ôn`
                  : 'SRS synced ✓'}
              </div>
            </div>
          </div>

          {/* Rank Progression Card */}
          <div className={`rank-progress-card ${rankedUp ? 'ranked-up' : ''}`} data-testid="summary-rank-card">
            <div className="rank-card-top">
              <div className="rank-current-identity">
                <div
                  className="rank-seal-badge jp-serif"
                  style={{
                    color: rankNow.current.color,
                    background: rankNow.current.bg,
                    borderColor: rankNow.current.border,
                  }}
                >
                  {rankNow.current.kanji}
                </div>
                <div style={{ textAlign: 'left' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <span className="rank-tier-tag" style={{ color: rankNow.current.color, background: rankNow.current.bg }}>
                      {lang === 'en'
                        ? `Rank ${rankNow.current.tier}`
                        : lang === 'ja'
                        ? `ランク ${rankNow.current.tier}`
                        : `Hạng ${rankNow.current.tier}`}
                    </span>
                    <strong className="rank-name-title">{rankNow.current.name[lang]}</strong>
                    {rankedUp && (
                      <span className="rank-up-pill">
                        <Sparkles size={11} />
                        {lang === 'en' ? 'RANK UP!' : lang === 'ja' ? 'ランクアップ！' : 'LÊN HẠNG MỚI!'}
                      </span>
                    )}
                  </div>
                  <div className="rank-xp-meta">
                    {xpParts.length > 0
                      ? xpParts.join(' · ')
                      : `${xpNow.toLocaleString()} XP`}
                  </div>
                </div>
              </div>

              {rankNow.next ? (
                <div className="rank-next-target">
                  <span className="rank-next-label">
                    {lang === 'en' ? 'Next rank' : lang === 'ja' ? '次のランク' : 'Hạng kế tiếp'}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, justifyContent: 'flex-end' }}>
                    <span
                      className="rank-mini-seal jp-serif"
                      style={{ color: rankNow.next.color, background: rankNow.next.bg, borderColor: rankNow.next.border }}
                    >
                      {rankNow.next.kanji}
                    </span>
                    <strong style={{ fontSize: 13, color: 'var(--text)' }}>{rankNow.next.name[lang]}</strong>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 700 }}>
                      ({rankNow.next.minXp.toLocaleString()} XP)
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rank-next-target">
                  <span className="rank-up-pill">
                    {lang === 'en' ? 'MAX RANK' : lang === 'ja' ? '最高ランク到達' : 'ĐẠT HẠNG TỐI ĐA'}
                  </span>
                </div>
              )}
            </div>

            <div className="rank-bar-track" role="progressbar" aria-valuenow={barNowPct} aria-valuemin={0} aria-valuemax={100}>
              <div
                className="rank-bar-base"
                style={{ width: `${barBeforePct}%`, background: rankNow.current.color }}
              />
              {barNowPct > barBeforePct && (
                <div
                  className="rank-bar-gained"
                  style={{ left: `${barBeforePct}%`, width: `${barNowPct - barBeforePct}%` }}
                />
              )}
            </div>

            <div className="rank-card-footer">
              <span>
                {rankNow.next ? (
                  lang === 'en' ? (
                    <>
                      <strong>{rankNow.xpToNext.toLocaleString()} XP</strong> more to reach{' '}
                      <strong>{rankNow.next.name.en}</strong>
                    </>
                  ) : lang === 'ja' ? (
                    <>
                      <strong>{rankNow.next.name.ja}</strong> まであと{' '}
                      <strong>{rankNow.xpToNext.toLocaleString()} XP</strong>
                    </>
                  ) : (
                    <>
                      Còn <strong>{rankNow.xpToNext.toLocaleString()} XP</strong> nữa để lên hạng{' '}
                      <strong>{rankNow.next.name.vi}</strong>
                    </>
                  )
                ) : lang === 'en' ? (
                  'You have reached the highest KanjiSensei rank!'
                ) : lang === 'ja' ? (
                  'KanjiSensei 最高ランクに到達しました！'
                ) : (
                  'Bạn đã chinh phục hạng cao nhất của KanjiSensei!'
                )}
              </span>
              <span className="rank-bar-numbers">
                {rankNow.next
                  ? `${xpNow.toLocaleString()} / ${rankNow.next.minXp.toLocaleString()} XP (${barNowPct}%)`
                  : `${xpNow.toLocaleString()} XP · 100%`}
              </span>
            </div>
          </div>

          {/* Instant Progress Agent Post-Session Update Banner */}
          {store.agentNote && (
            <div className="agent-session-banner" data-testid="agent-session-update">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                <span className="agent-pill-badge">
                  <Sparkles size={12} /> Progress Agent ·{' '}
                  {lang === 'en'
                    ? 'Study Notes Updated ✓'
                    : lang === 'ja'
                    ? '学習メモを自動更新 ✓'
                    : 'Đã tự động cập nhật Ghi chú tiến độ ✓'}
                </span>
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 700, textAlign: 'left', marginBottom: 4 }}>
                {store.agentNote.headline[lang]}
              </div>
              <div style={{ fontSize: 12.8, color: 'var(--text-secondary)', textAlign: 'left' }}>
                {store.agentNote.summary[lang]}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 20, flexWrap: 'wrap' }}>
            {uniqueWrongIds.length > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => startSession('weakness_clinic', { kanjiIds: uniqueWrongIds })}
              >
                <RotateCcw size={15} /> {t('reviewWeakBtn', { n: uniqueWrongIds.length })}
              </button>
            )}
            <button type="button" className="btn btn-indigo" onClick={onGoToAnalytics}>
              {t('viewAnalytics')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setSession(null)}>
              {t('navStudy')}
            </button>
          </div>
        </div>

        {/* Detailed Mistakes Caught in This Session */}
        {session.sessionMistakes.length > 0 && (
          <div className="card">
            <h2 style={{ margin: '0 0 12px', fontSize: 16.5, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle size={18} color="var(--danger)" />
              {lang === 'en'
                ? 'Mistakes Caught in This Session'
                : lang === 'ja'
                ? 'このセッションで検出されたミス'
                : 'Nhận diện lỗi sai trong phiên vừa học & Cách sửa ngay'}
            </h2>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              {(Object.entries(catCounts) as Array<[MistakeCategory, number]>).map(([cat, cnt]) => {
                const meta = getMistakeLabel(cat, lang);
                return (
                  <span
                    key={cat}
                    className="pill"
                    style={{ background: `${meta.color}1a`, color: meta.color }}
                  >
                    {meta.label}: {cnt}
                  </span>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {session.sessionMistakes.map((m) => {
                const k = KANJI_BY_ID[m.kanjiId];
                const meta = getMistakeLabel(m.category, lang);
                return (
                  <div key={m.id} className="insight-item weakness">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="jp-serif" style={{ fontSize: 28, fontWeight: 800 }}>
                          {m.kanjiId}
                        </span>
                        <div>
                          <strong style={{ fontSize: 14 }}>
                            {k ? `${lang === 'vi' ? `${k.hanViet} — ` : ''}${getKanjiMeaning(k)}` : m.kanjiId}
                          </strong>
                          <div>
                            <span
                              className="pill"
                              style={{ background: `${meta.color}1a`, color: meta.color, fontSize: 10.5, padding: '1px 7px' }}
                            >
                              {meta.label}
                            </span>
                          </div>
                        </div>
                      </div>
                      {k && (
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => onOpenKanjiDetail(k)}
                        >
                          {t('strokeNumbersBtn')}
                        </button>
                      )}
                    </div>
                    <div style={{ fontSize: 13 }}>{m.detail}</div>
                    {k && (
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        <strong>{t('mnemonicLabel')}</strong> {k.mnemonic}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!currentKanji || !currentProgress) return null;

  const progressPct = Math.round(((session.index + 1) / session.queue.length) * 100);

  // ====== ACTIVE SESSION HEADER ======
  const topBar = (
    <div style={{ maxWidth: 920, margin: '0 auto 18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 12 }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSession(null)}>
          <ArrowLeft size={15} /> {t('exitSession')}
        </button>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
          {session.index + 1} / {session.queue.length}
        </div>
        <span className={`pill pill-${currentKanji.jlpt.toLowerCase()}`}>{currentKanji.jlpt}</span>
      </div>
      <div className="progress-track" style={{ height: 7 }}>
        <div className="progress-seg-mastered" style={{ width: `${progressPct}%`, transition: 'width 0.25s ease' }} />
      </div>
    </div>
  );

  // ====== PHASE 1: GUIDED NEW KANJI LEARNING (4-STEP METHOD) ======
  if (session.phase === 'learn') {
    return (
      <div>
        {topBar}
        <div style={{ maxWidth: 920, margin: '0 auto' }} className="card">
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(290px, 340px) 1fr', gap: 22 }} className="modal-body-inline">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 800 }}>Tập viết từng nét 1 → {currentKanji.strokeCount}</span>
                {guidedLearnTraced && <span className="pill status-mastered">Đã tập viết ✓</span>}
              </div>
              <StrokeOrderStudio
                kanjiId={currentKanji.id}
                initialMode="animate"
                compact
                onPracticeComplete={() => setGuidedLearnTraced(true)}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>ÂM HÁN VIỆT & NGHĨA</div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--accent)' }}>
                    {currentKanji.char} — {currentKanji.hanViet}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{currentKanji.meaning}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => speakJapanese(currentKanji.vocab[0]?.word || currentKanji.char)}
                >
                  <Volume2 size={15} /> Nghe
                </button>
              </div>

              {/* Radicals + Mnemonic */}
              <div className="card-subtle">
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--amber)', marginBottom: 6 }}>
                  BỘ THỦ & CÂU CHUYỆN CHIẾT TỰ
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  {currentKanji.radicals.map((r, i) => (
                    <span key={i} className="pill" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
                      <strong className="jp-serif" style={{ fontSize: 15, color: 'var(--accent)' }}>{r.symbol}</strong>
                      {r.name} ({r.meaning})
                    </span>
                  ))}
                </div>
                <div style={{ fontSize: 13.5, display: 'flex', gap: 8 }}>
                  <Lightbulb size={16} color="var(--amber)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{currentKanji.mnemonic}</span>
                </div>
              </div>

              {/* On / Kun */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="card-subtle" style={{ padding: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--indigo)' }}>ÂM ON</div>
                  <div className="jp-sans" style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}>
                    {currentKanji.onyomi.map((r) => `${r.kana} (${r.romaji})`).join(', ') || '—'}
                  </div>
                </div>
                <div className="card-subtle" style={{ padding: 10 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--jade)' }}>ÂM KUN</div>
                  <div className="jp-sans" style={{ fontSize: 14, fontWeight: 700, marginTop: 3 }}>
                    {currentKanji.kunyomi.map((r) => `${r.kana} (${r.romaji})`).join(', ') || '—'}
                  </div>
                </div>
              </div>

              {/* Practical Vocab + Grammar */}
              <div className="card-subtle">
                <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--indigo)', marginBottom: 6 }}>
                  TỪ VỰNG & NGỮ PHÁP THỰC DỤNG
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  {currentKanji.vocab.slice(0, 3).map((v, i) => (
                    <button
                      key={i}
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => speakJapanese(v.word)}
                    >
                      <span className="jp-sans" style={{ fontWeight: 700 }}>{v.word}</span>
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>({v.reading}: {v.meaning})</span>
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }} className="jp-sans">
                  {currentKanji.grammarExample.sentence}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  → {currentKanji.grammarExample.translation} ({currentKanji.grammarExample.grammarPoint})
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'auto' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => advanceOrFinish(session)}
                >
                  {session.index + 1 < session.queue.length
                    ? 'Đã nhớ, sang chữ tiếp theo'
                    : 'Hoàn tất học 5 chữ → Bắt đầu kiểm tra ngay!'}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ====== PHASE 2: FLASHCARD / SRS REVIEW ======
  if (session.phase === 'flashcard') {
    const activeMood: BuddyMood = reactionMood || (flipped ? 'reveal' : 'thinking');
    const strokePrompt =
      lang === 'en'
        ? `Stroke order (${currentKanji.strokeCount} ${currentKanji.strokeCount === 1 ? 'stroke' : 'strokes'} — follow 1→${currentKanji.strokeCount})`
        : lang === 'ja'
        ? `正しい書き順（${currentKanji.strokeCount}画 — 1→${currentKanji.strokeCount}の順で確認）`
        : `Thứ tự nét viết chuẩn (${currentKanji.strokeCount} nét — nhìn số 1→${currentKanji.strokeCount} để nhớ cách viết)`;

    return (
      <div>
        {topBar}
        <div
          key={`fc-${currentKanji.id}-${session.index}`}
          style={{ maxWidth: 720, margin: '0 auto', position: 'relative', overflow: 'hidden' }}
          className="card fc-card-enter"
        >
          <SakuraBurst key={burstKey} active={burstKey > 0} />

          {/* Expressive Japanese Study Buddy & Live Combo Strip */}
          <div className="fc-buddy-header">
            <StudyBuddy mood={activeMood} combo={combo} lang={lang} size={40} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              {combo >= 2 && (
                <span className="combo-pill" data-testid="combo-pill">
                  <Sparkles size={12} /> Combo ×{combo}
                </span>
              )}
              <span className="pill status-new" style={{ fontSize: 11.5 }}>
                {lang === 'en' && currentKanji.strokeCount === 1
                  ? '1 stroke'
                  : t('strokesUnit', { n: currentKanji.strokeCount })}
              </span>
            </div>
          </div>

          <div style={{ textAlign: 'center', padding: flipped ? '6px 8px 4px' : '12px 10px 8px' }}>
            {flipped ? (
              <div className="fc-flip-reveal fc-front-stack">
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
                  {strokePrompt}
                </div>
                <div className="fc-kanji-tile revealed">
                  <KanjiStrokeDiagram kanjiId={currentKanji.id} size={136} showNumbers />
                </div>
              </div>
            ) : (
              <div className="fc-front-stack">
                <button
                  type="button"
                  className="fc-kanji-tile front"
                  onClick={() => setFlipped(true)}
                  title={t('flipCardBtn')}
                  data-testid="flashcard-kanji-tile"
                >
                  <span className="fc-corner tl" />
                  <span className="fc-corner tr" />
                  <span className="fc-corner bl" />
                  <span className="fc-corner br" />
                  <span className="jp-serif fc-kanji-glyph">{currentKanji.char}</span>
                </button>

                {store.settings.showHanVietHint && currentKanji.radicals.length > 0 && (
                  <div className="fc-radical-hints">
                    <span className="fc-radical-prefix">
                      {lang === 'en' ? 'Radicals' : lang === 'ja' ? '部首ヒント' : 'Bộ thủ gợi ý'}
                    </span>
                    {currentKanji.radicals.map((r, i) => (
                      <span key={i} className="fc-radical-pill">
                        <strong className="jp-serif">{r.symbol}</strong>
                        <span>{r.name}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {!flipped ? (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-primary fc-flip-cta"
                style={{ minWidth: 248 }}
                onClick={() => setFlipped(true)}
                data-testid="flashcard-flip-btn"
              >
                <BookOpen size={16} /> {t('flipCardBtn')} <kbd className="kbd-key kbd-on-dark">Space</kbd>
              </button>
            </div>
          ) : (
            <div className="fc-answer-panel" style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginTop: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
                <div>
                  {lang === 'vi' && (
                    <span style={{ fontSize: 19, fontWeight: 800, color: 'var(--accent)', marginRight: 10 }}>
                      {currentKanji.hanViet}
                    </span>
                  )}
                  <span style={{ fontSize: 15.5, fontWeight: 700 }}>{getKanjiMeaning(currentKanji)}</span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => speakJapanese(currentKanji.vocab[0]?.word || currentKanji.char)}
                  >
                    <Volume2 size={14} /> {t('listen')} <kbd className="kbd-key">A</kbd>
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => onOpenKanjiDetail(currentKanji)}
                  >
                    {t('strokeNumbersBtn')}
                  </button>
                </div>
              </div>

              <div className="card-subtle" style={{ marginBottom: 10, padding: '10px 12px', fontSize: 12.8 }}>
                <div>
                  <strong>On:</strong> {currentKanji.onyomi.map((r) => r.kana).join(', ') || '—'} &nbsp;|&nbsp;
                  <strong>Kun:</strong> {currentKanji.kunyomi.map((r) => r.kana).join(', ') || '—'}
                </div>
                <div style={{ marginTop: 5 }}>
                  <strong>{t('mnemonicLabel')}</strong> {currentKanji.mnemonic}
                </div>
                <div style={{ marginTop: 5 }}>
                  <span className="jp-sans">{currentKanji.grammarExample.sentence}</span> —{' '}
                  {currentKanji.grammarExample.translation}
                </div>
              </div>

              <div style={{ fontSize: 12, fontWeight: 700, textAlign: 'center', color: 'var(--text-secondary)', marginBottom: 8 }}>
                {t('ratePrompt')}
              </div>
              <div className="srs-rating-grid">
                {(
                  [
                    { rating: 1 as ReviewRating, stamp: '再', label: t('rate1'), color: 'var(--danger)', cls: 'srs-rate-1' },
                    { rating: 2 as ReviewRating, stamp: '難', label: t('rate2'), color: 'var(--amber)', cls: 'srs-rate-2' },
                    { rating: 3 as ReviewRating, stamp: '良', label: t('rate3'), color: 'var(--indigo)', cls: 'srs-rate-3' },
                    { rating: 4 as ReviewRating, stamp: '優', label: t('rate4'), color: 'var(--jade)', cls: 'srs-rate-4' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.rating}
                    type="button"
                    className={`srs-rate-btn ${item.cls}`}
                    style={{ padding: '8px 10px' }}
                    onClick={() => submitFlashcardRating(item.rating)}
                    data-testid={`srs-rate-${item.rating}`}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, color: item.color }}>
                      <span className="srs-hanko jp-serif" style={{ borderColor: item.color, color: item.color }}>
                        {item.stamp}
                      </span>
                      <span>{item.label}</span>
                      <kbd className="kbd-key">{item.rating}</kbd>
                    </span>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {nextIntervalLabels?.[item.rating]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ====== PHASE 2B: WANIKANI-STYLE TYPING RECALL (Romaji -> Hiragana / Hán Việt) ======
  if (session.phase === 'typing') {
    const acceptedReadings = getAcceptedReadings(currentKanji);
    const hasReadings = acceptedReadings.size > 0;
    const activeKind = hasReadings ? typingKind : 'hanviet';

    const handleTypingChange = (val: string) => {
      if (activeKind === 'reading') {
        setTypingInput(convertRomajiToHiragana(val, false));
      } else {
        setTypingInput(val);
      }
    };

    const handleTypingSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (typingResult) {
        advanceOrFinish(typingResult.nextSession);
        return;
      }
      const raw = typingInput.trim();
      if (!raw) return;

      const responseMs = Date.now() - session.itemShownAt;
      let isCorrect = false;
      let submittedDisplay = raw;
      let expectedDisplay = '';

      if (activeKind === 'reading') {
        const norm = normalizeJapaneseReading(raw);
        submittedDisplay = norm || raw;
        isCorrect = acceptedReadings.has(norm);
        const onList = currentKanji.onyomi.map((r) => r.kana).join(', ');
        const kunList = currentKanji.kunyomi.map((r) => r.kana).join(', ');
        expectedDisplay = [onList ? `On: ${onList}` : '', kunList ? `Kun: ${kunList}` : '']
          .filter(Boolean)
          .join(' · ');
      } else {
        const normUser = normalizeVietnameseText(raw);
        const hvParts = currentKanji.hanViet
          .split(/[,/\s]+/)
          .map(normalizeVietnameseText)
          .filter(Boolean);
        const enParts = getEnglishMeaningById(currentKanji.id)
          .split(/[,;/]+/)
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        const fullHv = normalizeVietnameseText(currentKanji.hanViet);
        isCorrect =
          normUser === fullHv ||
          hvParts.includes(normUser) ||
          enParts.includes(raw.trim().toLowerCase());
        expectedDisplay =
          lang === 'vi'
            ? `${currentKanji.hanViet} (${currentKanji.meaning})`
            : getKanjiMeaning(currentKanji);
      }

      const rating: ReviewRating = isCorrect ? (responseMs < 3800 ? 4 : 3) : 1;
      const res = onRecordReview({
        kanjiId: currentKanji.id,
        rating,
        skill: activeKind === 'reading' ? 'onyomi' : 'meaning',
        responseMs,
        mistake: !isCorrect
          ? {
              category: activeKind === 'reading' ? 'reading_on_kun' : 'meaning_recall',
              detail:
                activeKind === 'reading'
                  ? `Gõ nhầm cách đọc 「${submittedDisplay}」 cho chữ 「${currentKanji.char}」 (${expectedDisplay}).`
                  : `Gõ nhầm Hán Việt 「${submittedDisplay}」 cho chữ 「${currentKanji.char}」 (đúng: ${currentKanji.hanViet}).`,
            }
          : undefined,
      });

      const nextSession: ActiveSessionState = {
        ...session,
        correctCount: session.correctCount + (isCorrect ? 1 : 0),
        wrongCount: session.wrongCount + (isCorrect ? 0 : 1),
        sessionMistakes: res.createdMistake ? [...session.sessionMistakes, res.createdMistake] : session.sessionMistakes,
        wrongKanjiIds: isCorrect ? session.wrongKanjiIds : [...session.wrongKanjiIds, currentKanji.id],
        newlyLearnedIds:
          res.prevStatus === 'new' ? [...session.newlyLearnedIds, currentKanji.id] : session.newlyLearnedIds,
        masteredIds:
          res.prevStatus !== 'mastered' && res.nextStatus === 'mastered'
            ? [...session.masteredIds, currentKanji.id]
            : session.masteredIds,
      };

      setTypingResult({ correct: isCorrect, submitted: submittedDisplay, expectedDisplay, nextSession });
    };

    return (
      <div>
        {topBar}
        <div style={{ maxWidth: 700, margin: '0 auto' }} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)' }}>
              {t('mode2Title')} — {activeKind === 'reading' ? t('typingReadingTab') : t('typingMeaningTab')}
            </span>
            {hasReadings && !typingResult && (
              <div style={{ display: 'flex', gap: 5 }}>
                <button
                  type="button"
                  className={`tab-chip ${typingKind === 'reading' ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => {
                    setTypingKind('reading');
                    setTypingInput('');
                  }}
                >
                  {t('typingReadingTab')}
                </button>
                <button
                  type="button"
                  className={`tab-chip ${typingKind === 'hanviet' ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => {
                    setTypingKind('hanviet');
                    setTypingInput('');
                  }}
                >
                  {t('typingMeaningTab')}
                </button>
              </div>
            )}
          </div>

          <div style={{ textAlign: 'center', padding: '12px 10px' }}>
            {typingResult ? (
              <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 8px' }}>
                <KanjiStrokeDiagram kanjiId={currentKanji.id} size={166} showNumbers />
              </div>
            ) : (
              <div className="jp-serif" style={{ fontSize: 102, fontWeight: 800, lineHeight: 1.1 }}>
                {currentKanji.char}
              </div>
            )}
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>
              {activeKind === 'reading'
                ? `${getKanjiMeaning(currentKanji)}${lang === 'vi' ? ` (${currentKanji.hanViet})` : ''}`
                : `${[...currentKanji.onyomi, ...currentKanji.kunyomi].slice(0, 2).map((r) => r.kana).join(', ') || '—'}`}
            </div>
          </div>

          <form onSubmit={handleTypingSubmit} style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                ref={typingInputRef}
                type="text"
                className="input-box jp-sans"
                style={{
                  flex: 1,
                  fontSize: 18,
                  fontWeight: 700,
                  textAlign: 'center',
                  padding: '12px 14px',
                  borderColor: typingResult
                    ? typingResult.correct
                      ? 'var(--jade)'
                      : 'var(--danger)'
                    : undefined,
                }}
                placeholder={activeKind === 'reading' ? t('typingReadingPh') : t('typingMeaningPh')}
                value={typingInput}
                onChange={(e) => handleTypingChange(e.target.value)}
                disabled={Boolean(typingResult)}
                data-testid="typing-recall-input"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
              />
              {!typingResult && (
                <button type="submit" className="btn btn-primary" disabled={!typingInput.trim()}>
                  {t('checkBtn')} <kbd className="kbd-key kbd-on-dark">Enter</kbd>
                </button>
              )}
            </div>
          </form>

          {typingResult && (
            <div style={{ marginTop: 14 }}>
              <div
                className={`insight-item ${typingResult.correct ? 'strength' : 'weakness'}`}
                style={{ marginBottom: 12 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 14, color: typingResult.correct ? 'var(--jade)' : 'var(--danger)' }}>
                    {typingResult.correct
                      ? `✓ 「${typingResult.submitted}」`
                      : `✗ 「${typingResult.submitted}」`}
                  </strong>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => speakJapanese(currentKanji.vocab[0]?.word || currentKanji.char)}
                  >
                    <Volume2 size={14} /> {t('listen')} <kbd className="kbd-key">A</kbd>
                  </button>
                </div>
                <div style={{ fontSize: 13 }}>
                  {lang === 'vi' ? `${currentKanji.hanViet} — ` : ''}
                  {getKanjiMeaning(currentKanji)} · {typingResult.expectedDisplay}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  <span className="jp-sans">{currentKanji.grammarExample.sentence}</span> —{' '}
                  {currentKanji.grammarExample.translation}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => onOpenKanjiDetail(currentKanji)}
                >
                  「{currentKanji.char}」
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => advanceOrFinish(typingResult.nextSession)}
                >
                  {session.index + 1 < session.queue.length ? t('nextCharBtn') : t('viewSummaryBtn')}{' '}
                  <kbd className="kbd-key kbd-on-dark">Enter</kbd>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ====== PHASE 3: INTERACTIVE WRITING DRILL ======
  if (session.phase === 'writing') {
    const handleCompleteWritingCard = () => {
      const resData = writingDone || { passedAll: false, mistakes: 2, avgScore: 60 };
      const responseMs = Date.now() - session.itemShownAt;
      const rating: ReviewRating = resData.mistakes === 0 ? 4 : resData.mistakes === 1 ? 3 : resData.mistakes <= 3 ? 2 : 1;
      const isWrong = resData.mistakes >= 2;

      const res = onRecordReview({
        kanjiId: currentKanji.id,
        rating,
        skill: 'writing',
        responseMs,
        isWritingPractice: true,
        mistake: isWrong
          ? {
              category: 'stroke_order',
              detail: `Sai ${resData.mistakes} nét khi tự viết chữ 「${currentKanji.char}」 (${currentKanji.hanViet}, ${currentKanji.strokeCount} nét).`,
            }
          : undefined,
      });

      const updated: ActiveSessionState = {
        ...session,
        correctCount: session.correctCount + (isWrong ? 0 : 1),
        wrongCount: session.wrongCount + (isWrong ? 1 : 0),
        sessionMistakes: res.createdMistake ? [...session.sessionMistakes, res.createdMistake] : session.sessionMistakes,
        wrongKanjiIds: isWrong ? [...session.wrongKanjiIds, currentKanji.id] : session.wrongKanjiIds,
        newlyLearnedIds:
          res.prevStatus === 'new' ? [...session.newlyLearnedIds, currentKanji.id] : session.newlyLearnedIds,
        masteredIds:
          res.prevStatus !== 'mastered' && res.nextStatus === 'mastered'
            ? [...session.masteredIds, currentKanji.id]
            : session.masteredIds,
      };
      advanceOrFinish(updated);
    };

    return (
      <div>
        {topBar}
        <div style={{ maxWidth: 760, margin: '0 auto' }} className="card">
          <div style={{ textAlign: 'center', marginBottom: 14 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-muted)' }}>
              VIẾT TỪNG NÉT CHUẨN THỨ TỰ (1 → {currentKanji.strokeCount} NÉT)
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--accent)', marginTop: 4 }}>
              {currentKanji.hanViet} — {currentKanji.meaning}
            </div>
            <div className="jp-sans" style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 4 }}>
              On: {currentKanji.onyomi.map((r) => r.kana).join(', ') || '—'} · Kun:{' '}
              {currentKanji.kunyomi.map((r) => r.kana).join(', ') || '—'} · Bộ thủ:{' '}
              {currentKanji.radicals.map((r) => r.name).join(' + ')}
            </div>
          </div>

          <StrokeOrderStudio
            kanjiId={currentKanji.id}
            initialMode="memory"
            compact
            onPracticeComplete={(r) => setWritingDone(r)}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setWritingDone({ passedAll: false, mistakes: 3, avgScore: 40 });
              }}
            >
              Chưa nhớ cách viết (ghi nhận lỗi để ôn lại)
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!writingDone}
              onClick={handleCompleteWritingCard}
            >
              {session.index + 1 < session.queue.length ? 'Chữ tiếp theo' : 'Hoàn thành bài viết'}
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ====== PHASE 4: MULTI-TYPE DIAGNOSTIC QUIZ ======
  const question = quizQuestions[session.index];
  if (!question) return null;

  return (
    <div>
      {topBar}
      <div style={{ maxWidth: 740, margin: '0 auto' }} className="card">
        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--indigo)', marginBottom: 8 }}>
          {question.promptTitle}
        </div>

        <div
          className={question.kind === 'meaning' ? 'jp-serif' : 'jp-sans'}
          style={{
            fontSize: question.kind === 'meaning' ? 76 : question.kind === 'context_grammar' ? 21 : 34,
            fontWeight: 800,
            textAlign: 'center',
            padding: '16px 12px',
            background: 'var(--bg-subtle)',
            borderRadius: 14,
            marginBottom: 10,
          }}
        >
          {question.promptMain}
        </div>

        {question.promptSub && (
          <div style={{ textAlign: 'center', fontSize: 14, color: 'var(--text-secondary)', marginBottom: 16 }}>
            {question.promptSub}
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: question.kind === 'visual_trap' ? '1fr 1fr' : '1fr',
            gap: 10,
          }}
        >
          {question.options.map((opt, idx) => {
            const isPicked = selectedOptionIdx === idx;
            const revealed = selectedOptionIdx !== null;
            let cls = 'quiz-option';
            if (revealed) {
              if (opt.isCorrect) cls += ' correct';
              else if (isPicked && !opt.isCorrect) cls += ' wrong';
            }
            return (
              <button
                key={idx}
                type="button"
                className={cls}
                disabled={revealed}
                onClick={() => submitQuizOption(idx)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <kbd className="kbd-key">{idx + 1}</kbd>
                  <span
                    className={question.kind === 'visual_trap' ? 'jp-serif' : 'jp-sans'}
                    style={{ fontSize: question.kind === 'visual_trap' ? 34 : 16 }}
                  >
                    {opt.label}
                  </span>
                  {opt.sub && (question.kind === 'visual_trap' || revealed) && (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>({opt.sub})</span>
                  )}
                </div>
                {revealed && opt.isCorrect && <CheckCircle2 size={18} color="var(--jade)" />}
                {revealed && isPicked && !opt.isCorrect && <XCircle size={18} color="var(--danger)" />}
              </button>
            );
          })}
        </div>

        {selectedOptionIdx !== null && (
          <div style={{ marginTop: 14 }}>
            <div className="card-subtle" style={{ marginBottom: 14, fontSize: 13.5 }}>
              {question.explanation}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => onOpenKanjiDetail(question.kanji)}
              >
                {t('strokeNumbersBtn')} 「{question.kanji.char}」
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => advanceOrFinish(session)}
              >
                {session.index + 1 < session.queue.length ? t('nextCharBtn') : t('viewSummaryBtn')}{' '}
                <kbd className="kbd-key kbd-on-dark">Enter</kbd>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
