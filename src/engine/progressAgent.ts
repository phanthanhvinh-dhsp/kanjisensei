import {
  AgentProgressNote,
  AppLanguage,
  LearnerStore,
  LocalizedText,
  StudyMode,
  StudySessionRecord,
} from '../types/tracking';
import { analyzeLearnerProfile, getMistakeLabel } from './analytics';

const MODE_NAMES: Record<StudyMode, LocalizedText> = {
  srs_due: { vi: 'Ôn SRS đến hạn', en: 'SRS Review', ja: 'SRS復習' },
  guided_new: { vi: 'Học bài mới', en: 'Guided Lesson', ja: '新出レッスン' },
  flashcard: { vi: 'Flashcard SRS', en: 'SRS Flashcards', ja: 'フラッシュカード' },
  typing_recall: { vi: 'Gõ đáp án (Kana)', en: 'Typing Recall', ja: '読み入力テスト' },
  context_quiz: { vi: 'Trắc nghiệm ngữ cảnh', en: 'Context Quiz', ja: '文脈クイズ' },
  writing_drill: { vi: 'Luyện viết nét', en: 'Writing Drill', ja: '書き取りドリル' },
  weakness_clinic: { vi: 'Chữa điểm yếu', en: 'Weakness Clinic', ja: '弱点クリニック' },
};

function fmtDurationShort(sec: number, lang: AppLanguage): string {
  if (sec < 60) {
    return lang === 'en' ? `${sec}s` : lang === 'ja' ? `${sec}秒` : `${sec} giây`;
  }
  const m = Math.max(1, Math.round(sec / 60));
  return lang === 'en' ? `${m}m` : lang === 'ja' ? `${m}分` : `${m} phút`;
}

/**
 * Dedicated Progress Note Agent
 * Runs instantaneously (<2ms) after every finished study session or on demand,
 * synthesizing a comprehensive trilingual (VI / EN / JA) progress briefing
 * persisted inside `store.agentNote` and `store.agentHistory`.
 */
