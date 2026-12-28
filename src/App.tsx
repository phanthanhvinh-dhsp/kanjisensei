import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  Layers,
  LogOut,
  LucideIcon,
  Moon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  Trophy,
  User,
  WifiOff,
} from 'lucide-react';
import { AdminPanelView } from './components/AdminPanelView';
import { AnalyticsView } from './components/AnalyticsView';
import { AttendanceView } from './components/AttendanceView';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { HandwritingPadModal } from './components/HandwritingPadModal';
import { KanjiDetailModal } from './components/KanjiDetailModal';
import { KanjiExplorerView } from './components/KanjiExplorerView';
import { LeaderboardView } from './components/LeaderboardView';
import { MethodsSettingsView } from './components/MethodsSettingsView';
import { RadicalsAndFamiliesView } from './components/RadicalsAndFamiliesView';
import { LaunchStudyRequest, StudyArenaView } from './components/StudyArenaView';
import { ALL_KANJI, KANJI_BY_ID } from './data';
import { analyzeLearnerProfile } from './engine/analytics';
import {
  detectStorageMode,
  fetchAdminOverview,
  getCachedSessionSnapshot,
  hasPendingOfflineSync,
  logoutAccount,
  restoreSession,
  saveUserProgress,
  syncSessionWithServer,
} from './engine/authClient';
import { isAgentNoteStale, runProgressNoteAgent } from './engine/progressAgent';
import { createInitialProgress, SkillKind } from './engine/srs';
import {
  appendSessionRecord,
  buildDemoLearnerStore,
  createEmptyStore,
  recordReviewAction,
} from './engine/storage';
import { LanguageSwitcher, useI18n } from './i18n';
import { AuthSession, AuthStorageMode, UserProfile } from './types/auth';
import { JlptLevel, KanjiItem } from './types/kanji';
import {
  LearnerStore,
  MistakeCategory,
  MistakeEvent,
  ReviewRating,
  StudyMode,
  StudySessionRecord,
  UserSettings,
} from './types/tracking';

type NavTab =
  | 'dashboard'
  | 'explorer'
  | 'families'
  | 'study'
  | 'attendance'
  | 'leaderboard'
  | 'analytics'
  | 'methods'
  | 'admin';

const HASH_TO_TAB: Record<string, NavTab> = {
  '': 'dashboard',
  '/': 'dashboard',
  '/dashboard': 'dashboard',
  '/explorer': 'explorer',
  '/radicals': 'families',
  '/families': 'families',
  '/study': 'study',
  '/attendance': 'attendance',
  '/leaderboard': 'leaderboard',
  '/analytics': 'analytics',
  '/settings': 'methods',
  '/methods': 'methods',
  '/admin': 'admin',
};

const TAB_TO_HASH: Record<NavTab, string> = {
  dashboard: '#/',
  explorer: '#/explorer',
  families: '#/radicals',
  study: '#/study',
  attendance: '#/attendance',
  leaderboard: '#/leaderboard',
  analytics: '#/analytics',
  methods: '#/settings',
  admin: '#/admin',
};

interface AppHistoryState {
  ksApp: true;
  tab: NavTab;
  kanjiId: string | null;
  explorerLevel?: JlptLevel | 'ALL';
  explorerRadical?: string;
  explorerQuery?: string;
}

function parseRouteFromHash(rawHash: string): { tab: NavTab; kanjiId: string | null } {
  const cleaned = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  const [pathPart, queryPart] = cleaned.split('?');
  const normalizedPath = (pathPart || '/').replace(/\/+$/, '') || '/';
  const tab = HASH_TO_TAB[normalizedPath] || 'dashboard';
  let kanjiId: string | null = null;
  if (queryPart) {
    const params = new URLSearchParams(queryPart);
    kanjiId = params.get('k');
  }
  return { tab, kanjiId };
}

