import { JlptLevel } from './kanji';
import { LearnerStore } from './tracking';

export type UserRole = 'admin' | 'learner';
export type UserStatus = 'active' | 'locked';
export type AuthStorageMode = 'server' | 'local';

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: UserStatus;
  targetJlpt: JlptLevel;
  createdAt: number;
  lastLoginAt: number | null;
  loginCount: number;
}

export interface AuthSession {
  token: string;
  user: UserProfile;
  store: LearnerStore;
  storageMode: AuthStorageMode;
}

export interface AdminUserMetrics {
  studiedCount: number;
  masteredCount: number;
  reviewCount: number;
  learningCount: number;
  dueNowCount: number;
  totalReviews: number;
  accuracyPct: number;
  currentStreak: number;
  mistakesCount: number;
  sessionsCount: number;
  lastActivityAt: number | null;
  masteredByLevel: Record<JlptLevel, number>;
}

export interface AdminUserSummary extends UserProfile {
  metrics: AdminUserMetrics;
}

export interface AdminOverviewData {
  storageMode: AuthStorageMode;
  generatedAt: number;
  totalUsers: number;
  learnersCount: number;
  adminsCount: number;
  activeUsersCount: number;
  lockedUsersCount: number;
  activeTodayCount: number;
  newLast7DaysCount: number;
  totalMasteredAcrossSystem: number;
  totalReviewsAcrossSystem: number;
  targetJlptDistribution: Record<JlptLevel, number>;
  users: AdminUserSummary[];
}

export interface SystemAnnouncement {
  id: string;
  title: string;
  body: string;
  pinned?: boolean;
  authorName: string;
  createdAt: number;
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  fullName: string;
  avatarDataUrl?: string;
  role: UserRole;
  targetJlpt: JlptLevel;
  score: number;
  masteredCount: number;
  studiedCount: number;
  totalReviews: number;
  weeklyTurns: number;
  accuracyPct: number;
  currentStreak: number;
  lastActivityAt: number | null;
}

export interface LeaderboardResponse {
  storageMode: AuthStorageMode;
  generatedAt: number;
  entries: LeaderboardEntry[];
  announcements: SystemAnnouncement[];
}
