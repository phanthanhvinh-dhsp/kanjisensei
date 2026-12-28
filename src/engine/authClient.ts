import { KANJI_BY_ID } from '../data';
import {
  AdminOverviewData,
  AdminUserMetrics,
  AuthSession,
  AuthStorageMode,
  LeaderboardEntry,
  LeaderboardResponse,
  SystemAnnouncement,
  UserProfile,
  UserRole,
  UserStatus,
} from '../types/auth';
import { JlptLevel } from '../types/kanji';
import { LearnerStore } from '../types/tracking';
import { getDateKey } from './analytics';
import { createEmptyStore, DEFAULT_SETTINGS } from './storage';

const TOKEN_STORAGE_KEY = 'kanji_sensei_auth_token_v1';
const LOCAL_DB_KEY = 'kanji_sensei_local_auth_db_v1';
const OFFLINE_SNAPSHOT_KEY = 'kanji_sensei_offline_snapshot_v1';

export interface CachedOfflineSnapshot {
  token: string;
  user: UserProfile;
  store: LearnerStore;
  savedAt: number;
  pendingSync: boolean;
}

class ApiHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
  }
}

export function getCachedSessionSnapshot(): CachedOfflineSnapshot | null {
  try {
    const token = getStoredToken();
    if (!token) return null;
    const raw = localStorage.getItem(OFFLINE_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedOfflineSnapshot;
    if (!parsed || parsed.token !== token || !parsed.user || !parsed.store) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCachedSessionSnapshot(snap: CachedOfflineSnapshot | null): void {
  try {
    if (!snap) {
      localStorage.removeItem(OFFLINE_SNAPSHOT_KEY);
      return;
    }
    localStorage.setItem(OFFLINE_SNAPSHOT_KEY, JSON.stringify(snap));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function hasPendingOfflineSync(): boolean {
  const snap = getCachedSessionSnapshot();
  return Boolean(snap?.pendingSync);
}

interface LocalDbUser extends UserProfile {
  passwordHash: string;
}

interface LocalAuthDb {
  version: number;
  users: LocalDbUser[];
  stores: Record<string, LearnerStore>;
  sessions: Record<string, { userId: string; createdAt: number; expiresAt: number }>;
  announcements?: SystemAnnouncement[];
}

let cachedMode: AuthStorageMode | null = null;

// Deterministic salted hash for offline localStorage fallback (works even on file:// where crypto.subtle may be unavailable)
function fallbackSaltedHash(password: string, salt: string): string {
  const input = `${salt}::kanjisensei::${password}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex = (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0');
  return `fb:${salt}:${hex}`;
}

async function hashLocalPassword(password: string, existingSalt?: string): Promise<string> {
  const salt = existingSalt || Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const data = new TextEncoder().encode(`${salt}:${password}`);
      const digest = await crypto.subtle.digest('SHA-256', data);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return `sha256:${salt}:${hex}`;
    } catch {
      return fallbackSaltedHash(password, salt);
    }
  }
  return fallbackSaltedHash(password, salt);
}

async function verifyLocalPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [algo, salt] = parts;
  if (algo === 'sha256') {
    const candidate = await hashLocalPassword(password, salt);
    return candidate === storedHash;
  }
  if (algo === 'fb') {
    return fallbackSaltedHash(password, salt) === storedHash;
  }
  return false;
}

function makeFreshUserStore(fullName: string, targetJlpt: JlptLevel): LearnerStore {
  const base = createEmptyStore();
  base.settings = {
    ...DEFAULT_SETTINGS,
    learnerName: fullName,
    targetJlpt,
  };
  return base;
}

function sanitizeLocalUser(u: LocalDbUser): UserProfile {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    status: u.status,
    targetJlpt: u.targetJlpt,
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt,
    loginCount: u.loginCount,
  };
}

async function loadLocalDb(): Promise<LocalAuthDb> {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalAuthDb;
      if (parsed && Array.isArray(parsed.users) && parsed.stores && parsed.sessions) {
        return parsed;
      }
    }
  } catch {
    // recreate cleanly
  }
  const now = Date.now();
  const adminId = 'usr_admin_root';
  const db: LocalAuthDb = {
    version: 1,
    users: [
      {
        id: adminId,
        username: 'admin',
        email: 'admin@kanjisensei.vn',
        fullName: 'Quản trị viên hệ thống',
        passwordHash: await hashLocalPassword('Admin@2026', 'seed_admin_v1'),
        role: 'admin',
        status: 'active',
        targetJlpt: 'N1',
        createdAt: now,
        lastLoginAt: null,
        loginCount: 0,
      },
    ],
    stores: {
      [adminId]: makeFreshUserStore('Quản trị viên hệ thống', 'N1'),
    },
    sessions: {},
  };
  saveLocalDb(db);
  return db;
}

function saveLocalDb(db: LocalAuthDb): void {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
}

function computeStreakLocal(dailyStats: LearnerStore['dailyStats']): number {
  let streak = 0;
  const now = Date.now();
  const todayKey = getDateKey(now);
  const startOffset =
    dailyStats[todayKey] &&
    dailyStats[todayKey].reviewsCount + dailyStats[todayKey].newLearnedCount > 0
      ? 0
      : 1;
  for (let i = startOffset; i < 365; i++) {
    const k = getDateKey(now - i * 86400000);
    const st = dailyStats[k];
    if (st && st.reviewsCount + st.newLearnedCount > 0) streak++;
    else break;
  }
  return streak;
}

export function computeStoreMetrics(store: LearnerStore): AdminUserMetrics {
  const now = Date.now();
  const entries = Object.values(store.progress || {});
  let studiedCount = 0;
  let masteredCount = 0;
  let reviewCount = 0;
  let learningCount = 0;
  let dueNowCount = 0;
  let totalReviews = 0;
  let totalAttempts = 0;
  let totalCorrect = 0;
  let lastActivityAt: number | null = null;
  const masteredByLevel: Record<JlptLevel, number> = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0 };

  for (const p of entries) {
    if (!p || p.status === 'new') continue;
    studiedCount++;
    if (p.status === 'mastered') {
      masteredCount++;
      const k = KANJI_BY_ID[p.kanjiId];
      if (k) masteredByLevel[k.jlpt]++;
    } else if (p.status === 'review') {
      reviewCount++;
    } else {
      learningCount++;
    }
    if (p.dueAt && p.dueAt <= now) dueNowCount++;
    totalReviews += p.totalReviews || 0;
    if (p.lastReviewedAt && (!lastActivityAt || p.lastReviewedAt > lastActivityAt)) {
      lastActivityAt = p.lastReviewedAt;
    }
    for (const st of [
      p.meaningStats,
      p.onyomiStats,
      p.kunyomiStats,
      p.writingStats,
      p.vocabContextStats,
    ]) {
      totalAttempts += st.attempts || 0;
      totalCorrect += st.correct || 0;
    }
  }

  return {
    studiedCount,
    masteredCount,
    reviewCount,
    learningCount,
    dueNowCount,
    totalReviews,
    accuracyPct: totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0,
    currentStreak: computeStreakLocal(store.dailyStats || {}),
    mistakesCount: store.mistakes.length,
    sessionsCount: store.sessions.length,
    lastActivityAt,
    masteredByLevel,
  };
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function detectStorageMode(forceRefresh = false): Promise<AuthStorageMode> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    cachedMode = 'local';
    return 'local';
  }
  if (cachedMode && !forceRefresh) return cachedMode;
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    cachedMode = 'local';
    return 'local';
  }
  try {
    const controller = new AbortController();
    const isRemote =
      typeof window !== 'undefined' &&
      window.location.hostname !== '127.0.0.1' &&
      window.location.hostname !== 'localhost';
    const timer = setTimeout(() => controller.abort(), isRemote ? 10000 : 2500);
    const res = await fetch('/api/health', { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (data && data.ok) {
        cachedMode = 'server';
        return 'server';
      }
    }
  } catch {
    // fallback cleanly to local/offline mode
  }
  cachedMode = 'local';
  return 'local';
}

async function apiFetch<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((opts.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiHttpError(data.error || `Yêu cầu thất bại (${res.status})`, res.status);
  }
  return data as T;
}

function validateLocalFields(
  db: LocalAuthDb,
  params: { username: string; email: string; fullName: string; password: string }
): string | null {
  const cleanUser = params.username.trim().toLowerCase();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.fullName.trim();
  if (cleanName.length < 2 || cleanName.length > 60) return 'Họ và tên phải có từ 2 đến 60 ký tự.';
  if (!/^[a-z0-9_.-]{3,24}$/.test(cleanUser)) {
    return 'Tên đăng nhập gồm 3–24 ký tự không dấu (chữ, số, ., _, -).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return 'Địa chỉ email không hợp lệ.';
  if (params.password.length < 6) return 'Mật khẩu phải có ít nhất 6 ký tự.';
  if (db.users.some((u) => u.username.toLowerCase() === cleanUser)) {
    return `Tên đăng nhập "${cleanUser}" đã có người sử dụng.`;
  }
  if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return `Email "${cleanEmail}" đã được đăng ký trước đó.`;
  }
  return null;
}

// ========================================================
// PUBLIC AUTH & PROGRESS API
// ========================================================

export type BackgroundSyncResult =
  | { status: 'offline' }
  | { status: 'unauthorized' }
  | { status: 'local_only' }
  | { status: 'synced_pushed'; user: UserProfile; store: LearnerStore }
  | { status: 'synced_pulled'; user: UserProfile; store: LearnerStore };

export async function syncSessionWithServer(): Promise<BackgroundSyncResult> {
  const token = getStoredToken();
  if (!token) return { status: 'unauthorized' };
  if (token.startsWith('loc_')) return { status: 'local_only' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline' };
  }

  const mode = await detectStorageMode(true);
  if (mode !== 'server') return { status: 'offline' };

  const cached = getCachedSessionSnapshot();
  if (cached && cached.pendingSync) {
    try {
      const pushed = await apiFetch<{ ok: boolean; user: UserProfile }>('/api/progress', {
        method: 'PUT',
        body: JSON.stringify({ store: cached.store }),
      });
      const updatedUser = pushed.user || cached.user;
      writeCachedSessionSnapshot({
        token,
        user: updatedUser,
        store: cached.store,
        savedAt: Date.now(),
        pendingSync: false,
      });
      return { status: 'synced_pushed', user: updatedUser, store: cached.store };
    } catch (err) {
      if (err instanceof ApiHttpError && (err.status === 401 || err.status === 403)) {
        setStoredToken(null);
        writeCachedSessionSnapshot(null);
        return { status: 'unauthorized' };
      }
      return { status: 'offline' };
    }
  }

  try {
    const data = await apiFetch<{ user: UserProfile; store: LearnerStore }>('/api/auth/me');
    writeCachedSessionSnapshot({
      token,
      user: data.user,
      store: data.store,
      savedAt: Date.now(),
      pendingSync: false,
    });
    return { status: 'synced_pulled', user: data.user, store: data.store };
  } catch (err) {
    if (err instanceof ApiHttpError && (err.status === 401 || err.status === 403)) {
      setStoredToken(null);
      writeCachedSessionSnapshot(null);
      return { status: 'unauthorized' };
    }
    return { status: 'offline' };
  }
}

export async function restoreSession(): Promise<AuthSession | null> {
  const token = getStoredToken();
  if (!token) return null;

  // Instant offline restore if network is unavailable
  const cached = getCachedSessionSnapshot();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (cached) {
      return { token, user: cached.user, store: cached.store, storageMode: 'local' };
    }
  }

  const mode = await detectStorageMode();
  if (mode === 'server') {
    if (cached && cached.pendingSync) {
      const synced = await syncSessionWithServer();
      if (synced.status === 'synced_pushed') {
        return { token, user: synced.user, store: synced.store, storageMode: 'server' };
      }
      if (synced.status === 'unauthorized') return null;
      return { token, user: cached.user, store: cached.store, storageMode: 'local' };
    }
    try {
      const data = await apiFetch<{ user: UserProfile; store: LearnerStore }>('/api/auth/me');
      writeCachedSessionSnapshot({
        token,
        user: data.user,
        store: data.store,
        savedAt: Date.now(),
        pendingSync: false,
      });
      return { token, user: data.user, store: data.store, storageMode: 'server' };
    } catch (err) {
      if (err instanceof ApiHttpError && (err.status === 401 || err.status === 403)) {
        setStoredToken(null);
        writeCachedSessionSnapshot(null);
        return null;
      }
      if (cached) {
        return { token, user: cached.user, store: cached.store, storageMode: 'local' };
      }
      return null;
    }
  }

  // Offline / unreachable server: preserve server-authenticated user seamlessly via cached snapshot!
  if (cached) {
    return { token, user: cached.user, store: cached.store, storageMode: 'local' };
  }

  const db = await loadLocalDb();
  const sess = db.sessions[token];
  if (!sess || sess.expiresAt < Date.now()) {
    setStoredToken(null);
    return null;
  }
  const user = db.users.find((u) => u.id === sess.userId && u.status === 'active');
  if (!user) {
    setStoredToken(null);
    return null;
  }
  const store = db.stores[user.id] || makeFreshUserStore(user.fullName, user.targetJlpt);
  return { token, user: sanitizeLocalUser(user), store, storageMode: 'local' };
}

export async function registerAccount(params: {
  username: string;
  email: string;
  fullName: string;
  password: string;
  targetJlpt: JlptLevel;
}): Promise<AuthSession> {
  const mode = await detectStorageMode();
  if (mode === 'server') {
    const data = await apiFetch<AuthSession>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    setStoredToken(data.token);
    writeCachedSessionSnapshot({
      token: data.token,
      user: data.user,
      store: data.store,
      savedAt: Date.now(),
      pendingSync: false,
    });
    return { ...data, storageMode: 'server' };
  }

  const db = await loadLocalDb();
  const err = validateLocalFields(db, params);
  if (err) throw new Error(err);

  const now = Date.now();
  const userId = `usr_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const newUser: LocalDbUser = {
    id: userId,
    username: params.username.trim().toLowerCase(),
    email: params.email.trim().toLowerCase(),
    fullName: params.fullName.trim(),
    passwordHash: await hashLocalPassword(params.password),
    role: 'learner',
    status: 'active',
    targetJlpt: params.targetJlpt,
    createdAt: now,
    lastLoginAt: now,
    loginCount: 1,
  };
  const initStore = makeFreshUserStore(newUser.fullName, newUser.targetJlpt);
  const token = `loc_${now}_${Math.random().toString(36).slice(2, 14)}`;
  db.users.push(newUser);
  db.stores[userId] = initStore;
  db.sessions[token] = { userId, createdAt: now, expiresAt: now + 30 * 86400000 };
  saveLocalDb(db);
  setStoredToken(token);
  const safeUser = sanitizeLocalUser(newUser);
  writeCachedSessionSnapshot({
    token,
    user: safeUser,
    store: initStore,
    savedAt: Date.now(),
    pendingSync: false,
  });
  return { token, user: safeUser, store: initStore, storageMode: 'local' };
}

export async function loginAccount(identifier: string, password: string): Promise<AuthSession> {
  const mode = await detectStorageMode();
  if (mode === 'server') {
    const data = await apiFetch<AuthSession>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(data.token);
    writeCachedSessionSnapshot({
      token: data.token,
      user: data.user,
      store: data.store,
      savedAt: Date.now(),
      pendingSync: false,
    });
    return { ...data, storageMode: 'server' };
  }

  const db = await loadLocalDb();
  const key = identifier.trim().toLowerCase();
  const user = db.users.find(
    (u) => u.username.toLowerCase() === key || u.email.toLowerCase() === key
  );
  if (!user || !(await verifyLocalPassword(password, user.passwordHash))) {
    throw new Error('Tên đăng nhập hoặc mật khẩu không chính xác.');
  }
  if (user.status === 'locked') {
    throw new Error('Tài khoản này đang bị tạm khóa bởi quản trị viên hệ thống.');
  }
  const now = Date.now();
  user.lastLoginAt = now;
  user.loginCount = (user.loginCount || 0) + 1;
  if (!db.stores[user.id]) {
    db.stores[user.id] = makeFreshUserStore(user.fullName, user.targetJlpt);
  }
  const token = `loc_${now}_${Math.random().toString(36).slice(2, 14)}`;
  db.sessions[token] = { userId: user.id, createdAt: now, expiresAt: now + 30 * 86400000 };
  saveLocalDb(db);
  setStoredToken(token);
  const safeUser = sanitizeLocalUser(user);
  writeCachedSessionSnapshot({
    token,
    user: safeUser,
    store: db.stores[user.id],
    savedAt: Date.now(),
    pendingSync: false,
  });
  return {
    token,
    user: safeUser,
    store: db.stores[user.id],
    storageMode: 'local',
  };
}

export async function logoutAccount(): Promise<void> {
  const token = getStoredToken();
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    const mode = await detectStorageMode();
    if (mode === 'server') {
      try {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      } catch {
        // ignore offline logout errors
      }
    } else if (token) {
      const db = await loadLocalDb();
      delete db.sessions[token];
      saveLocalDb(db);
    }
  }
  setStoredToken(null);
  writeCachedSessionSnapshot(null);
}

export async function saveUserProgress(store: LearnerStore): Promise<UserProfile | null> {
  const token = getStoredToken();
  if (!token) return null;

  // 1. Always persist immediately into local offline snapshot so zero progress is ever lost
  const existingSnap = getCachedSessionSnapshot();
  let updatedLocalUser: UserProfile | null = existingSnap ? { ...existingSnap.user } : null;
  if (updatedLocalUser) {
    if (store.settings?.targetJlpt) updatedLocalUser.targetJlpt = store.settings.targetJlpt;
    if (store.settings?.learnerName && store.settings.learnerName.trim().length >= 2) {
      updatedLocalUser.fullName = store.settings.learnerName.trim().slice(0, 60);
    }
    writeCachedSessionSnapshot({
      token,
      user: updatedLocalUser,
      store,
      savedAt: Date.now(),
      pendingSync: !token.startsWith('loc_'),
    });
  }

  // 2. If local-only account, also write to local multi-user DB
  if (token.startsWith('loc_')) {
    const db = await loadLocalDb();
    const sess = db.sessions[token];
    if (!sess) return updatedLocalUser;
    const user = db.users.find((u) => u.id === sess.userId);
    if (!user) return updatedLocalUser;
    db.stores[user.id] = store;
    if (store.settings?.targetJlpt) user.targetJlpt = store.settings.targetJlpt;
    if (store.settings?.learnerName && store.settings.learnerName.trim().length >= 2) {
      user.fullName = store.settings.learnerName.trim().slice(0, 60);
    }
    saveLocalDb(db);
    return sanitizeLocalUser(user);
  }

  // 3. If offline right now, keep pendingSync=true safely until Wi-Fi returns
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return updatedLocalUser;
  }

  const mode = await detectStorageMode(cachedMode === 'local');
  if (mode === 'server') {
    try {
      const res = await apiFetch<{ ok: boolean; user: UserProfile }>('/api/progress', {
        method: 'PUT',
        body: JSON.stringify({ store }),
      });
      writeCachedSessionSnapshot({
        token,
        user: res.user,
        store,
        savedAt: Date.now(),
        pendingSync: false,
      });
      return res.user;
    } catch {
      // Keep pendingSync: true in offline snapshot so it auto-syncs once connection stabilizes
      return updatedLocalUser;
    }
  }

  return updatedLocalUser;
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const mode = await detectStorageMode();
  if (mode === 'server') {
    await apiFetch('/api/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    return;
  }
  const token = getStoredToken();
  const db = await loadLocalDb();
  const sess = token ? db.sessions[token] : null;
  const user = sess ? db.users.find((u) => u.id === sess.userId) : null;
  if (!user) throw new Error('Chưa đăng nhập.');
  if (!(await verifyLocalPassword(currentPassword, user.passwordHash))) {
    throw new Error('Mật khẩu hiện tại không đúng.');
  }
  if (newPassword.length < 6) throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự.');
  user.passwordHash = await hashLocalPassword(newPassword);
  saveLocalDb(db);
}

// ========================================================
// ADMIN API
// ========================================================

async function requireLocalAdmin(): Promise<{ db: LocalAuthDb; admin: LocalDbUser }> {
  const token = getStoredToken();
  const db = await loadLocalDb();
  const sess = token ? db.sessions[token] : null;
  const admin = sess ? db.users.find((u) => u.id === sess.userId && u.status === 'active') : null;
  if (!admin) throw new Error('Chưa đăng nhập.');
  if (admin.role !== 'admin') throw new Error('Bạn không có quyền quản trị hệ thống.');
  return { db, admin };
}

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  const mode = await detectStorageMode();
  if (mode === 'server') {
    return apiFetch<AdminOverviewData>('/api/admin/overview');
  }

  const { db } = await requireLocalAdmin();
  const todayKey = getDateKey();
  const sevenDaysAgo = Date.now() - 7 * 86400000;
  const targetDist: Record<JlptLevel, number> = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0 };
  let activeTodayCount = 0;
  let newLast7DaysCount = 0;
  let totalMasteredAcrossSystem = 0;
  let totalReviewsAcrossSystem = 0;

  const users = db.users
    .map((u) => {
      const st = db.stores[u.id] || makeFreshUserStore(u.fullName, u.targetJlpt);
      const metrics = computeStoreMetrics(st);
      const todayStat = st.dailyStats?.[todayKey];
      const loggedToday = Boolean(u.lastLoginAt && getDateKey(u.lastLoginAt) === todayKey);
      const studiedToday = Boolean(
        todayStat && todayStat.reviewsCount + todayStat.newLearnedCount > 0
      );
      if (loggedToday || studiedToday) activeTodayCount++;
      if (u.createdAt >= sevenDaysAgo) newLast7DaysCount++;
      targetDist[u.targetJlpt]++;
      totalMasteredAcrossSystem += metrics.masteredCount;
      totalReviewsAcrossSystem += metrics.totalReviews;
      return {
        ...sanitizeLocalUser(u),
        metrics,
      };
    })
    .sort((a, b) => b.createdAt - a.createdAt);

  return {
    storageMode: 'local',
    generatedAt: Date.now(),
    totalUsers: db.users.length,
    learnersCount: db.users.filter((u) => u.role === 'learner').length,
    adminsCount: db.users.filter((u) => u.role === 'admin').length,
    activeUsersCount: db.users.filter((u) => u.status === 'active').length,
    lockedUsersCount: db.users.filter((u) => u.status === 'locked').length,
    activeTodayCount,
    newLast7DaysCount,
    totalMasteredAcrossSystem,
    totalReviewsAcrossSystem,
    targetJlptDistribution: targetDist,
    users,
  };
}

export async function adminInspectUserStore(
  userId: string
): Promise<{ user: UserProfile; store: LearnerStore }> {
  const mode = await detectStorageMode();
  if (mode === 'server') {
    return apiFetch<{ user: UserProfile; store: LearnerStore }>(
      `/api/admin/users/${encodeURIComponent(userId)}/store`
    );
  }
  const { db } = await requireLocalAdmin();
  const target = db.users.find((u) => u.id === userId);
  if (!target) throw new Error('Không tìm thấy tài khoản.');
  return {
    user: sanitizeLocalUser(target),
    store: db.stores[target.id] || makeFreshUserStore(target.fullName, target.targetJlpt),
  };
}

export async function adminCreateUser(params: {
  username: string;
  email: string;
  fullName: string;
  password: string;
  targetJlpt: JlptLevel;
  role: UserRole;
}): Promise<UserProfile> {
  const mode = await detectStorageMode();
  if (mode === 'server') {
    const res = await apiFetch<{ user: UserProfile }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    return res.user;
  }
  const { db } = await requireLocalAdmin();
  const err = validateLocalFields(db, params);
  if (err) throw new Error(err);
  const now = Date.now();
  const userId = `usr_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const newUser: LocalDbUser = {
    id: userId,
    username: params.username.trim().toLowerCase(),
    email: params.email.trim().toLowerCase(),
    fullName: params.fullName.trim(),
    passwordHash: await hashLocalPassword(params.password),
    role: params.role === 'admin' ? 'admin' : 'learner',
    status: 'active',
    targetJlpt: params.targetJlpt,
    createdAt: now,
    lastLoginAt: null,
    loginCount: 0,
  };
  db.users.push(newUser);
  db.stores[userId] = makeFreshUserStore(newUser.fullName, newUser.targetJlpt);
  saveLocalDb(db);
  return sanitizeLocalUser(newUser);
}

export async function adminUpdateUser(
  userId: string,
  updates: {
    status?: UserStatus;
    role?: UserRole;
    newPassword?: string;
    targetJlpt?: JlptLevel;
  }
): Promise<UserProfile> {
  const mode = await detectStorageMode();
  if (mode === 'server') {
    const res = await apiFetch<{ user: UserProfile }>(
      `/api/admin/users/${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }
    );
    return res.user;
  }
  const { db, admin } = await requireLocalAdmin();
  const target = db.users.find((u) => u.id === userId);
  if (!target) throw new Error('Không tìm thấy tài khoản.');
  const activeAdmins = db.users.filter((u) => u.role === 'admin' && u.status === 'active');

  if (updates.status === 'locked') {
    if (target.id === admin.id) throw new Error('Không thể tự khóa tài khoản đang đăng nhập.');
    if (target.role === 'admin' && activeAdmins.length <= 1) {
      throw new Error('Phải giữ ít nhất 1 tài khoản quản trị hoạt động.');
    }
    target.status = 'locked';
    for (const [tok, sess] of Object.entries(db.sessions)) {
      if (sess.userId === target.id) delete db.sessions[tok];
    }
  } else if (updates.status === 'active') {
    target.status = 'active';
  }

  if (updates.role === 'admin' || updates.role === 'learner') {
    if (target.id === admin.id && updates.role !== 'admin') {
      throw new Error('Không thể tự hạ quyền quản trị của chính mình.');
    }
    if (target.role === 'admin' && updates.role === 'learner' && activeAdmins.length <= 1) {
      throw new Error('Phải giữ ít nhất 1 quản trị viên trong hệ thống.');
    }
    target.role = updates.role;
  }

  if (updates.newPassword) {
    if (updates.newPassword.length < 6) throw new Error('Mật khẩu đặt lại phải có ít nhất 6 ký tự.');
    target.passwordHash = await hashLocalPassword(updates.newPassword);
  }
  if (updates.targetJlpt) {
    target.targetJlpt = updates.targetJlpt;
    if (db.stores[target.id]?.settings) db.stores[target.id].settings.targetJlpt = updates.targetJlpt;
  }
  saveLocalDb(db);
  return sanitizeLocalUser(target);
}