export function runProgressNoteAgent(
  store: LearnerStore,
  options?: {
    trigger?: AgentProgressNote['trigger'];
    session?: StudySessionRecord;
    now?: number;
  }
): AgentProgressNote {
  const now = options?.now ?? Date.now();
  const trigger = options?.trigger ?? 'auto_sync';
  const session = options?.session ?? store.sessions[0];

  // Analyze in all 3 languages simultaneously so switching UI language is 100% seamless
  const anaVi = analyzeLearnerProfile(store, 'vi', now);
  const anaEn = analyzeLearnerProfile(store, 'en', now);
  const anaJa = analyzeLearnerProfile(store, 'ja', now);

  const prevSnapshot = store.agentNote?.metricsSnapshot;
  const masteredDelta = prevSnapshot
    ? Math.max(0, anaVi.masteredCount - prevSnapshot.masteredCount)
    : 0;

  const targetLevel = store.settings.targetJlpt;
  const targetSummary = anaVi.jlptSummaries.find((j) => j.level === targetLevel);
  const todayTotal = anaVi.todayStat.reviewsCount + anaVi.todayStat.newLearnedCount;
  const dailyGoal = store.settings.dailyReviewGoal;
  const goalPct = Math.min(100, Math.round((todayTotal / Math.max(1, dailyGoal)) * 100));

  const newlyLearnedChars = session?.newlyLearnedIds?.slice(0, 8) || [];
  const newlyMasteredChars = session?.masteredIds?.slice(0, 8) || [];
  const weakCharsToWatch = anaVi.weakKanjiList.slice(0, 5).map((w) => w.kanji.char);

  // Build Headline & Detailed Summary in VI / EN / JA
  let headline: LocalizedText;
  let summary: LocalizedText;

  if (session && (trigger === 'session_complete' || anaVi.learnedCount > 0)) {
    const sessAcc =
      session.totalItems > 0 ? Math.round((session.correctCount / session.totalItems) * 100) : 100;
    const mode = MODE_NAMES[session.mode] || MODE_NAMES.srs_due;
    const durVi = fmtDurationShort(session.durationSec, 'vi');
    const durEn = fmtDurationShort(session.durationSec, 'en');
    const durJa = fmtDurationShort(session.durationSec, 'ja');

    const gainedMastered = newlyMasteredChars.length || masteredDelta;
    const gainedNew = newlyLearnedChars.length;

    // Session mistakes breakdown if available
    const sessionMistakeSet = new Set(session.mistakeIds || []);
    const sessionMistakes = store.mistakes.filter((m) => sessionMistakeSet.has(m.id));
    const topSessCat = sessionMistakes[0]?.category;

    headline = {
      vi:
        trigger === 'session_complete'
          ? `Vừa xong ${mode.vi}: đúng ${sessAcc}% (${session.correctCount}/${session.totalItems}) · ${durVi}`
          : `Tổng hợp tiến độ ${targetLevel}: ${anaVi.masteredCount} thuộc · ${anaVi.overallAccuracy}% chính xác`,
      en:
        trigger === 'session_complete'
          ? `Completed ${mode.en}: ${sessAcc}% (${session.correctCount}/${session.totalItems}) · ${durEn}`
          : `${targetLevel} Progress Brief: ${anaEn.masteredCount} mastered · ${anaEn.overallAccuracy}% accuracy`,
      ja:
        trigger === 'session_complete'
          ? `${mode.ja} 完了：正答率 ${sessAcc}%（${session.correctCount}/${session.totalItems}）· ${durJa}`
          : `${targetLevel} 進捗レポート：習得済み ${anaJa.masteredCount}字 · 正答率 ${anaJa.overallAccuracy}%`,
    };

    const partsVi: string[] = [];
    const partsEn: string[] = [];
    const partsJa: string[] = [];

    if (trigger === 'session_complete') {
      if (gainedNew > 0) {
        partsVi.push(`mở khóa thêm ${gainedNew} chữ mới (${newlyLearnedChars.join(' ')})`);
        partsEn.push(`unlocked ${gainedNew} new Kanji (${newlyLearnedChars.join(' ')})`);
        partsJa.push(`新出漢字 ${gainedNew}字（${newlyLearnedChars.join(' ')}）を追加`);
      }
      if (gainedMastered > 0) {
        partsVi.push(
          `đạt Thuộc bền vững +${gainedMastered} chữ${newlyMasteredChars.length ? ` (${newlyMasteredChars.join(' ')})` : ''}`
        );
        partsEn.push(
          `mastered +${gainedMastered} more${newlyMasteredChars.length ? ` (${newlyMasteredChars.join(' ')})` : ''}`
        );
        partsJa.push(
          `習得済み +${gainedMastered}字${newlyMasteredChars.length ? `（${newlyMasteredChars.join(' ')}）` : ''}`
        );
      }
      if (session.wrongCount === 0 && session.totalItems > 0) {
        partsVi.push('không sai câu nào trong phiên vừa học');
        partsEn.push('zero mistakes in this session');
        partsJa.push('今回のセッションは全問正解でした');
      } else if (topSessCat) {
        partsVi.push(
          `phát hiện ${session.wrongCount} lỗi (chủ yếu: ${getMistakeLabel(topSessCat, 'vi').short})`
        );
        partsEn.push(
          `logged ${session.wrongCount} mistakes (mainly ${getMistakeLabel(topSessCat, 'en').short})`
        );
        partsJa.push(
          `ミス ${session.wrongCount}件を記録（主因：${getMistakeLabel(topSessCat, 'ja').short}）`
        );
      }
    } else {
      partsVi.push(
        `Phiên gần nhất (${mode.vi}) đạt ${sessAcc}% (${session.correctCount}/${session.totalItems})`
      );
      partsEn.push(
        `Latest session (${mode.en}) scored ${sessAcc}% (${session.correctCount}/${session.totalItems})`
      );
      partsJa.push(
        `直近の学習（${mode.ja}）は正答率 ${sessAcc}%（${session.correctCount}/${session.totalItems}）`
      );
    }

    // Today goal & Target JLPT completion note
    partsVi.push(
      `mục tiêu hôm nay đạt ${todayTotal}/${dailyGoal} lượt (${goalPct}%)${
        targetSummary ? `, khung ${targetLevel} đã học ${targetSummary.mastered + targetSummary.review + targetSummary.learning}/${targetSummary.total} chữ` : ''
      }`
    );
    partsEn.push(
      `today's goal is at ${todayTotal}/${dailyGoal} (${goalPct}%)${
        targetSummary ? `, ${targetLevel} coverage ${targetSummary.mastered + targetSummary.review + targetSummary.learning}/${targetSummary.total} Kanji` : ''
      }`
    );
    partsJa.push(
      `本日の目標達成度 ${todayTotal}/${dailyGoal}回（${goalPct}%）${
        targetSummary ? `・${targetLevel} 進捗 ${targetSummary.mastered + targetSummary.review + targetSummary.learning}/${targetSummary.total}字` : ''
      }`
    );

    const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
    summary = {
      vi: `${cap(partsVi.join('; '))}.`,
      en: `${cap(partsEn.join('; '))}.`,
      ja: `${partsJa.join('、')}。`,
    };
  } else {
    headline = {
      vi: `Sẵn sàng theo dõi lộ trình ${targetLevel}`,
      en: `Ready to track your ${targetLevel} journey`,
      ja: `${targetLevel} 学習の記録準備が完了しました`,
    };
    summary = {
      vi: `Agent Ghi chú tiến độ sẽ tự động phân tích điểm mạnh, lỗi sai và đề xuất bước học tiếp theo ngay sau khi bạn hoàn thành phiên học đầu tiên.`,
      en: `Your Progress Agent will automatically analyze strengths, mistake patterns, and next steps right after your first study session.`,
      ja: `進捗エージェントが初回の学習完了直後から、強み・ミス傾向・次の最適ステップを自動で記録・更新します。`,
    };
  }

  // Top Strength Point (trilingual)
  const sVi = anaVi.strengths[0];
  const sEn = anaEn.strengths[0];
  const sJa = anaJa.strengths[0];
  const strengthPoint: LocalizedText = {
    vi: sVi ? `${sVi.title} — ${sVi.detail}` : `Độ chính xác tổng thể đạt ${anaVi.overallAccuracy}% trên ${anaVi.totalReviews} lượt ôn.`,
    en: sEn ? `${sEn.title} — ${sEn.detail}` : `Overall accuracy is ${anaEn.overallAccuracy}% across ${anaEn.totalReviews} reviews.`,
    ja: sJa ? `${sJa.title} — ${sJa.detail}` : `累計 ${anaJa.totalReviews}回の復習で全体正答率 ${anaJa.overallAccuracy}% を維持しています。`,
  };

  // Top Weakness Point (trilingual)
  const wVi = anaVi.weaknesses[0];
  const wEn = anaEn.weaknesses[0];
  const wJa = anaJa.weaknesses[0];
  const weaknessPoint: LocalizedText = {
    vi: wVi
      ? `${wVi.title} — ${wVi.detail}`
      : 'Chưa ghi nhận điểm yếu nổi bật — duy trì nhịp ôn SRS hàng ngày để giữ độ chính xác cao.',
    en: wEn
      ? `${wEn.title} — ${wEn.detail}`
      : 'No major weaknesses detected right now — keep your daily SRS cadence steady.',
    ja: wJa
      ? `${wJa.title} — ${wJa.detail}`
      : '現在目立つ弱点はありません。毎日のSRS復習ペースを維持しましょう。',
  };

  // Recommended Next Action (trilingual)
  const pVi = anaVi.actionPlan[0];
  const pEn = anaEn.actionPlan[0];
  const pJa = anaJa.actionPlan[0];
  const nextMode: StudyMode =
    pVi?.actionType && pVi.actionType !== 'open_kanji'
      ? pVi.actionType
      : anaVi.dueNowCount > 0
      ? 'srs_due'
      : anaVi.weakKanjiList.length > 0
      ? 'weakness_clinic'
      : 'guided_new';

  const nextAction: AgentProgressNote['nextAction'] = {
    mode: nextMode,
    targetLevel: pVi?.targetLevel || targetLevel,
    targetKanjiIds: pVi?.targetKanjiIds,
    label: {
      vi: pVi?.actionLabel || (anaVi.dueNowCount > 0 ? `Ôn ngay ${anaVi.dueNowCount} chữ` : `Học 5 chữ mới ${targetLevel}`),
      en: pEn?.actionLabel || (anaEn.dueNowCount > 0 ? `Review ${anaEn.dueNowCount} due` : `Learn 5 new ${targetLevel}`),
      ja: pJa?.actionLabel || (anaJa.dueNowCount > 0 ? `${anaJa.dueNowCount}字を復習` : `${targetLevel} 新出5字を学ぶ`),
    },
    detail: {
      vi: pVi?.title || `Tiếp tục lộ trình ${targetLevel}`,
      en: pEn?.title || `Continue your ${targetLevel} roadmap`,
      ja: pJa?.title || `${targetLevel} ロードマップを進める`,
    },
  };

  return {
    id: `agent_${now}_${Math.random().toString(36).slice(2, 6)}`,
    generatedAt: now,
    trigger,
    sessionId: session?.id,
    sessionMode: session?.mode,
    sessionAccuracy:
      session && session.totalItems > 0
        ? Math.round((session.correctCount / session.totalItems) * 100)
        : undefined,
    sessionItems: session?.totalItems,
    newlyLearnedChars,
    newlyMasteredChars,
    weakCharsToWatch,
    headline,
    summary,
    strengthPoint,
    weaknessPoint,
    nextAction,
    metricsSnapshot: {
      masteredCount: anaVi.masteredCount,
      learnedCount: anaVi.learnedCount,
      dueNowCount: anaVi.dueNowCount,
      overallAccuracy: anaVi.overallAccuracy,
      streak: anaVi.currentStreak,
      totalReviews: anaVi.totalReviews,
    },
  };
}

