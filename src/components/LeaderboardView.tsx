import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Crown,
  Flame,
  Megaphone,
  Pin,
  Plus,
  RefreshCw,
  Trash2,
  Trophy,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { JLPT_LEVELS, JLPT_META } from '../data';
import {
  adminDeleteAnnouncement,
  adminPublishAnnouncement,
  fetchCommunityLeaderboard,
} from '../engine/authClient';
import { getRankProgress } from '../engine/ranks';
import { useI18n } from '../i18n';
import { LeaderboardEntry, LeaderboardResponse, UserProfile } from '../types/auth';
import { JlptLevel } from '../types/kanji';

interface LeaderboardViewProps {
  currentUser: UserProfile;
}

type SortMetric = 'score' | 'masteredCount' | 'currentStreak' | 'weeklyTurns';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDate(ts: number, locale: string): string {
  return new Date(ts).toLocaleDateString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({ currentUser }) => {
  const { lang, t, locale } = useI18n();
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offlineBlocked, setOfflineBlocked] = useState<boolean>(false);

  const [sortBy, setSortBy] = useState<SortMetric>('score');
  const [levelFilter, setLevelFilter] = useState<JlptLevel | 'ALL'>('ALL');

  // Admin publish announcement form
  const [showNoticeForm, setShowNoticeForm] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticePinned, setNoticePinned] = useState(true);
  const [publishing, setPublishing] = useState(false);

  const loadData = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setOfflineBlocked(true);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    setOfflineBlocked(false);
    try {
      const res = await fetchCommunityLeaderboard();
      setData(res);
    } catch (err) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setOfflineBlocked(true);
      } else {
        setError(err instanceof Error ? err.message : 'Không thể tải bảng xếp hạng.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const onOnline = () => {
      loadData();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [loadData]);

  const rankedEntries = useMemo(() => {
    if (!data) return [];
    const list =
      levelFilter === 'ALL'
        ? data.entries
        : data.entries.filter((e) => e.targetJlpt === levelFilter);
    return [...list].sort(
      (a, b) =>
        b[sortBy] - a[sortBy] ||
        b.score - a.score ||
        b.masteredCount - a.masteredCount ||
        b.currentStreak - a.currentStreak
    );
  }, [data, sortBy, levelFilter]);

  const myRankIndex = useMemo(
    () => rankedEntries.findIndex((e) => e.id === currentUser.id),
    [rankedEntries, currentUser.id]
  );
  const myEntry: LeaderboardEntry | null = myRankIndex >= 0 ? rankedEntries[myRankIndex] : null;
  const aboveEntry: LeaderboardEntry | null =
    myRankIndex > 0 ? rankedEntries[myRankIndex - 1] : null;

  const top3 = rankedEntries.slice(0, 3);

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishing(true);
    setError(null);
    try {
      await adminPublishAnnouncement({
        title: noticeTitle.trim(),
        body: noticeBody.trim(),
        pinned: noticePinned,
      });
      setNoticeTitle('');
      setNoticeBody('');
      setNoticePinned(true);
      setShowNoticeForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng thông báo.');
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteNotice = async (id: string) => {
    try {
      await adminDeleteAnnouncement(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa thông báo.');
    }
  };

  const metricValue = (entry: LeaderboardEntry) => {
    if (sortBy === 'score') return `${entry.score.toLocaleString(locale)} XP`;
    if (sortBy === 'masteredCount') return t('charsUnit', { n: entry.masteredCount });
    if (sortBy === 'currentStreak') return t('daysUnit', { n: entry.currentStreak });
    return t('turnsUnit', { n: entry.weeklyTurns });
  };

  return (
    <div>
      {/* Header */}
      <div className="section-header">
        <div>
          <h1 className="page-title">{t('lbTitle')}</h1>
          <p className="page-subtitle">{t('lbSub')}</p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {currentUser.role === 'admin' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowNoticeForm((v) => !v)}
            >
              <Plus size={15} /> {t('lbPostNotice')}
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={14} /> {t('refresh')}
          </button>
        </div>
      </div>

      {offlineBlocked && !data && (
        <div className="card" style={{ textAlign: 'center', padding: '36px 20px', marginBottom: 16 }}>
          <div style={{ display: 'inline-flex', width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', background: 'var(--bg-subtle)', color: 'var(--accent)', marginBottom: 10 }}>
            <WifiOff size={22} />
          </div>
          <div style={{ fontSize: 15.5, fontWeight: 800, marginBottom: 6 }}>
            {lang === 'en'
              ? 'Leaderboard needs an Internet connection'
              : lang === 'ja'
              ? 'ランキングはオンライン時に表示されます'
              : 'Bảng xếp hạng cộng đồng cần kết nối Wi-Fi / 4G'}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', maxWidth: 440, margin: '0 auto' }}>
            {lang === 'en'
              ? 'This tab will refresh automatically once you reconnect. Meanwhile, all 2,185 Kanji lookup, stroke diagrams, handwriting, and SRS study work 100% offline!'
              : lang === 'ja'
              ? '再接続すると自動で更新されます。オフライン中でも2,185字の辞書・筆順・手書き検索・SRS学習はすべて利用できます。'
              : 'Mục này sẽ tự tải lại ngay khi có mạng. Trong lúc offline, toàn bộ Từ điển 2.185 chữ, Bộ thủ, Vẽ tay tìm chữ và Ôn SRS vẫn hoạt động 100%!'}
          </div>
        </div>
      )}

      {error && (
        <div className="auth-alert error" style={{ marginBottom: 14 }}>
          <span>{error}</span>
        </div>
      )}

      {/* Admin Announcement Composer */}
      {showNoticeForm && currentUser.role === 'admin' && (
        <form onSubmit={handlePublishNotice} className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ fontSize: 14.5 }}>{t('lbPostNotice')}</strong>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowNoticeForm(false)}>
              <X size={16} />
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              className="input-box"
              placeholder="..."
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              required
            />
            <textarea
              className="input-box"
              rows={3}
              placeholder="..."
              value={noticeBody}
              onChange={(e) => setNoticeBody(e.target.value)}
              required
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={noticePinned}
                  onChange={(e) => setNoticePinned(e.target.checked)}
                />
                <span>{t('lbPinned')}</span>
              </label>
              <button type="submit" className="btn btn-primary btn-sm" disabled={publishing}>
                {t('save')}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Shared Announcements Board */}
      {data && data.announcements.length > 0 && (
        <div className="card" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Megaphone size={16} color="var(--accent)" />
            <strong style={{ fontSize: 14.5 }}>{t('lbBoardTitle')}</strong>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.announcements.slice(0, 4).map((ann) => (
              <div key={ann.id} className="notice-item">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    {ann.pinned && (
                      <span className="pill status-review" style={{ fontSize: 10.5, padding: '1px 7px' }}>
                        <Pin size={10} /> {t('lbPinned')}
                      </span>
                    )}
                    <strong style={{ fontSize: 13.5 }}>{ann.title}</strong>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      · {formatDate(ann.createdAt, locale)}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.8, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {ann.body}
                  </div>
                </div>
                {currentUser.role === 'admin' && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--danger)', flexShrink: 0 }}
                    title={t('clear')}
                    onClick={() => handleDeleteNotice(ann.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {loading && !data ? (
        <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
          {t('loadingApp')}
        </div>
      ) : offlineBlocked && !data ? null : (
        <>
          {/* Current User Rank Banner */}
          {myEntry && (
            <div className="card" style={{ marginBottom: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="rank-badge-lg">#{myRankIndex + 1}</div>
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 800 }}>
                    {t('lbMyRank', { rank: myRankIndex + 1, total: rankedEntries.length })}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {myEntry.score.toLocaleString(locale)} XP · {t('charsUnit', { n: myEntry.masteredCount })} · {t('daysUnit', { n: myEntry.currentStreak })}
                    {aboveEntry
                      ? ` · ${t('lbNeedMore', { n: Math.max(1, aboveEntry[sortBy] - myEntry[sortBy] + 1), name: aboveEntry.fullName })}`
                      : ` · ${t('lbLeading')}`}
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                XP = Mastered×25 + Studied×6 + Reviews×2 + Streak×15
              </div>
            </div>
          )}

          {/* Sort & Level Filter Controls */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'score', label: t('lbSortXp') },
                  { id: 'masteredCount', label: t('lbSortMastered') },
                  { id: 'currentStreak', label: t('lbSortStreak') },
                  { id: 'weeklyTurns', label: t('lbSortWeekly') },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`tab-chip ${sortBy === item.id ? 'active' : ''}`}
                  onClick={() => setSortBy(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`tab-chip ${levelFilter === 'ALL' ? 'active' : ''}`}
                style={{ padding: '5px 10px', fontSize: 12 }}
                onClick={() => setLevelFilter('ALL')}
              >
                {t('all')}
              </button>
              {JLPT_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`tab-chip ${levelFilter === lvl ? 'active' : ''}`}
                  style={{ padding: '5px 10px', fontSize: 12 }}
                  onClick={() => setLevelFilter(lvl)}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {/* Top 3 Podium Cards */}
          {top3.length > 0 && (
            <div className="podium-grid" style={{ marginBottom: 18 }}>
              {top3.map((entry, idx) => {
                const rank = idx + 1;
                const isMe = entry.id === currentUser.id;
                const medalColor = rank === 1 ? '#d97706' : rank === 2 ? '#64748b' : '#b45309';
                return (
                  <div
                    key={entry.id}
                    className={`card podium-card ${rank === 1 ? 'first' : ''}`}
                    style={isMe ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 2px var(--accent-soft)' } : undefined}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 800, fontSize: 13, color: medalColor }}>
                        {rank === 1 ? <Crown size={16} /> : <Trophy size={15} />} #{rank}
                      </span>
                      <span className={`pill pill-${entry.targetJlpt.toLowerCase()}`}>{entry.targetJlpt}</span>
                    </div>

                    <div className="podium-avatar">
                      {entry.avatarDataUrl ? (
                        <img src={entry.avatarDataUrl} alt={entry.fullName} />
                      ) : (
                        <span>{getInitials(entry.fullName)}</span>
                      )}
                    </div>

                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontWeight: 800, fontSize: 15 }}>
                        {entry.fullName} {isMe && <span style={{ fontSize: 11, color: 'var(--accent)' }}>({t('youTag')})</span>}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>@{entry.username}</div>
                    </div>

                    <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>
                      {metricValue(entry)}
                    </div>

                    <div style={{ display: 'flex', gap: 10, fontSize: 12, color: 'var(--text-secondary)' }}>
                      <span><Award size={12} style={{ verticalAlign: 'middle' }} /> {entry.masteredCount}</span>
                      <span><Flame size={12} color="var(--amber)" style={{ verticalAlign: 'middle' }} /> {entry.currentStreak}d</span>
                      <span>{entry.accuracyPct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Full Ranked Table */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Users size={16} color="var(--accent)" />
                <strong style={{ fontSize: 14.5 }}>{t('lbFullTable', { n: rankedEntries.length })}</strong>
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {data?.storageMode === 'server' ? 'Server DB' : 'Offline Local DB'}
              </span>
            </div>

            {rankedEntries.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)', fontSize: 13 }}>
                —
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table" style={{ minWidth: 660 }}>
                  <thead>
                    <tr>
                      <th style={{ width: 64 }}>{t('colRank')}</th>
                      <th>{t('colLearner')}</th>
                      <th>{t('colGoal')}</th>
                      <th>{t('colMastered')}</th>
                      <th>{t('colStreak')}</th>
                      <th>{t('colWeekly')}</th>
                      <th>{t('colAccuracy')}</th>
                      <th style={{ textAlign: 'right' }}>{t('colXp')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankedEntries.map((entry, idx) => {
                      const isMe = entry.id === currentUser.id;
                      const meta = JLPT_META[entry.targetJlpt];
                      const entryRank = getRankProgress(entry.score);
                      return (
                        <tr
                          key={entry.id}
                          style={isMe ? { background: 'var(--accent-soft)' } : undefined}
                        >
                          <td>
                            <strong style={{ fontSize: 14, color: idx < 3 ? 'var(--accent)' : 'var(--text-secondary)' }}>
                              #{idx + 1}
                            </strong>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div className="lb-row-avatar">
                                {entry.avatarDataUrl ? (
                                  <img src={entry.avatarDataUrl} alt={entry.fullName} />
                                ) : (
                                  <span>{getInitials(entry.fullName)}</span>
                                )}
                              </div>
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontWeight: 700, fontSize: 13.5 }}>
                                  <span>{entry.fullName}</span>
                                  <span
                                    className="rank-pill-inline compact"
                                    style={{
                                      color: entryRank.current.color,
                                      background: entryRank.current.bg,
                                      borderColor: entryRank.current.border,
                                    }}
                                  >
                                    <span className="rank-pill-kanji jp-serif">{entryRank.current.kanji}</span>
                                    <span>{entryRank.current.name[lang]}</span>
                                  </span>
                                  {isMe && (
                                    <span className="pill status-review" style={{ fontSize: 10, padding: '1px 6px' }}>
                                      {t('youTag')}
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>@{entry.username}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="pill" style={{ background: meta.bg, color: meta.color }}>
                              {entry.targetJlpt}
                            </span>
                          </td>
                          <td style={{ fontWeight: 700, color: 'var(--jade)', fontSize: 13 }}>
                            {entry.masteredCount} <span style={{ fontWeight: 500, color: 'var(--text-muted)' }}>/ {entry.studiedCount}</span>
                          </td>
                          <td style={{ fontSize: 13, fontWeight: 600 }}>
                            <Flame size={13} color="var(--amber)" style={{ verticalAlign: 'middle', marginRight: 3 }} />
                            {t('daysUnit', { n: entry.currentStreak })}
                          </td>
                          <td style={{ fontSize: 13 }}>{t('turnsUnit', { n: entry.weeklyTurns })}</td>
                          <td style={{ fontSize: 13, fontWeight: 600 }}>{entry.accuracyPct}%</td>
                          <td style={{ textAlign: 'right', fontWeight: 800, fontSize: 14, color: 'var(--accent)' }}>
                            {entry.score.toLocaleString(locale)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
