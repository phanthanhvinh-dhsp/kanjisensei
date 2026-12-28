import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  PenTool,
  Trophy,
} from 'lucide-react';
import { getDateKey, LearnerAnalytics } from '../engine/analytics';
import { useI18n } from '../i18n';
import { AppLanguage, DailyStat, LearnerStore, StudyMode } from '../types/tracking';

interface AttendanceViewProps {
  store: LearnerStore;
  analytics: LearnerAnalytics;
  onStartStudy: (mode: StudyMode) => void;
}

function formatDuration(sec: number, lang: AppLanguage): string {
  if (sec < 60) {
    return lang === 'en' ? `${sec}s` : lang === 'ja' ? `${sec}秒` : `${sec} giây`;
  }
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m < 60) {
    if (lang === 'en') return s > 0 ? `${m}m ${s}s` : `${m} min`;
    if (lang === 'ja') return s > 0 ? `${m}分${s}秒` : `${m}分`;
    return s > 0 ? `${m} phút ${s}s` : `${m} phút`;
  }
  const h = Math.floor(m / 60);
  const remM = m % 60;
  if (lang === 'en') return `${h}h ${remM}m`;
  if (lang === 'ja') return `${h}時間${remM}分`;
  return `${h} giờ ${remM} phút`;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  store,
  analytics,
  onStartStudy,
}) => {
  const { t, lang, locale, getWeekdays, getStudyModeLabel } = useI18n();
  const weekdays = getWeekdays();
  const today = new Date();
  const todayKey = getDateKey(today.getTime());

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0..11
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  // Build calendar cells for viewYear/viewMonth (Monday-first)
  const calendarData = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Monday = 0, ..., Sunday = 6
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{
      dateKey: string | null;
      dayNum: number | null;
      stat: DailyStat | null;
      totalActions: number;
      level: 0 | 1 | 2 | 3 | 4;
    }> = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateKey: null, dayNum: null, stat: null, totalActions: 0, level: 0 });
    }

    let activeDaysInMonth = 0;
    let totalReviewsInMonth = 0;
    let totalSecondsInMonth = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const mStr = String(viewMonth + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      const key = `${viewYear}-${mStr}-${dStr}`;
      const stat = store.dailyStats[key] || null;
      const total = stat ? stat.reviewsCount + stat.newLearnedCount : 0;
      if (total > 0) {
        activeDaysInMonth++;
        totalReviewsInMonth += total;
        totalSecondsInMonth += stat?.studySeconds || 0;
      }
      const level: 0 | 1 | 2 | 3 | 4 =
        total === 0 ? 0 : total < 6 ? 1 : total < 15 ? 2 : total < 25 ? 3 : 4;
      cells.push({ dateKey: key, dayNum: d, stat, totalActions: total, level });
    }

    return { cells, daysInMonth, activeDaysInMonth, totalReviewsInMonth, totalSecondsInMonth };
  }, [viewYear, viewMonth, store.dailyStats]);

  // Group 84 heatmap days into 12 weekly columns
  const heatmapCols = useMemo(() => {
    const cols: Array<typeof analytics.heatmapDays> = [];
    for (let i = 0; i < analytics.heatmapDays.length; i += 7) {
      cols.push(analytics.heatmapDays.slice(i, i + 7));
    }
    return cols;
  }, [analytics.heatmapDays]);

  const totalActiveDaysAllTime = useMemo(
    () =>
      Object.values(store.dailyStats).filter(
        (d) => d.reviewsCount + d.newLearnedCount > 0
      ).length,
    [store.dailyStats]
  );

  const selectedStat = store.dailyStats[selectedDateKey] || null;
  const selectedTotal = selectedStat ? selectedStat.reviewsCount + selectedStat.newLearnedCount : 0;
  const selectedAcc =
    selectedStat && selectedStat.correctCount + selectedStat.wrongCount > 0
      ? Math.round(
          (selectedStat.correctCount / (selectedStat.correctCount + selectedStat.wrongCount)) * 100
        )
      : 0;

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const dailyGoal = store.settings.dailyReviewGoal;
  const todayDone = analytics.todayStat.reviewsCount + analytics.todayStat.newLearnedCount;
  const todayPct = Math.min(100, Math.round((todayDone / Math.max(1, dailyGoal)) * 100));

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="page-title">{t('attTitle')}</h1>
          <p className="page-subtitle">{t('attSub')}</p>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => onStartStudy(analytics.dueNowCount > 0 ? 'srs_due' : 'guided_new')}
        >
          {todayDone >= dailyGoal ? t('attCtaMore') : t('attCtaCheckin')}
        </button>
      </div>

      {/* Compact Attendance Summary Bar */}
      <div className="profile-stat-strip card" style={{ marginBottom: 18 }}>
        <div className="profile-stat-cell">
          <span className="profile-stat-label">
            <Flame size={14} color="var(--amber)" /> {t('attCurrentStreak')}
          </span>
          <strong className="profile-stat-num">{t('daysUnit', { n: analytics.currentStreak })}</strong>
        </div>
        <div className="profile-stat-cell">
          <span className="profile-stat-label">
            <Trophy size={14} color="var(--accent)" /> {t('attLongestStreak')}
          </span>
          <strong className="profile-stat-num">{t('daysUnit', { n: analytics.longestStreak })}</strong>
        </div>
        <div className="profile-stat-cell">
          <span className="profile-stat-label">
            <Calendar size={14} color="var(--jade)" /> {t('attMonthLabel', { m: viewMonth + 1, y: viewYear })}
          </span>
          <strong className="profile-stat-num">
            {calendarData.activeDaysInMonth} / {calendarData.daysInMonth}
          </strong>
        </div>
        <div className="profile-stat-cell">
          <span className="profile-stat-label">
            <Clock size={14} color="var(--indigo)" /> {t('attTotalDays')}
          </span>
          <strong className="profile-stat-num">{t('daysUnit', { n: totalActiveDaysAllTime })}</strong>
        </div>
      </div>

      {/* Main 2-Column: Monthly Attendance Calendar + Selected Day & 12-Week Grid */}
      <div className="two-col">
        {/* Monthly Calendar */}
        <div className="card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 14,
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                {t('attCalendarTitle', { m: viewMonth + 1, y: viewYear })}
              </h2>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                {t('turnsUnit', { n: calendarData.totalReviewsInMonth })} · {formatDuration(calendarData.totalSecondsInMonth, lang)}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={prevMonth} aria-label={t('prevPage')}>
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setViewYear(today.getFullYear());
                  setViewMonth(today.getMonth());
                  setSelectedDateKey(todayKey);
                }}
              >
                {t('attTodayBtn')}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={nextMonth} aria-label={t('nextPage')}>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="calendar-weekdays">
            {weekdays.map((w) => (
              <div key={w} className="calendar-weekday">
                {w}
              </div>
            ))}
          </div>

          <div className="calendar-grid">
            {calendarData.cells.map((cell, idx) => {
              if (!cell.dateKey || !cell.dayNum) {
                return <div key={`empty-${idx}`} className="calendar-cell empty" />;
              }
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedDateKey;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  className={`calendar-cell lvl-${cell.level} ${isToday ? 'today' : ''} ${
                    isSelected ? 'selected' : ''
                  }`}
                  onClick={() => setSelectedDateKey(cell.dateKey!)}
                >
                  <span className="calendar-day-num">{cell.dayNum}</span>
                  {cell.totalActions > 0 && (
                    <span className="calendar-day-count">{cell.totalActions}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Side: Selected Day Detail + Today's Goal + 12-Week Heatmap */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Today Progress Bar */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
              <strong style={{ fontSize: 14.5 }}>{t('todayProgress')}</strong>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>
                {todayDone} / {dailyGoal} ({todayPct}%)
              </span>
            </div>
            <div className="progress-track" style={{ height: 8 }}>
              <div
                className="progress-fill"
                style={{ width: `${todayPct}%`, background: todayPct >= 100 ? 'var(--jade)' : 'var(--accent)' }}
              />
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
              {t('attNewWriteLabel')}: {analytics.todayStat.newLearnedCount} / {analytics.todayStat.writingPractices}
            </div>
          </div>

          {/* Selected Date Details */}
          <div className="card">
            <h3 style={{ margin: '0 0 10px', fontSize: 14.5, fontWeight: 700 }}>
              {t('attDayDetailTitle', { date: selectedDateKey.split('-').reverse().join('/') })}
            </h3>
            {selectedTotal === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {t('attNoActivity')}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 13 }}>
                <div className="card-subtle" style={{ padding: '10px 12px' }}>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{t('attReviewsLabel')}</div>
                  <div style={{ fontSize: 17, fontWeight: 800 }}>{t('turnsUnit', { n: selectedTotal })}</div>
                </div>
                <div className="card-subtle" style={{ padding: '10px 12px' }}>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{t('attAccuracyLabel')}</div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--jade)' }}>{selectedAcc}%</div>
                </div>
                <div className="card-subtle" style={{ padding: '10px 12px' }}>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{t('attNewWriteLabel')}</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>
                    {selectedStat?.newLearnedCount || 0} / {selectedStat?.writingPractices || 0}
                  </div>
                </div>
                <div className="card-subtle" style={{ padding: '10px 12px' }}>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{t('attDurationLabel')}</div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>
                    {formatDuration(selectedStat?.studySeconds || 0, lang)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 12-Week Activity Grid */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <strong style={{ fontSize: 14 }}>{t('attHeatmapTitle')}</strong>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                <span>{t('attLess')}</span>
                {[0, 1, 2, 3, 4].map((lvl) => (
                  <span
                    key={lvl}
                    className={`heatmap-cell lvl-${lvl}`}
                    style={{ width: 11, height: 11, display: 'inline-block' }}
                  />
                ))}
                <span>{t('attMore')}</span>
              </div>
            </div>
            <div className="heatmap-grid">
              {heatmapCols.map((col, colIdx) => (
                <div key={colIdx} className="heatmap-col">
                  {col.map((day) => (
                    <button
                      key={day.date}
                      type="button"
                      className={`heatmap-cell lvl-${day.level}`}
                      style={{ border: 'none', padding: 0 }}
                      title={`${day.date}: ${t('turnsUnit', { n: day.count })}`}
                      onClick={() => setSelectedDateKey(day.date)}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Sessions History */}
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <PenTool size={16} color="var(--accent)" />
          <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 700 }}>{t('attSessionsTitle')}</h2>
        </div>

        {store.sessions.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)', padding: '12px 0' }}>
            {t('attNoSessions')}
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table" style={{ minWidth: 620 }}>
              <thead>
                <tr>
                  <th>{t('colTime')}</th>
                  <th>{t('colMode')}</th>
                  <th>{t('colCount')}</th>
                  <th>{t('colAccuracy')}</th>
                  <th>{t('colDuration')}</th>
                </tr>
              </thead>
              <tbody>
                {store.sessions.slice(0, 15).map((s) => {
                  const pct =
                    s.totalItems > 0 ? Math.round((s.correctCount / s.totalItems) * 100) : 0;
                  return (
                    <tr key={s.id}>
                      <td style={{ fontSize: 13 }}>
                        {new Date(s.startedAt).toLocaleString(locale, {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td>
                        <span className="pill status-review">{getStudyModeLabel(s.mode)}</span>
                      </td>
                      <td style={{ fontSize: 13, fontWeight: 600 }}>{t('charsUnit', { n: s.totalItems })}</td>
                      <td
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: pct >= 80 ? 'var(--jade)' : 'var(--amber)',
                        }}
                      >
                        {pct}% ({s.correctCount}/{s.totalItems})
                      </td>
                      <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        {formatDuration(s.durationSec, lang)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