/**
 * Checks whether the stored agent note is missing or behind the learner's latest reviews/sessions.
 */
export function isAgentNoteStale(store: LearnerStore): boolean {
  const note = store.agentNote;
  if (!note) return true;
  const latestSession = store.sessions[0];
  if (latestSession && note.sessionId !== latestSession.id && latestSession.finishedAt > note.generatedAt) {
    return true;
  }
  const currentTotalReviews = Object.values(store.progress).reduce(
    (sum, p) => sum + (p.totalReviews || 0),
    0
  );
  if (currentTotalReviews !== note.metricsSnapshot.totalReviews) {
    return true;
  }
  return false;
}

export function formatAgentRelativeTime(ts: number, lang: AppLanguage, now: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSec < 60) {
    return lang === 'en' ? 'Updated just now' : lang === 'ja' ? 'たった今更新' : 'Vừa cập nhật';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return lang === 'en'
      ? `Updated ${diffMin}m ago`
      : lang === 'ja'
      ? `${diffMin}分前に更新`
      : `Cập nhật ${diffMin} phút trước`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return lang === 'en'
      ? `Updated ${diffHr}h ago`
      : lang === 'ja'
      ? `${diffHr}時間前に更新`
      : `Cập nhật ${diffHr} giờ trước`;
  }
  const locale = lang === 'en' ? 'en-US' : lang === 'ja' ? 'ja-JP' : 'vi-VN';
  return new Date(ts).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' });
}