function buildRouteHash(tab: NavTab, kanjiId: string | null): string {
  const base = TAB_TO_HASH[tab] || '#/';
  return kanjiId ? `${base}?k=${encodeURIComponent(kanjiId)}` : base;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function App() {
  const { lang, setLang, t, locale } = useI18n();
  const initialSnapRef = useRef(getCachedSessionSnapshot());
  const initialSnap = initialSnapRef.current;

  const [authReady, setAuthReady] = useState<boolean>(() => Boolean(initialSnap));
  const [storageMode, setStorageMode] = useState<AuthStorageMode>(() =>
    typeof navigator !== 'undefined' && navigator.onLine === false ? 'local' : 'server'
  );
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => initialSnap?.user ?? null);
  const [adminUserCount, setAdminUserCount] = useState<number | undefined>(undefined);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  const [pendingOfflineSync, setPendingOfflineSync] = useState<boolean>(() =>
    Boolean(initialSnap?.pendingSync)
  );
  const [syncBanner, setSyncBanner] = useState<'idle' | 'syncing' | 'synced'>('idle');

  const [store, setStore] = useState<LearnerStore>(() => initialSnap?.store ?? createEmptyStore());
  const storeRef = useRef<LearnerStore>(store);
  storeRef.current = store;
  const userIdRef = useRef<string | null>(initialSnap?.user.id ?? null);
  const skipNextSaveRef = useRef<boolean>(true);
  const localEditedSinceBootRef = useRef<boolean>(false);
  const syncToastTimerRef = useRef<number | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>(() =>
    typeof window !== 'undefined' ? parseRouteFromHash(window.location.hash).tab : 'dashboard'
  );
  const [explorerLevel, setExplorerLevel] = useState<JlptLevel | 'ALL'>('N5');
  const [explorerRadical, setExplorerRadical] = useState<string>('');
  const [explorerQuery, setExplorerQuery] = useState<string>('');
  const [selectedKanji, setSelectedKanji] = useState<KanjiItem | null>(() => {
    if (typeof window === 'undefined') return null;
    const { kanjiId } = parseRouteFromHash(window.location.hash);
    return kanjiId ? KANJI_BY_ID[kanjiId] || null : null;
  });
  const [showHandwriting, setShowHandwriting] = useState<boolean>(false);
  const [launchRequest, setLaunchRequest] = useState<LaunchStudyRequest | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const navStateRef = useRef({
    activeTab,
    selectedKanjiId: selectedKanji?.id || null,
    explorerLevel,
    explorerRadical,
    explorerQuery,
    userRole: currentUser?.role || null,
  });
  navStateRef.current = {
    activeTab,
    selectedKanjiId: selectedKanji?.id || null,
    explorerLevel,
    explorerRadical,
    explorerQuery,
    userRole: currentUser?.role || null,
  };

  const makeHistoryState = (overrides: Partial<AppHistoryState> = {}): AppHistoryState => ({
    ksApp: true,
    tab: overrides.tab ?? navStateRef.current.activeTab,
    kanjiId: overrides.kanjiId !== undefined ? overrides.kanjiId : navStateRef.current.selectedKanjiId,
    explorerLevel: overrides.explorerLevel ?? navStateRef.current.explorerLevel,
    explorerRadical: overrides.explorerRadical ?? navStateRef.current.explorerRadical,
    explorerQuery: overrides.explorerQuery ?? navStateRef.current.explorerQuery,
  });

  const navigateToTab = (
    nextTab: NavTab,
    opts?: {
      replace?: boolean;
      explorerLevel?: JlptLevel | 'ALL';
      explorerRadical?: string;
      explorerQuery?: string;
    }
  ) => {
    const safeTab: NavTab =
      nextTab === 'admin' && navStateRef.current.userRole !== 'admin' ? 'dashboard' : nextTab;
    const nextLevel = opts?.explorerLevel ?? navStateRef.current.explorerLevel;
    const nextRad = opts?.explorerRadical ?? navStateRef.current.explorerRadical;
    const nextQuery = opts?.explorerQuery ?? navStateRef.current.explorerQuery;

    const sameRoute =
      !opts?.replace &&
      navStateRef.current.activeTab === safeTab &&
      navStateRef.current.selectedKanjiId === null &&
      navStateRef.current.explorerLevel === nextLevel &&
      navStateRef.current.explorerRadical === nextRad &&
      navStateRef.current.explorerQuery === nextQuery;

    if (opts?.explorerLevel !== undefined) setExplorerLevel(opts.explorerLevel);
    if (opts?.explorerRadical !== undefined) setExplorerRadical(opts.explorerRadical);
    if (opts?.explorerQuery !== undefined) setExplorerQuery(opts.explorerQuery);
    setSelectedKanji(null);
    setShowHandwriting(false);
    setActiveTab(safeTab);

    const state = makeHistoryState({
      tab: safeTab,
      kanjiId: null,
      explorerLevel: nextLevel,
      explorerRadical: nextRad,
      explorerQuery: nextQuery,
    });
    const hash = buildRouteHash(safeTab, null);
    try {
      if (opts?.replace || sameRoute) {
        window.history.replaceState(state, '', hash);
      } else {
        window.history.pushState(state, '', hash);
      }
    } catch {
      // ignore history errors in restricted frames
    }
    if (!sameRoute) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const openKanjiDetail = (kanji: KanjiItem, replaceCurrent = false) => {
    const alreadyOpen = navStateRef.current.selectedKanjiId !== null;
    setSelectedKanji(kanji);
    const state = makeHistoryState({ kanjiId: kanji.id });
    const hash = buildRouteHash(state.tab, kanji.id);
    try {
      if (replaceCurrent || alreadyOpen) {
        window.history.replaceState(state, '', hash);
      } else {
        window.history.pushState(state, '', hash);
      }
    } catch {
      // ignore
    }
  };

  const closeKanjiDetail = () => {
    const curState = window.history.state as Partial<AppHistoryState> | null;
    if (curState?.ksApp && curState.kanjiId) {
      window.history.back();
      return;
    }
    setSelectedKanji(null);
    const state = makeHistoryState({ kanjiId: null });
    try {
      window.history.replaceState(state, '', buildRouteHash(state.tab, null));
    } catch {
      // ignore
    }
  };

  // Sync browser Back / Forward (Chrome, Safari, Android/iOS swipe back)
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      if (!userIdRef.current) return;
      const st = e.state as Partial<AppHistoryState> | null;
      const parsed = parseRouteFromHash(window.location.hash);
      const rawTab = st?.ksApp && st.tab ? st.tab : parsed.tab;
      const safeTab: NavTab =
        rawTab === 'admin' && navStateRef.current.userRole !== 'admin' ? 'dashboard' : rawTab;
      const kanjiId = st?.ksApp ? st.kanjiId ?? null : parsed.kanjiId;

      if (st?.ksApp) {
        if (st.explorerLevel !== undefined) setExplorerLevel(st.explorerLevel);
        if (st.explorerRadical !== undefined) setExplorerRadical(st.explorerRadical);
        if (st.explorerQuery !== undefined) setExplorerQuery(st.explorerQuery);
      }
      setShowHandwriting(false);
      setActiveTab(safeTab);
      setSelectedKanji(kanjiId ? KANJI_BY_ID[kanjiId] || null : null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Instant boot + silent background revalidation & auto-sync
  useEffect(() => {
    let active = true;
    const snap = initialSnapRef.current;

    const initHistoryForUser = (user: UserProfile) => {
      const initialParsed = parseRouteFromHash(window.location.hash);
      const safeInitialTab: NavTab =
        initialParsed.tab === 'admin' && user.role !== 'admin' ? 'dashboard' : initialParsed.tab;
      setActiveTab(safeInitialTab);
      const initKanji = initialParsed.kanjiId ? KANJI_BY_ID[initialParsed.kanjiId] || null : null;
      setSelectedKanji(initKanji);
      setExplorerLevel(user.targetJlpt || 'N5');
      try {
        const initState: AppHistoryState = {
          ksApp: true,
          tab: safeInitialTab,
          kanjiId: initKanji?.id || null,
          explorerLevel: user.targetJlpt || 'N5',
          explorerRadical: '',
          explorerQuery: '',
        };
        window.history.replaceState(initState, '', buildRouteHash(safeInitialTab, initKanji?.id || null));
      } catch {
        // ignore
      }
    };

    if (snap) {
      if (snap.store.settings?.language) {
        setLang(snap.store.settings.language);
      }
      initHistoryForUser(snap.user);

      // Revalidate & sync silently in the background without blocking app launch
      (async () => {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          setStorageMode('local');
          return;
        }
        if (snap.pendingSync) setSyncBanner('syncing');
        const res = await syncSessionWithServer();
        if (!active) return;

        if (res.status === 'unauthorized') {
          skipNextSaveRef.current = true;
          userIdRef.current = null;
          navStateRef.current.userRole = null;
          setCurrentUser(null);
          setStore(createEmptyStore());
          setSyncBanner('idle');
          return;
        }

        if (res.status === 'synced_pushed') {
          setStorageMode('server');
          setCurrentUser(res.user);
          setPendingOfflineSync(false);
          setSyncBanner('synced');
          if (syncToastTimerRef.current) window.clearTimeout(syncToastTimerRef.current);
          syncToastTimerRef.current = window.setTimeout(() => setSyncBanner('idle'), 3200);
          if (res.user.role === 'admin') {
            fetchAdminOverview()
              .then((ov) => active && setAdminUserCount(ov.totalUsers))
              .catch(() => undefined);
          }
          return;
        }

        if (res.status === 'synced_pulled') {
          setStorageMode('server');
          setCurrentUser(res.user);
          setPendingOfflineSync(false);
          setSyncBanner('idle');
          if (!localEditedSinceBootRef.current) {
            skipNextSaveRef.current = true;
            setStore(res.store);
            if (res.store.settings?.language) setLang(res.store.settings.language);
          }
          if (res.user.role === 'admin') {
            fetchAdminOverview()
              .then((ov) => active && setAdminUserCount(ov.totalUsers))
              .catch(() => undefined);
          }
          return;
        }

        setStorageMode('local');
        setSyncBanner('idle');
      })();

      return () => {
        active = false;
      };
    }

    // No cached snapshot: perform standard session restore
    (async () => {
      const mode = await detectStorageMode();
      if (!active) return;
      setStorageMode(mode);
      const session = await restoreSession();
      if (!active) return;
      if (session) {
        skipNextSaveRef.current = true;
        userIdRef.current = session.user.id;
        setCurrentUser(session.user);
        setStore(session.store);
        setStorageMode(session.storageMode);
        if (session.store.settings?.language) {
          setLang(session.store.settings.language);
        }
        if (session.user.role === 'admin') {
          fetchAdminOverview()
            .then((ov) => active && setAdminUserCount(ov.totalUsers))
            .catch(() => undefined);
        }
        initHistoryForUser(session.user);
      }
      setAuthReady(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Listen to browser online / offline events and auto-sync offline progress when Wi-Fi returns
  useEffect(() => {
    const onOffline = () => {
      setIsOnline(false);
      setStorageMode('local');
    };
    const onOnline = async () => {
      setIsOnline(true);
      if (!userIdRef.current) return;
      const hadPending = hasPendingOfflineSync();
      if (hadPending) setSyncBanner('syncing');
      const res = await syncSessionWithServer();
      if (res.status === 'synced_pushed') {
        setStorageMode('server');
        setCurrentUser(res.user);
        setPendingOfflineSync(false);
        setSyncBanner('synced');
        if (syncToastTimerRef.current) window.clearTimeout(syncToastTimerRef.current);
        syncToastTimerRef.current = window.setTimeout(() => setSyncBanner('idle'), 3200);
      } else if (res.status === 'synced_pulled') {
        setStorageMode('server');
        setCurrentUser(res.user);
        setPendingOfflineSync(false);
        setSyncBanner('idle');
      } else if (res.status === 'unauthorized') {
        skipNextSaveRef.current = true;
        userIdRef.current = null;
        navStateRef.current.userRole = null;
        setCurrentUser(null);
        setStore(createEmptyStore());
        setSyncBanner('idle');
      } else {
        setSyncBanner('idle');
      }
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', store.settings.theme);
    if (!currentUser) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    localEditedSinceBootRef.current = true;
    const timer = window.setTimeout(() => {
      saveUserProgress(storeRef.current)
        .then((updated) => {
          setPendingOfflineSync(hasPendingOfflineSync());
          if (updated && updated.id === userIdRef.current) {
            setCurrentUser(updated);
          }
        })
        .catch((err) => {
          setPendingOfflineSync(hasPendingOfflineSync());
          console.warn('Không thể đồng bộ tiến độ:', err);
        });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [store, currentUser?.id]);

  const handleAuthenticated = (session: AuthSession) => {
    skipNextSaveRef.current = true;
    userIdRef.current = session.user.id;
    navStateRef.current.userRole = session.user.role;
    setStorageMode(session.storageMode);
    setCurrentUser(session.user);
    setStore(session.store);
    setSelectedKanji(null);
    setLaunchRequest(null);
    setExplorerRadical('');
    setExplorerQuery('');
    const initLevel = session.user.targetJlpt || 'N5';
    setExplorerLevel(initLevel);
    const startTab: NavTab = session.user.role === 'admin' ? 'admin' : 'dashboard';
    setActiveTab(startTab);
    try {
      const initState: AppHistoryState = {
        ksApp: true,
        tab: startTab,
        kanjiId: null,
        explorerLevel: initLevel,
        explorerRadical: '',
        explorerQuery: '',
      };
      window.history.replaceState(initState, '', buildRouteHash(startTab, null));
    } catch {
      // ignore
    }
    if (session.user.role === 'admin') {
      fetchAdminOverview()
        .then((ov) => setAdminUserCount(ov.totalUsers))
        .catch(() => undefined);
    } else {
      setAdminUserCount(undefined);
    }
  };

  const handleLogout = async () => {
    if (currentUser) {
      try {
        await saveUserProgress(storeRef.current);
      } catch {
        // ignore save error on exit
      }
    }
    await logoutAccount();
    skipNextSaveRef.current = true;
    userIdRef.current = null;
    navStateRef.current.userRole = null;
    setCurrentUser(null);
    setStore(createEmptyStore());
    setSelectedKanji(null);
    setLaunchRequest(null);
    setAdminUserCount(undefined);
    setPendingOfflineSync(false);
    setSyncBanner('idle');
    setActiveTab('dashboard');
    try {
      window.history.replaceState(null, '', '#/');
    } catch {
      // ignore
    }
  };

  const analytics = useMemo(() => analyzeLearnerProfile(store, lang), [store, lang]);

  // Dedicated Progress Note Agent updater (auto-generates trilingual VI/EN/JA notes)
  const attachAgentNote = (
    targetStore: LearnerStore,
    opts?: {
      trigger?: 'session_complete' | 'review_update' | 'manual_refresh' | 'auto_sync';
      session?: StudySessionRecord;
      appendHistory?: boolean;
    }
  ): LearnerStore => {
    const note = runProgressNoteAgent(targetStore, {
      trigger: opts?.trigger ?? 'auto_sync',
      session: opts?.session,
    });
    const prevHistory = targetStore.agentHistory || [];
    const nextHistory =
      opts?.appendHistory !== false
        ? [note, ...prevHistory.filter((h) => h.sessionId !== note.sessionId || !note.sessionId)].slice(0, 12)
        : prevHistory.length > 0
        ? [note, ...prevHistory.slice(1)]
        : [note];
    return {
      ...targetStore,
      agentNote: note,
      agentHistory: nextHistory,
    };
  };

  // Auto-sync Progress Agent when an existing user signs in with missing/stale notes
  useEffect(() => {
    if (!currentUser) return;
    if (isAgentNoteStale(store)) {
      const updated = attachAgentNote(store, { trigger: 'auto_sync', appendHistory: !store.agentNote });
      storeRef.current = updated;
      setStore(updated);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  const handleRefreshAgentNote = () => {
    setStore((prev) => {
      const updated = attachAgentNote(prev, { trigger: 'manual_refresh', appendHistory: false });
      storeRef.current = updated;
      return updated;
    });
  };

  const handleStartStudy = (mode: StudyMode, opts?: { level?: JlptLevel; kanjiIds?: string[] }) => {
    setLaunchRequest({
      mode,
      level: opts?.level,
      kanjiIds: opts?.kanjiIds,
      nonce: Date.now() + Math.random(),
    });
    navigateToTab('study');
  };

  const handleRecordReview = (params: {
    kanjiId: string;
    rating: ReviewRating;
    skill: SkillKind;
    responseMs?: number;
    mistake?: { category: MistakeCategory; detail: string; confusedWith?: string };
    isWritingPractice?: boolean;
  }): { createdMistake?: MistakeEvent; prevStatus: string; nextStatus: string } => {
    const res = recordReviewAction(storeRef.current, params);
    storeRef.current = res.nextStore;
    setStore(res.nextStore);
    return {
      createdMistake: res.createdMistake,
      prevStatus: res.prevStatus,
      nextStatus: res.nextStatus,
    };
  };

  const handleCompleteSession = (session: StudySessionRecord) => {
    setStore((prev) => {
      const withSession = appendSessionRecord(prev, session);
      const withAgent = attachAgentNote(withSession, {
        trigger: 'session_complete',
        session,
        appendHistory: true,
      });
      storeRef.current = withAgent;
      return withAgent;
    });
  };

  const handleToggleBookmark = (kanjiId: string) => {
    setStore((prev) => {
      const cur = prev.progress[kanjiId] || createInitialProgress(kanjiId);
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [kanjiId]: { ...cur, bookmarked: !cur.bookmarked },
        },
      };
    });
  };

  const handleUpdateNote = (kanjiId: string, userNote: string) => {
    setStore((prev) => {
      const cur = prev.progress[kanjiId] || createInitialProgress(kanjiId);
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [kanjiId]: { ...cur, userNote },
        },
      };
    });
  };

  const handleQuickLogPractice = (kanjiId: string, rating: ReviewRating, isWriting: boolean, mistakes = 0) => {
    handleRecordReview({
      kanjiId,
      rating,
      skill: isWriting ? 'writing' : 'meaning',
      isWritingPractice: isWriting,
      mistake:
        isWriting && mistakes >= 2
          ? {
              category: 'stroke_order',
              detail: `Gặp ${mistakes} lỗi nét khi tập viết chữ 「${kanjiId}」 trong Kanji Studio.`,
            }
          : undefined,
    });
    const refreshed = attachAgentNote(storeRef.current, {
      trigger: 'review_update',
      appendHistory: false,
    });
    storeRef.current = refreshed;
    setStore(refreshed);
  };

  const handleUpdateSettings = (partial: Partial<UserSettings>) => {
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  };

  // Global keyboard shortcuts: '/' focuses search, 'Escape' closes open modals
  useEffect(() => {
    if (!currentUser) return;
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showHandwriting) {
          setShowHandwriting(false);
          return;
        }
        if (selectedKanji) {
          closeKanjiDetail();
          return;
        }
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        if (activeTab !== 'dashboard' && activeTab !== 'explorer') {
          navigateToTab('explorer');
          window.setTimeout(() => searchInputRef.current?.focus(), 40);
        } else {
          searchInputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [currentUser, activeTab, selectedKanji, showHandwriting]);

  const handleCreateDeck = (name: string, kanjiIds: string[] = []) => {
    const clean = name.trim().slice(0, 48);
    if (!clean) return;
    const newDeck = {
      id: `deck_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      kanjiIds: Array.from(new Set(kanjiIds)),
      createdAt: Date.now(),
    };
    setStore((prev) => ({
      ...prev,
      customDecks: [...(prev.customDecks || []), newDeck],
    }));
  };

  const handleDeleteDeck = (deckId: string) => {
    setStore((prev) => ({
      ...prev,
      customDecks: (prev.customDecks || []).filter((d) => d.id !== deckId),
    }));
  };

  const handleToggleKanjiInDeck = (deckId: string, kanjiId: string) => {
    setStore((prev) => ({
      ...prev,
      customDecks: (prev.customDecks || []).map((d) => {
        if (d.id !== deckId) return d;
        const exists = d.kanjiIds.includes(kanjiId);
        return {
          ...d,
          kanjiIds: exists ? d.kanjiIds.filter((id) => id !== kanjiId) : [...d.kanjiIds, kanjiId],
        };
      }),
    }));
  };

  const handleLoadDemo = () => {
    const demo = buildDemoLearnerStore();
    demo.settings.learnerName = storeRef.current.settings.learnerName || currentUser?.fullName || demo.settings.learnerName;
    demo.settings.avatarDataUrl = storeRef.current.settings.avatarDataUrl;
    demo.settings.bio = storeRef.current.settings.bio;
    demo.customDecks = storeRef.current.customDecks || [];
    const withAgent = attachAgentNote(demo, {
      trigger: 'session_complete',
      session: demo.sessions[0],
      appendHistory: true,
    });
    storeRef.current = withAgent;
    setStore(withAgent);
  };

  const handleResetAll = () => {
    const empty = createEmptyStore();
    empty.settings.learnerName = storeRef.current.settings.learnerName || currentUser?.fullName || empty.settings.learnerName;
    empty.settings.targetJlpt = storeRef.current.settings.targetJlpt || currentUser?.targetJlpt || 'N5';
    empty.settings.avatarDataUrl = storeRef.current.settings.avatarDataUrl;
    empty.settings.bio = storeRef.current.settings.bio;
    empty.customDecks = storeRef.current.customDecks || [];
    setStore(empty);
  };

  if (!authReady) {
    return (
      <div className="auth-page" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="brand-seal brand-seal-navy" style={{ width: 52, height: 52, fontSize: 26, margin: '0 auto 12px' }}>
            漢
          </div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{t('loadingApp')}</div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthView storageMode={storageMode} onAuthenticated={handleAuthenticated} />;
  }

  const navItems: Array<{
    id: NavTab;
    label: string;
    shortLabel: string;
    icon: LucideIcon;
    badge?: string | number;
    badgeAlert?: boolean;
  }> = [
    { id: 'dashboard', label: t('navHome'), shortLabel: t('navHomeShort'), icon: User },
    { id: 'explorer', label: t('navExplorer'), shortLabel: t('navExplorer'), icon: BookOpen },
    { id: 'families', label: t('navFamilies'), shortLabel: t('navFamilies'), icon: Layers },
    {
      id: 'study',
      label: t('navStudy'),
      shortLabel: t('navStudy'),
      icon: GraduationCap,
      badge: analytics.dueNowCount > 0 ? analytics.dueNowCount : undefined,
      badgeAlert: analytics.dueNowCount > 0,
    },
    {
      id: 'attendance',
      label: t('navAttendance'),
      shortLabel: t('navAttendance'),
      icon: CalendarDays,
      badge: analytics.currentStreak > 0 ? `${analytics.currentStreak}d` : undefined,
    },
    {
      id: 'leaderboard',
      label: t('navLeaderboard'),
      shortLabel: t('navLeaderboard'),
      icon: Trophy,
    },
    {
      id: 'analytics',
      label: t('navAnalytics'),
      shortLabel: t('navAnalytics'),
      icon: BarChart3,
    },
  ];

  return (
    <div className="app-shell">
      {/* Clean Deep Navy Top Navbar */}
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="topbar-brand"
            onClick={() => navigateToTab('dashboard')}
          >
            <div className="brand-seal">漢</div>
            <div>
              <div className="brand-title">KanjiSensei</div>
              <div className="brand-sub">
                {t('brandSub', { count: ALL_KANJI.length.toLocaleString(locale) })}
              </div>
            </div>
          </button>

          <nav className="topbar-nav" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`topnav-btn ${isActive ? 'active' : ''}`}
                  onClick={() => navigateToTab(item.id)}
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className={`topnav-badge ${item.badgeAlert ? 'alert' : ''}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="topbar-actions">
            <LanguageSwitcher
              variant="topbar"
              onChangeExtra={(nextLang) => handleUpdateSettings({ language: nextLang })}
            />

            <button
              type="button"
              className="topbar-user-pill"
              onClick={() => navigateToTab('dashboard')}
              title={`${store.settings.learnerName} (@${currentUser.username})`}
            >
              {store.settings.avatarDataUrl ? (
                <img
                  src={store.settings.avatarDataUrl}
                  alt={store.settings.learnerName}
                  className="topbar-user-avatar-img"
                />
              ) : (
                <span className="topbar-user-avatar">{getInitials(store.settings.learnerName)}</span>
              )}
              <span className="topbar-user-name" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                @{currentUser.username}
              </span>
            </button>

            {currentUser.role === 'admin' && (
              <button
                type="button"
                className={`topbar-icon-btn ${activeTab === 'admin' ? 'active' : ''}`}
                onClick={() => navigateToTab('admin')}
                title={
                  adminUserCount !== undefined
                    ? `${t('navAdmin')} (${adminUserCount})`
                    : t('navAdmin')
                }
                aria-label={t('navAdmin')}
                data-testid="topbar-admin-btn"
              >
                <ShieldCheck size={16} />
              </button>
            )}

            <button
              type="button"
              className={`topbar-icon-btn ${activeTab === 'methods' ? 'active' : ''}`}
              onClick={() => navigateToTab('methods')}
              title={t('navSettings')}
              aria-label={t('navSettings')}
            >
              <Settings size={16} />
            </button>

            <button
              type="button"
              className="topbar-icon-btn"
              onClick={() =>
                handleUpdateSettings({ theme: store.settings.theme === 'light' ? 'dark' : 'light' })
              }
              title={t('toggleTheme')}
              aria-label={t('toggleTheme')}
            >
              {store.settings.theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            <button
              type="button"
              className="topbar-icon-btn"
              onClick={handleLogout}
              title={t('logout')}
              aria-label={t('logout')}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Seamless Offline / Auto-Sync Status Strip */}
      {(!isOnline || syncBanner !== 'idle') && (
        <div
          className={`offline-status-bar ${
            !isOnline ? 'is-offline' : syncBanner === 'synced' ? 'is-synced' : 'is-syncing'
          }`}
          role="status"
          data-testid="offline-status-bar"
        >
          <div className="offline-status-inner">
            {!isOnline ? (
              <>
                <WifiOff size={14} />
                <span>
                  {lang === 'en'
                    ? 'Offline Mode · All 2,185 Kanji, handwriting & SRS work smoothly'
                    : lang === 'ja'
                    ? 'オフラインモード · 全2,185字検索・手書き・SRS学習が利用可能'
                    : 'Chế độ Offline · Tra cứu 2.185 chữ, vẽ tay & ôn SRS hoạt động bình thường'}
                  {pendingOfflineSync
                    ? lang === 'en'
                      ? ' · Waiting for Wi-Fi to sync'
                      : lang === 'ja'
                      ? ' · 接続後に自動同期'
                      : ' · Đã lưu trên máy, chờ mạng để đồng bộ'
                    : ''}
                </span>
              </>
            ) : syncBanner === 'syncing' ? (
              <>
                <RefreshCw size={13} className="spin-icon" />
                <span>
                  {lang === 'en'
                    ? 'Syncing offline study progress...'
                    : lang === 'ja'
                    ? 'オフライン学習データを同期中...'
                    : 'Đang tự động đồng bộ tiến độ offline lên máy chủ...'}
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 size={14} />
                <span>
                  {lang === 'en'
                    ? 'Offline progress synced to cloud ✓'
                    : lang === 'ja'
                    ? 'オフラインデータをクラウドに同期しました ✓'
                    : 'Đã đồng bộ dữ liệu offline lên máy chủ thành công ✓'}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="main-area">
        {activeTab === 'dashboard' && (
          <DashboardView
            store={store}
            currentUser={currentUser}
            analytics={analytics}
            searchInputRef={searchInputRef}
            onUpdateSettings={handleUpdateSettings}
            onStartStudy={handleStartStudy}
            onOpenLevelExplorer={(lvl) => {
              navigateToTab('explorer', {
                explorerRadical: '',
                explorerQuery: '',
                explorerLevel: lvl,
              });
            }}
            onQuickSearchToExplorer={(q) => {
              navigateToTab('explorer', {
                explorerRadical: '',
                explorerLevel: 'ALL',
                explorerQuery: q,
              });
            }}
            onOpenHandwriting={() => setShowHandwriting(true)}
            onSelectKanji={(k) => openKanjiDetail(k)}
            onOpenAttendance={() => navigateToTab('attendance')}
            onOpenAnalytics={() => navigateToTab('analytics')}
            onRefreshAgentNote={handleRefreshAgentNote}
            onLoadDemo={handleLoadDemo}
          />
        )}

        {activeTab === 'explorer' && (
          <KanjiExplorerView
            store={store}
            initialLevel={explorerLevel}
            initialRadical={explorerRadical}
            initialQuery={explorerQuery}
            searchInputRef={searchInputRef}
            onClearRadical={() => setExplorerRadical('')}
            onSelectKanji={(k) => openKanjiDetail(k)}
            onStartStudy={handleStartStudy}
            onOpenHandwriting={() => setShowHandwriting(true)}
            onCreateDeck={handleCreateDeck}
            onDeleteDeck={handleDeleteDeck}
          />
        )}

        {activeTab === 'families' && (
          <RadicalsAndFamiliesView
            store={store}
            onSelectKanji={(k) => openKanjiDetail(k)}
            onFilterByRadical={(sym) => {
              navigateToTab('explorer', {
                explorerRadical: sym,
                explorerQuery: '',
                explorerLevel: 'ALL',
              });
            }}
            onStartStudy={handleStartStudy}
          />
        )}

        {activeTab === 'study' && (
          <StudyArenaView
            store={store}
            analytics={analytics}
            launchRequest={launchRequest}
            onClearLaunch={() => setLaunchRequest(null)}
            onRecordReview={handleRecordReview}
            onCompleteSession={handleCompleteSession}
            onOpenKanjiDetail={(k) => openKanjiDetail(k)}
            onGoToAnalytics={() => navigateToTab('analytics')}
          />
        )}

        {activeTab === 'attendance' && (
          <AttendanceView
            store={store}
            analytics={analytics}
            onStartStudy={(mode) => handleStartStudy(mode, { level: store.settings.targetJlpt })}
          />
        )}

        {activeTab === 'leaderboard' && <LeaderboardView currentUser={currentUser} />}

        {activeTab === 'analytics' && (
          <AnalyticsView
            store={store}
            analytics={analytics}
            onSelectKanji={(k) => openKanjiDetail(k)}
            onStartStudy={handleStartStudy}
            onLoadDemo={handleLoadDemo}
          />
        )}

        {activeTab === 'admin' && currentUser.role === 'admin' && (
          <AdminPanelView
            currentUser={currentUser}
            onUserCountChange={(c) => setAdminUserCount(c)}
          />
        )}

        {activeTab === 'methods' && (
          <MethodsSettingsView
            store={store}
            currentUser={currentUser}
            storageMode={storageMode}
            onUpdateSettings={handleUpdateSettings}
            onImportStore={(imported) => setStore(imported)}
            onLoadDemo={handleLoadDemo}
            onResetAll={handleResetAll}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-tabs">
        {navItems.slice(0, 6).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateToTab(item.id)}
              style={{
                background: 'none',
                border: 'none',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
                fontSize: 10,
                fontWeight: 700,
                color: active ? 'var(--accent)' : 'var(--text-muted)',
                padding: '4px 4px',
              }}
            >
              <Icon size={17} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Kanji Detail Studio Modal */}
      {selectedKanji && (
        <KanjiDetailModal
          kanji={selectedKanji}
          progress={store.progress[selectedKanji.id]}
          customDecks={store.customDecks || []}
          onClose={closeKanjiDetail}
          onSelectOtherKanji={(id) => {
            const found = KANJI_BY_ID[id];
            if (found) openKanjiDetail(found, true);
          }}
          onToggleBookmark={handleToggleBookmark}
          onToggleInDeck={handleToggleKanjiInDeck}
          onCreateDeckWithKanji={(name, kanjiId) => handleCreateDeck(name, [kanjiId])}
          onUpdateNote={handleUpdateNote}
          onQuickLogPractice={handleQuickLogPractice}
        />
      )}

      {/* Offline Handwriting Search Modal */}
      {showHandwriting && (
        <HandwritingPadModal
          onClose={() => setShowHandwriting(false)}
          onSelectKanji={(k) => openKanjiDetail(k)}
        />
      )}
    </div>
  );
}