export async function adminDeleteUser(userId: string): Promise<void> {
  const mode = await detectStorageMode();
  if (mode === 'server') {
    await apiFetch(`/api/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
    return;
  }
  const { db, admin } = await requireLocalAdmin();
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx < 0) throw new Error('Không tìm thấy tài khoản.');
  const target = db.users[idx];
  if (target.id === admin.id) throw new Error('Không thể xóa tài khoản đang đăng nhập.');
  if (
    target.role === 'admin' &&
    db.users.filter((u) => u.id !== target.id && u.role === 'admin').length === 0
  ) {
    throw new Error('Không thể xóa quản trị viên duy nhất của hệ thống.');
  }
  db.users.splice(idx, 1);
  delete db.stores[target.id];
  for (const [tok, sess] of Object.entries(db.sessions)) {
    if (sess.userId === target.id) delete db.sessions[tok];
  }
  saveLocalDb(db);
}


// ========================================================
// COMMUNITY LEADERBOARD & SHARED ANNOUNCEMENTS
// ========================================================

function computeWeeklyTurnsLocal(dailyStats: LearnerStore['dailyStats']): number {
  let sum = 0;
  const now = Date.now();
  for (let i = 0; i < 7; i++) {
    const k = getDateKey(now - i * 86400000);
    const st = dailyStats?.[k];
    if (st) sum += (st.reviewsCount || 0) + (st.newLearnedCount || 0);
  }
  return sum;
}

export async function fetchCommunityLeaderboard(): Promise<LeaderboardResponse> {
  const mode = await detectStorageMode();
  if (mode === 'server') {
    return apiFetch<LeaderboardResponse>('/api/community/leaderboard');
  }

  const db = await loadLocalDb();
  const entries: LeaderboardEntry[] = db.users
    .filter((u) => u.status === 'active' && u.role !== 'admin')
    .map((u) => {
      const st = db.stores[u.id] || makeFreshUserStore(u.fullName, u.targetJlpt);
      const m = computeStoreMetrics(st);
      const weeklyTurns = computeWeeklyTurnsLocal(st.dailyStats || {});
      const score = m.masteredCount * 25 + m.studiedCount * 6 + m.totalReviews * 2 + m.currentStreak * 15;
      return {
        id: u.id,
        username: u.username,
        fullName: st.settings?.learnerName || u.fullName,
        avatarDataUrl: st.settings?.avatarDataUrl,
        role: u.role,
        targetJlpt: u.targetJlpt,
        score,
        masteredCount: m.masteredCount,
        studiedCount: m.studiedCount,
        totalReviews: m.totalReviews,
        weeklyTurns,
        accuracyPct: m.accuracyPct,
        currentStreak: m.currentStreak,
        lastActivityAt: m.lastActivityAt,
      };
    })
    .sort((a, b) => b.score - a.score || b.masteredCount - a.masteredCount);

  const defaultAnnouncements: SystemAnnouncement[] =
    db.announcements && db.announcements.length > 0
      ? db.announcements
      : [
          {
            id: 'ann_local_welcome',
            title: 'Chào mừng đến với Bảng xếp hạng KanjiSensei!',
            body: 'Học đều mỗi ngày để tích điểm XP. Khi chạy cùng Server chung, mọi tài khoản sẽ thấy chung bảng xếp hạng và thông báo cập nhật.',
            pinned: true,
            authorName: 'Quản trị viên hệ thống',
            createdAt: Date.now(),
          },
        ];

  return {
    storageMode: 'local',
    generatedAt: Date.now(),
    entries,
    announcements: [...defaultAnnouncements].sort(
      (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt - a.createdAt
    ),
  };
}

export async function adminPublishAnnouncement(params: {
  title: string;
  body: string;
  pinned?: boolean;
}): Promise<SystemAnnouncement> {
  const mode = await detectStorageMode();
  if (mode === 'server') {
    const res = await apiFetch<{ announcement: SystemAnnouncement }>('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    return res.announcement;
  }
  const { db, admin } = await requireLocalAdmin();
  const item: SystemAnnouncement = {
    id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: params.title.trim().slice(0, 120),
    body: params.body.trim().slice(0, 600),
    pinned: Boolean(params.pinned),
    authorName: admin.fullName,
    createdAt: Date.now(),
  };
  db.announcements = [item, ...(db.announcements || [])].slice(0, 30);
  saveLocalDb(db);
  return item;
}

export async function adminDeleteAnnouncement(id: string): Promise<void> {
  const mode = await detectStorageMode();
  if (mode === 'server') {
    await apiFetch(`/api/admin/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return;
  }
  const { db } = await requireLocalAdmin();
  db.announcements = (db.announcements || []).filter((a) => a.id !== id);
  saveLocalDb(db);
}
