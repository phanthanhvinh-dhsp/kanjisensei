import { AppLanguage, LearnerStore } from '../types/tracking';

export interface RankTier {
  tier: number;
  kanji: string;
  minXp: number;
  color: string;
  bg: string;
  border: string;
  name: Record<AppLanguage, string>;
}

export const RANK_TIERS: RankTier[] = [
  {
    tier: 1,
    kanji: '初',
    minXp: 0,
    color: '#475569',
    bg: 'rgba(71, 85, 105, 0.10)',
    border: 'rgba(71, 85, 105, 0.24)',
    name: { vi: 'Nhập môn', en: 'Novice', ja: '入門' },
  },
  {
    tier: 2,
    kanji: '歩',
    minXp: 100,
    color: '#b45309',
    bg: 'rgba(180, 83, 9, 0.10)',
    border: 'rgba(180, 83, 9, 0.26)',
    name: { vi: 'Tập sự', en: 'Apprentice', ja: '見習い' },
  },
  {
    tier: 3,
    kanji: '学',
    minXp: 300,
    color: '#0f766e',
    bg: 'rgba(15, 118, 110, 0.10)',
    border: 'rgba(15, 118, 110, 0.26)',
    name: { vi: 'Học giả', en: 'Scholar', ja: '学徒' },
  },
  {
    tier: 4,
    kanji: '達',
    minXp: 700,
    color: '#0369a1',
    bg: 'rgba(3, 105, 161, 0.10)',
    border: 'rgba(3, 105, 161, 0.26)',
    name: { vi: 'Tinh thông', en: 'Adept', ja: '熟達' },
  },
  {
    tier: 5,
    kanji: '匠',
    minXp: 1500,
    color: '#1d4ed8',
    bg: 'rgba(29, 78, 216, 0.10)',
    border: 'rgba(29, 78, 216, 0.26)',
    name: { vi: 'Học sĩ', en: 'Expert', ja: '達人' },
  },
  {
    tier: 6,
    kanji: '師',
    minXp: 3000,
    color: '#6d28d9',
    bg: 'rgba(109, 40, 217, 0.10)',
    border: 'rgba(109, 40, 217, 0.26)',
    name: { vi: 'Sư phạm', en: 'Master', ja: '師範' },
  },
  {
    tier: 7,
    kanji: '賢',
    minXp: 6000,
    color: '#ca8a04',
    bg: 'rgba(202, 138, 4, 0.12)',
    border: 'rgba(202, 138, 4, 0.30)',
    name: { vi: 'Hiền giả', en: 'Sage', ja: '賢者' },
  },
  {
    tier: 8,
    kanji: '極',
    minXp: 12000,
    color: '#be123c',
    bg: 'rgba(190, 18, 60, 0.10)',
    border: 'rgba(190, 18, 60, 0.28)',
    name: { vi: 'Đại tông sư', en: 'Grandmaster', ja: '宗師' },
  },
];

export interface RankProgress {
  totalXp: number;
  current: RankTier;
  next: RankTier | null;
  xpIntoTier: number;
  tierSpan: number;
  xpToNext: number;
  tierProgressPct: number;
  isMaxRank: boolean;
}

/**
 * Canonical XP formula matching both server/index.mjs and authClient.ts Leaderboard scores:
 * XP = Mastered * 25 + Studied * 6 + TotalReviews * 2 + CurrentStreak * 15
 */
export function computeTotalXp(store: LearnerStore, currentStreak: number): number {
  let studiedCount = 0;
  let masteredCount = 0;
  let totalReviews = 0;
  for (const p of Object.values(store.progress)) {
    if (!p || p.status === 'new') continue;
    studiedCount++;
    if (p.status === 'mastered') masteredCount++;
    totalReviews += p.totalReviews || 0;
  }
  return masteredCount * 25 + studiedCount * 6 + totalReviews * 2 + Math.max(0, currentStreak) * 15;
}

export function getRankProgress(totalXp: number): RankProgress {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let idx = 0;
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (safeXp >= RANK_TIERS[i].minXp) {
      idx = i;
      break;
    }
  }
  const current = RANK_TIERS[idx];
  const next = idx < RANK_TIERS.length - 1 ? RANK_TIERS[idx + 1] : null;
  if (!next) {
    return {
      totalXp: safeXp,
      current,
      next: null,
      xpIntoTier: safeXp - current.minXp,
      tierSpan: 1,
      xpToNext: 0,
      tierProgressPct: 100,
      isMaxRank: true,
    };
  }
  const tierSpan = Math.max(1, next.minXp - current.minXp);
  const xpIntoTier = Math.max(0, safeXp - current.minXp);
  const xpToNext = Math.max(0, next.minXp - safeXp);
  const tierProgressPct = Math.min(100, Math.round((xpIntoTier / tierSpan) * 100));
  return {
    totalXp: safeXp,
    current,
    next,
    xpIntoTier,
    tierSpan,
    xpToNext,
    tierProgressPct,
    isMaxRank: false,
  };
}

export function formatDurationExact(totalSec: number, lang: AppLanguage): string {
  const s = Math.max(1, Math.round(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;

  if (hrs > 0) {
    if (lang === 'en') return `${hrs}h ${mins}m`;
    if (lang === 'ja') return `${hrs}時間${mins}分`;
    return `${hrs}g ${mins}p`;
  }
  if (mins > 0) {
    if (lang === 'en') return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
    if (lang === 'ja') return secs > 0 ? `${mins}分${secs}秒` : `${mins}分`;
    return secs > 0 ? `${mins}p ${secs}s` : `${mins} phút`;
  }
  if (lang === 'en') return `${secs}s`;
  if (lang === 'ja') return `${secs}秒`;
  return `${secs} giây`;
}
