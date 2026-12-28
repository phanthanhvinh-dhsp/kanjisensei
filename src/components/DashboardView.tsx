import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  Edit3,
  Flame,
  GraduationCap,
  History,
  PenTool,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { ALL_KANJI, JLPT_LEVELS, KANJI_BY_ID } from '../data';
import { LearnerAnalytics } from '../engine/analytics';
import { formatAgentRelativeTime, runProgressNoteAgent } from '../engine/progressAgent';
import { computeTotalXp, getRankProgress } from '../engine/ranks';
import { getEnglishMeaningById, useI18n } from '../i18n';
import { UserProfile } from '../types/auth';
import { JlptLevel, KanjiItem } from '../types/kanji';
import { LearnerStore, StudyMode, UserSettings } from '../types/tracking';
import { speakJapanese } from '../utils/speech';
import { CustomSelect } from './CustomDropdown';

interface DashboardViewProps {
  store: LearnerStore;
  currentUser: UserProfile;
  analytics: LearnerAnalytics;
  searchInputRef?: React.RefObject<HTMLInputElement>;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onStartStudy: (mode: StudyMode, opts?: { level?: JlptLevel; kanjiIds?: string[] }) => void;
  onOpenLevelExplorer: (level: JlptLevel) => void;
  onQuickSearchToExplorer: (query: string) => void;
  onOpenHandwriting: () => void;
  onSelectKanji: (kanji: KanjiItem) => void;
  onOpenAttendance: () => void;
  onOpenAnalytics: () => void;
  onRefreshAgentNote?: () => void;
  onLoadDemo: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function resizeAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  store,
  currentUser,
  analytics,
  searchInputRef,
  onUpdateSettings,
  onStartStudy,
  onOpenLevelExplorer,
  onQuickSearchToExplorer,
  onOpenHandwriting,
  onSelectKanji,
  onOpenAttendance,
  onOpenAnalytics,
  onRefreshAgentNote,
  onLoadDemo,
}) => {
  const { t, locale, lang, getKanjiMeaning } = useI18n();
  const [showAgentHistory, setShowAgentHistory] = useState(false);
  const [agentRefreshing, setAgentRefreshing] = useState(false);

  const activeAgentNote = useMemo(
    () => store.agentNote || runProgressNoteAgent(store),
    [store]
  );
  const agentHistory = store.agentHistory || [];

  const handleManualAgentRefresh = () => {
    setAgentRefreshing(true);
    onRefreshAgentNote?.();
    window.setTimeout(() => setAgentRefreshing(false), 380);
  };
  const [quickQuery, setQuickQuery] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState(store.settings.learnerName);
  const [bioDraft, setBioDraft] = useState(store.settings.bio || '');
  const [targetDraft, setTargetDraft] = useState<JlptLevel>(store.settings.targetJlpt);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dailyDone = analytics.todayStat.reviewsCount + analytics.todayStat.newLearnedCount;
  const dailyGoal = store.settings.dailyReviewGoal;
  const dailyPct = Math.min(100, Math.round((dailyDone / Math.max(1, dailyGoal)) * 100));

  const joinedDate = new Date(currentUser.createdAt).toLocaleDateString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  // Instant dictionary lookup across all 2,185 Kanji (Vietnamese + English + On/Kun!)
  const quickMatches = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    const exact: KanjiItem[] = [];
    const partial: KanjiItem[] = [];
    for (const k of ALL_KANJI) {
      const en = getEnglishMeaningById(k.id).toLowerCase();
      if (k.char === q || k.hanViet.toLowerCase() === q) {
        exact.push(k);
      } else if (
        k.hanViet.toLowerCase().includes(q) ||
        k.meaning.toLowerCase().includes(q) ||
        en.includes(q) ||
        k.onyomi.some((r) => r.kana.toLowerCase().includes(q) || r.romaji.toLowerCase().includes(q)) ||
        k.kunyomi.some((r) => r.kana.toLowerCase().includes(q) || r.romaji.toLowerCase().includes(q))
      ) {
        partial.push(k);
      }
      if (exact.length + partial.length >= 24) break;
    }
    return [...exact, ...partial].slice(0, 6);
  }, [quickQuery]);

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) return;
    if (quickMatches.length === 1 && quickMatches[0].char === q) {
      onSelectKanji(quickMatches[0]);
      setQuickQuery('');
      return;
    }
    onQuickSearchToExplorer(q);
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError(null);
    if (!file.type.startsWith('image/')) {
      setAvatarError('JPG / PNG / WebP only.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setAvatarError('Max 10 MB.');
      return;
    }
    try {
      const dataUrl = await resizeAvatarFile(file);
      onUpdateSettings({ avatarDataUrl: dataUrl });
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Error');
    }
  };

  const startEditProfile = () => {
    setNameDraft(store.settings.learnerName);
    setBioDraft(store.settings.bio || '');
    setTargetDraft(store.settings.targetJlpt);
    setEditingProfile(true);
  };

  const saveEditProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameDraft.trim() || currentUser.fullName;
    onUpdateSettings({
      learnerName: cleanName.slice(0, 60),
      bio: bioDraft.trim().slice(0, 120),
      targetJlpt: targetDraft,
    });
    setEditingProfile(false);
  };

  const rankProgress = useMemo(
    () => getRankProgress(computeTotalXp(store, analytics.currentStreak)),
    [store, analytics.currentStreak]
  );

  return (
    <div>
      {/* Clean Dictionary Search Bar */}
      <form className="mazii-search-wrap" onSubmit={handleQuickSearchSubmit}>
        <div className="mazii-search-bar">
          <Search size={18} color="var(--text-muted)" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder={t('quickSearchPh')}
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            aria-label={t('search')}
          />
          {quickQuery && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: 5 }}
              onClick={() => setQuickQuery('')}
              aria-label={t('clear')}
            >
              <X size={15} />
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenHandwriting}
            title={t('drawSearch')}
          >
            <PenTool size={14} color="var(--accent)" /> {t('drawKanji')}
          </button>
          <button type="submit" className="btn btn-primary btn-sm">
            {t('search')}
          </button>
        </div>

        {quickQuery.trim() && (
          <div className="mazii-search-dropdown">
            {quickMatches.length === 0 ? (
              <div style={{ padding: '14px 16px', fontSize: 13, color: 'var(--text-muted)' }}>
                {t('quickSearchEmpty', { q: quickQuery.trim() })}
              </div>
            ) : (
              <>
                {quickMatches.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    className="mazii-search-hit"
                    onClick={() => {
                      onSelectKanji(k);
                      setQuickQuery('');
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <span
                        className="jp-serif"
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 9,
                          background: 'var(--bg-subtle)',
                          color: 'var(--accent)',
                          fontSize: 22,
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {k.char}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <strong style={{ fontSize: 13.5, color: 'var(--accent)' }}>
                            {lang === 'vi' ? k.hanViet : k.onyomi[0]?.kana || k.kunyomi[0]?.kana || k.hanViet}
                          </strong>
                          <span className={`pill pill-${k.jlpt.toLowerCase()}`} style={{ padding: '1px 7px', fontSize: 10.5 }}>
                            {k.jlpt}
                          </span>
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {t('strokesUnit', { n: k.strokeCount })}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: 12.5,
                            color: 'var(--text-secondary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {getKanjiMeaning(k)}
                        </div>
                      </div>
                    </div>
                    <span
                      role="button"
                      tabIndex={-1}
                      style={{ color: 'var(--text-muted)', padding: 4 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        speakJapanese(k.vocab[0]?.word || k.char);
                      }}
                    >
                      <Volume2 size={15} />
                    </span>
                  </button>
                ))}
                <button
                  type="submit"
                  style={{
                    width: '100%',
                    padding: '9px 16px',
                    border: 'none',
                    background: 'var(--bg-subtle)',
                    color: 'var(--accent)',
                    fontSize: 12.5,
                    fontWeight: 700,
                    textAlign: 'center',
                  }}
                >
                  {t('quickSearchAll', { q: quickQuery.trim() })}
                </button>
              </>
            )}
          </div>
        )}
      </form>

      {/* Personal Profile Card */}
      <section className="profile-card">
        <div className="profile-cover" />

        <div className="profile-body">
          <div className="profile-main-row">
            <div className="profile-identity">
              <div className="profile-avatar-wrap">
                <button
                  type="button"
                  className="profile-avatar-btn"
                  onClick={() => fileInputRef.current?.click()}
                  title={t('chooseAvatar')}
                >
                  {store.settings.avatarDataUrl ? (
                    <img
                      src={store.settings.avatarDataUrl}
                      alt={store.settings.learnerName}
                      className="profile-avatar-img"
                    />
                  ) : (
                    <span className="profile-avatar-fallback">
                      {getInitials(store.settings.learnerName)}
                    </span>
                  )}
                  <span className="profile-avatar-camera" aria-hidden="true">
                    <Camera size={14} />
                  </span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={handleAvatarChange}
                  data-testid="avatar-file-input"
                />
              </div>

              <div className="profile-info">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h1 className="profile-name">{store.settings.learnerName}</h1>
                  <span className={`pill pill-${store.settings.targetJlpt.toLowerCase()}`}>
                    JLPT {store.settings.targetJlpt}
                  </span>
                  <span
                    className="rank-pill-inline"
                    style={{
                      color: rankProgress.current.color,
                      background: rankProgress.current.bg,
                      borderColor: rankProgress.current.border,
                    }}
                    title={
                      rankProgress.next
                        ? `${rankProgress.totalXp.toLocaleString(locale)} / ${rankProgress.next.minXp.toLocaleString(locale)} XP (${rankProgress.xpToNext.toLocaleString(locale)} XP → ${rankProgress.next.name[lang]})`
                        : `${rankProgress.totalXp.toLocaleString(locale)} XP (MAX)`
                    }
                  >
                    <span className="rank-pill-kanji jp-serif">{rankProgress.current.kanji}</span>
                    <span>{rankProgress.current.name[lang]}</span>
                    <span className="rank-pill-xp">{rankProgress.totalXp.toLocaleString(locale)} XP</span>
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '4px 8px', fontSize: 12 }}
                    onClick={startEditProfile}
                  >
                    <Edit3 size={13} /> {t('editProfile')}
                  </button>
                </div>

                <div className="profile-handle">
                  @{currentUser.username} · {t('joinedPrefix')} {joinedDate}
                </div>

                <p className="profile-bio">
                  {store.settings.bio
                    ? store.settings.bio
                    : t('defaultBio', {
                        level: store.settings.targetJlpt,
                        goal: store.settings.dailyNewGoal,
                      })}
                </p>

                {avatarError && (
                  <div style={{ fontSize: 12, color: 'var(--danger)', marginTop: 4 }}>{avatarError}</div>
                )}
              </div>
            </div>

            <div className="profile-actions">
              {analytics.dueNowCount > 0 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onStartStudy('srs_due')}
                >
                  <GraduationCap size={16} /> {t('reviewNowBtn', { n: analytics.dueNowCount })}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onStartStudy('guided_new', { level: store.settings.targetJlpt })}
                >
                  <GraduationCap size={16} />{' '}
                  {t('learnNewLevelBtn', {
                    n: store.settings.dailyNewGoal,
                    level: store.settings.targetJlpt,
                  })}
                </button>
              )}

              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onStartStudy('guided_new', { level: store.settings.targetJlpt })}
              >
                <BookOpen size={15} /> {t('learnNewBtn')}
              </button>
            </div>
          </div>

          {editingProfile && (
            <form onSubmit={saveEditProfile} className="profile-edit-box">
              <div className="profile-edit-grid">
                <div className="form-field">
                  <label>{t('displayName')}</label>
                  <input
                    className="input-box"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label>{t('bioLabel')}</label>
                  <input
                    className="input-box"
                    value={bioDraft}
                    onChange={(e) => setBioDraft(e.target.value)}
                    placeholder={t('bioPh')}
                  />
                </div>
                <div className="form-field">
                  <label>{t('targetJlptField')}</label>
                  <CustomSelect
                    variant="full"
                    value={targetDraft}
                    onChange={(v) => setTargetDraft(v as JlptLevel)}
                    options={JLPT_LEVELS.map((l) => ({ value: l, label: l }))}
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  marginTop: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera size={14} /> {t('chooseAvatar')}
                  </button>
                  {store.settings.avatarDataUrl && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--danger)' }}
                      onClick={() => onUpdateSettings({ avatarDataUrl: undefined })}
                    >
                      <Trash2 size={14} /> {t('removeAvatar')}
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setEditingProfile(false)}
                  >
                    {t('cancel')}
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Check size={14} /> {t('saveChanges')}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Subtle Inline Profile Stats */}
          <div className="profile-stat-strip">
            <div className="profile-stat-cell">
              <span className="profile-stat-label">{t('statMastered')}</span>
              <strong className="profile-stat-num">
                {analytics.masteredCount}{' '}
                <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-muted)' }}>
                  / {analytics.totalKanji.toLocaleString(locale)}
                </span>
              </strong>
            </div>
            <div className="profile-stat-cell">
              <span className="profile-stat-label">{t('statLearning')}</span>
              <strong className="profile-stat-num">
                {t('charsUnit', { n: analytics.learningCount + analytics.reviewCount })}
              </strong>
            </div>
            <div className="profile-stat-cell">
              <span className="profile-stat-label">{t('statAccuracy')}</span>
              <strong className="profile-stat-num">
                {analytics.totalReviews > 0 ? `${analytics.overallAccuracy}%` : '—'}
              </strong>
            </div>
            <button
              type="button"
              className="profile-stat-cell profile-stat-link"
              onClick={onOpenAttendance}
              title={t('viewAttendance')}
            >
              <span className="profile-stat-label">
                <Flame size={13} color="var(--amber)" /> {t('statAttendance')}
              </span>
              <strong className="profile-stat-num" style={{ color: 'var(--accent)' }}>
                {t('daysUnit', { n: analytics.currentStreak })}{' '}
                <ArrowRight size={13} style={{ verticalAlign: 'middle' }} />
              </strong>
            </button>
          </div>
        </div>
      </section>

      {/* Clean 2-Column Content Below Profile */}
      <div className="two-col" style={{ marginTop: 18 }}>
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 14,
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 800 }}>{t('jlptRoadmapTitle')}</h2>
            <div className="jlpt-legend">
              <span className="jlpt-legend-item">
                <i className="jlpt-dot mastered" /> {t('statusMastered')}
              </span>
              <span className="jlpt-legend-item">
                <i className="jlpt-dot review" /> {t('statusReview')}
              </span>
              <span className="jlpt-legend-item">
                <i className="jlpt-dot learning" /> {t('statusLearning')}
              </span>
            </div>
          </div>

          <div className="level-list">
            {analytics.jlptSummaries.map((item) => {
              const mPct = (item.mastered / item.total) * 100;
              const rPct = (item.review / item.total) * 100;
              const lPct = (item.learning / item.total) * 100;
              const studiedTotal = item.mastered + item.review + item.learning;
              const masteredPct = Math.round(mPct);
              const isGoal = item.level === store.settings.targetJlpt;

              return (
                <button
                  key={item.level}
                  type="button"
                  className={`level-row-btn ${isGoal ? 'is-goal' : ''}`}
                  onClick={() => onOpenLevelExplorer(item.level)}
                  data-testid={`jlpt-row-${item.level}`}
                >
                  <div className={`level-emblem pill-${item.level.toLowerCase()}`}>
                    {item.level}
                  </div>

                  <div className="level-row-body">
                    <div className="level-row-top">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <span className="level-row-name">JLPT {item.level}</span>
                        {isGoal && (
                          <span className="level-goal-tag">
                            {t('colGoal')}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="level-row-count">
                          <strong>{item.mastered}</strong>
                          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                            /{item.total.toLocaleString(locale)}
                          </span>
                        </span>
                        <span className="level-pct-pill">{masteredPct}%</span>
                        <ArrowRight size={14} color="var(--text-muted)" />
                      </div>
                    </div>

                    <div className="progress-track" style={{ height: 7 }}>
                      <div className="progress-seg-mastered" style={{ width: `${mPct}%` }} />
                      <div className="progress-seg-review" style={{ width: `${rPct}%` }} />
                      <div className="progress-seg-learning" style={{ width: `${lPct}%` }} />
                    </div>

                    <div className="level-row-meta">
                      {studiedTotal > 0 ? (
                        <span>
                          {lang === 'en'
                            ? `${item.mastered} mastered · ${item.review} reviewing · ${item.learning} learning`
                            : lang === 'ja'
                            ? `習得 ${item.mastered} · 復習中 ${item.review} · 学習中 ${item.learning}`
                            : `${item.mastered} thuộc · ${item.review} đang ôn · ${item.learning} đang học`}
                        </span>
                      ) : (
                        <span>
                          {t('charsUnit', { n: item.total.toLocaleString(locale) })} · {t('clickToOpenLevel')}
                        </span>
                      )}
                      {item.dueCount > 0 && (
                        <span className="level-due-tag">
                          {t('dueBadge', { n: item.dueCount })}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong style={{ fontSize: 14.5 }}>{t('todayTitle')}</strong>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenAttendance}>
                <CalendarDays size={14} /> {t('viewAttendance')}
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
              <span style={{ color: 'var(--text-secondary)' }}>{t('todayProgress')}</span>
              <strong>
                {dailyDone} / {dailyGoal} ({dailyPct}%)
              </strong>
            </div>
            <div className="progress-track" style={{ height: 7 }}>
              <div
                className="progress-fill"
                style={{ width: `${dailyPct}%`, background: dailyPct >= 100 ? 'var(--jade)' : 'var(--accent)' }}
              />
            </div>
          </div>

          <div className="card" data-testid="study-notes-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 14.5 }}>{t('progressNotesTitle')}</strong>
                <span className="agent-pill-badge" title="Auto-updated after every session">
                  <Sparkles size={11} /> Progress Agent
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {formatAgentRelativeTime(activeAgentNote.generatedAt, lang)}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: '4px 7px' }}
                  onClick={handleManualAgentRefresh}
                  title={t('refresh')}
                  aria-label={t('refresh')}
                  data-testid="agent-refresh-btn"
                >
                  <RefreshCw size={13} className={agentRefreshing ? 'ks-spin' : undefined} />
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenAnalytics}>
                  {t('viewAnalytics')} <ArrowRight size={13} />
                </button>
              </div>
            </div>

            {analytics.learnedCount === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                <div className="agent-brief-box" style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 3 }}>
                    {activeAgentNote.headline[lang]}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {activeAgentNote.summary[lang]}
                  </div>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={onLoadDemo}>
                  {t('loadDemoBtn')}
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Live Progress Agent Briefing */}
                <div className="agent-brief-box" data-testid="agent-brief-box">
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 3 }}>
                    {activeAgentNote.headline[lang]}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {activeAgentNote.summary[lang]}
                  </div>
                  {(activeAgentNote.newlyMasteredChars.length > 0 || activeAgentNote.weakCharsToWatch.length > 0) && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8, alignItems: 'center' }}>
                      {activeAgentNote.newlyMasteredChars.slice(0, 4).map((ch) => (
                        <button
                          key={`m-${ch}`}
                          type="button"
                          className="agent-kanji-chip mastered"
                          onClick={() => KANJI_BY_ID[ch] && onSelectKanji(KANJI_BY_ID[ch])}
                        >
                          <span className="jp-serif">{ch}</span> ✓
                        </button>
                      ))}
                      {activeAgentNote.weakCharsToWatch.slice(0, 4).map((ch) => (
                        <button
                          key={`w-${ch}`}
                          type="button"
                          className="agent-kanji-chip weak"
                          onClick={() => KANJI_BY_ID[ch] && onSelectKanji(KANJI_BY_ID[ch])}
                        >
                          <span className="jp-serif">{ch}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {analytics.strengths.slice(0, 1).map((s) => (
                  <div key={s.id} className="simple-note-row">
                    <span className="note-dot good" />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{s.title}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{s.detail}</div>
                    </div>
                  </div>
                ))}

                {analytics.weaknesses.slice(0, 1).map((w) => (
                  <div key={w.id} className="simple-note-row">
                    <span className="note-dot warn" />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{w.title}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{w.detail}</div>
                    </div>
                  </div>
                ))}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', paddingTop: 2 }}>
                  <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        onStartStudy(activeAgentNote.nextAction.mode, {
                          level: activeAgentNote.nextAction.targetLevel,
                          kanjiIds: activeAgentNote.nextAction.targetKanjiIds,
                        })
                      }
                    >
                      {activeAgentNote.nextAction.label[lang]}
                    </button>
                    {analytics.weakKanjiList.length > 0 && activeAgentNote.nextAction.mode !== 'weakness_clinic' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onStartStudy('weakness_clinic')}
                      >
                        {t('reviewWeakBtn', { n: analytics.weakKanjiList.length })}
                      </button>
                    )}
                  </div>

                  {agentHistory.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: 12 }}
                      onClick={() => setShowAgentHistory((v) => !v)}
                    >
                      <History size={13} />{' '}
                      {lang === 'en'
                        ? `Log (${agentHistory.length})`
                        : lang === 'ja'
                        ? `履歴 (${agentHistory.length})`
                        : `Lịch sử (${agentHistory.length})`}
                    </button>
                  )}
                </div>

                {showAgentHistory && agentHistory.length > 1 && (
                  <div className="agent-history-list">
                    {agentHistory.slice(1, 5).map((item) => (
                      <div key={item.id} className="agent-history-row">
                        <div style={{ fontWeight: 700, fontSize: 12 }}>{item.headline[lang]}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {new Date(item.generatedAt).toLocaleString(locale, {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          · {item.metricsSnapshot.masteredCount} {t('statusMastered')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
