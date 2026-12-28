import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Layers,
  ShieldAlert,
  Stethoscope,
  Target,
  TrendingUp,
} from 'lucide-react';
import { KANJI_BY_ID } from '../data';
import { getMistakeLabel, LearnerAnalytics } from '../engine/analytics';
import { useI18n } from '../i18n';
import { JlptLevel, KanjiItem } from '../types/kanji';
import { LearnerStore, StudyMode } from '../types/tracking';

interface AnalyticsViewProps {
  store: LearnerStore;
  analytics: LearnerAnalytics;
  onSelectKanji: (kanji: KanjiItem) => void;
  onStartStudy: (mode: StudyMode, opts?: { level?: JlptLevel; kanjiIds?: string[] }) => void;
  onLoadDemo: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  store,
  analytics,
  onSelectKanji,
  onStartStudy,
  onLoadDemo,
}) => {
  const { t, lang, locale, getKanjiMeaning, getStudyModeLabel } = useI18n();

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="page-title">{t('anaTitle')}</h1>
          <p className="page-subtitle">{t('anaSub')}</p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {analytics.weakKanjiList.length > 0 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onStartStudy('weakness_clinic')}
            >
              <Stethoscope size={16} /> {t('mode4Btn')}
            </button>
          )}
          {analytics.learnedCount === 0 && (
            <button type="button" className="btn btn-secondary" onClick={onLoadDemo}>
              <TrendingUp size={15} /> {t('loadDemoBtn')}
            </button>
          )}
        </div>
      </div>

      {/* Strengths vs Weaknesses side-by-side */}
      <div className="equal-two-col">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Award size={20} color="var(--jade)" />
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>
              {lang === 'en' ? 'Your Strengths' : lang === 'ja' ? 'あなたの強み' : 'Điểm mạnh cần phát huy'}
            </h2>
          </div>
          {analytics.strengths.length === 0 ? (
            <div className="card-subtle" style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
              {t('emptyProgressMsg')}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {analytics.strengths.map((s) => (
                <div key={s.id} className="insight-item strength">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 14 }}>{s.title}</strong>
                    {s.metric && <span className="pill status-mastered">{s.metric}</span>}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{s.detail}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <ShieldAlert size={20} color="var(--danger)" />
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>
              {lang === 'en' ? 'Weaknesses & Mistakes to Fix' : lang === 'ja' ? '弱点・改善ポイント' : 'Điểm yếu & Lỗi sai cần khắc phục'}
            </h2>
          </div>
          {analytics.weaknesses.length === 0 ? (
            <div className="card-subtle" style={{ color: 'var(--text-secondary)', fontSize: 13.5 }}>
              {analytics.learnedCount === 0
                ? t('emptyProgressMsg')
                : lang === 'en'
                ? 'No major weaknesses detected right now — great consistency!'
                : lang === 'ja'
                ? '現在目立つ弱点はありません。順調です！'
                : 'Hiện chưa ghi nhận điểm yếu nào đáng kể — phong độ của bạn rất ổn định!'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {analytics.weaknesses.map((w) => (
                <div key={w.id} className="insight-item weakness">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 14 }}>{w.title}</strong>
                    {w.metric && <span className="pill status-weak">{w.metric}</span>}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{w.detail}</div>
                  {w.actionLabel && w.actionType && w.actionType !== 'open_kanji' && (
                    <div style={{ marginTop: 4 }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() =>
                          onStartStudy(w.actionType as StudyMode, {
                            kanjiIds: w.targetKanjiIds,
                            level: w.targetLevel,
                          })
                        }
                      >
                        {w.actionLabel} <ArrowRight size={13} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Action Plan */}
      {analytics.actionPlan.length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Target size={19} color="var(--indigo)" />
            <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>
              {lang === 'en' ? 'Personalized Study Action Plan' : lang === 'ja' ? 'おすすめの学習アクション' : 'Kế hoạch khắc phục & phát triển cá nhân hóa'}
            </h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
            {analytics.actionPlan.map((step) => (
              <div key={step.id} className="insight-item plan">
                <strong style={{ fontSize: 13.5 }}>{step.title}</strong>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', flex: 1 }}>{step.detail}</div>
                {step.actionLabel && step.actionType && step.actionType !== 'open_kanji' && (
                  <button
                    type="button"
                    className="btn btn-sm btn-indigo"
                    style={{ alignSelf: 'flex-start', marginTop: 6 }}
                    onClick={() =>
                      onStartStudy(step.actionType as StudyMode, {
                        level: step.targetLevel,
                        kanjiIds: step.targetKanjiIds,
                      })
                    }
                  >
                    {step.actionLabel}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5 Skill Axes + Error Category Breakdown */}
      <div className="equal-two-col">
        <div className="card">
          <h3 style={{ margin: '0 0 14px', fontSize: 15.5, fontWeight: 800 }}>
            {lang === 'en' ? '5 Kanji Skill Dimensions' : lang === 'ja' ? '5つの漢字スキル指標' : 'Bản đồ 5 trục năng lực Hán tự'}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {analytics.skillAxes.map((axis) => {
              const color =
                axis.attempts === 0
                  ? 'var(--text-muted)'
                  : axis.accuracy >= 82
                  ? 'var(--jade)'
                  : axis.accuracy >= 65
                  ? 'var(--amber)'
                  : 'var(--danger)';
              return (
                <div key={axis.key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 5 }}>
                    <span style={{ fontWeight: 700 }}>{axis.label}</span>
                    <span style={{ fontWeight: 700, color }}>
                      {axis.attempts > 0 ? `${axis.accuracy}% (${axis.correct}/${axis.attempts})` : t('notTested')}
                    </span>
                  </div>
                  <div className="progress-track" style={{ height: 10 }}>
                    <div
                      style={{
                        width: `${axis.accuracy}%`,
                        background: color,
                        borderRadius: 999,
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <h3 style={{ margin: '0 0 14px', fontSize: 15.5, fontWeight: 800 }}>
            {lang === 'en'
              ? `Mistake Breakdown (${analytics.totalMistakes})`
              : lang === 'ja'
              ? `ミスの分類 (${analytics.totalMistakes}件)`
              : `Phân loại nguyên nhân lỗi sai (${analytics.totalMistakes} lỗi)`}
          </h3>
          {analytics.totalMistakes === 0 ? (
            <div className="card-subtle" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {t('emptyProgressMsg')}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {analytics.mistakeBreakdown.map((item) => {
                const meta = getMistakeLabel(item.category, lang);
                return (
                  <div key={item.category}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
                      <span style={{ fontWeight: 700 }}>{meta.label}</span>
                      <span style={{ fontWeight: 700, color: meta.color }}>
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="progress-track" style={{ height: 8 }}>
                      <div style={{ width: `${item.pct}%`, background: meta.color, borderRadius: 999 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Confused Pairs Side-by-Side Comparison */}
      {analytics.confusedPairs.length > 0 && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Layers size={18} color="var(--violet)" />
            <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 800 }}>
              {lang === 'en' ? 'Frequently Confused Pairs' : lang === 'ja' ? '間違いやすい漢字ペア' : 'Cặp chữ bạn hay nhìn nhầm — So sánh bộ thủ trực tiếp'}
            </h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
            {analytics.confusedPairs.map((pair, idx) => {
              const kA = KANJI_BY_ID[pair.kanjiA];
              const kB = KANJI_BY_ID[pair.kanjiB];
              return (
                <div key={idx} className="card-subtle" style={{ padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span className="pill status-weak">×{pair.count}</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() =>
                        onStartStudy('weakness_clinic', { kanjiIds: [pair.kanjiA, pair.kanjiB] })
                      }
                    >
                      {t('mode4Btn')}
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 10, alignItems: 'center' }}>
                    {[kA, kB].map((item, i) => (
                      <React.Fragment key={i}>
                        {i === 1 && <span style={{ fontWeight: 800, color: 'var(--text-muted)' }}>↔</span>}
                        {item ? (
                          <button
                            type="button"
                            onClick={() => onSelectKanji(item)}
                            style={{
                              background: 'var(--surface)',
                              border: '1px solid var(--border)',
                              borderRadius: 10,
                              padding: 10,
                              textAlign: 'center',
                            }}
                          >
                            <div className="jp-serif" style={{ fontSize: 32, fontWeight: 800 }}>
                              {item.char}
                            </div>
                            {lang === 'vi' && (
                              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent)' }}>{item.hanViet}</div>
                            )}
                            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{getKanjiMeaning(item)}</div>
                            <div style={{ fontSize: 11, color: 'var(--indigo)', marginTop: 4 }}>
                              {item.radicals.map((r) => r.symbol).join(' + ')}
                            </div>
                          </button>
                        ) : (
                          <div style={{ textAlign: 'center', fontSize: 28 }}>{i === 0 ? pair.kanjiA : pair.kanjiB}</div>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Leech Kanji + Recent Mistake Log */}
      <div className="equal-two-col">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 800 }}>
              {lang === 'en'
                ? `Priority Leech Kanji (${analytics.weakKanjiList.length})`
                : lang === 'ja'
                ? `要復習の苦手な漢字 (${analytics.weakKanjiList.length})`
                : `Danh sách chữ "cứng đầu" cần ưu tiên (${analytics.weakKanjiList.length})`}
            </h3>
          </div>
          {analytics.weakKanjiList.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>—</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {analytics.weakKanjiList.slice(0, 8).map(({ kanji, progress, accuracy, mistakeCount }) => (
                <button
                  key={kanji.id}
                  type="button"
                  onClick={() => onSelectKanji(kanji)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="jp-serif" style={{ fontSize: 26, fontWeight: 800 }}>
                      {kanji.char}
                    </span>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                        {lang === 'vi' ? `${kanji.hanViet} — ` : ''}{getKanjiMeaning(kanji)}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {kanji.jlpt} • Lapses: {progress.lapses} • Errors: {mistakeCount}
                      </div>
                    </div>
                  </div>
                  <span className="pill status-weak">{accuracy}%</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 15.5, fontWeight: 800 }}>
            {lang === 'en' ? 'Recent Mistake Log' : lang === 'ja' ? '最近のミス履歴' : 'Nhật ký lỗi sai gần đây'}
          </h3>
          {store.mistakes.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>—</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
              {store.mistakes.slice(0, 12).map((m) => {
                const meta = getMistakeLabel(m.category, lang);
                const k = KANJI_BY_ID[m.kanjiId];
                return (
                  <div
                    key={m.id}
                    className="card-subtle"
                    style={{ padding: '10px 12px', display: 'flex', gap: 10, alignItems: 'flex-start' }}
                  >
                    <button
                      type="button"
                      className="jp-serif"
                      onClick={() => k && onSelectKanji(k)}
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 9,
                        border: '1px solid var(--border-strong)',
                        background: 'var(--surface)',
                        fontSize: 22,
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      {m.kanjiId}
                    </button>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                        <span
                          className="pill"
                          style={{ background: `${meta.color}1c`, color: meta.color, fontSize: 10.5, padding: '1px 7px' }}
                        >
                          <AlertTriangle size={11} /> {meta.short}
                        </span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Clock size={11} /> {new Date(m.timestamp).toLocaleDateString(locale)}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, marginTop: 4 }}>{m.detail}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Session History */}
      {store.sessions.length > 0 && (
        <div className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 15.5, fontWeight: 800 }}>
            {t('attSessionsTitle')} ({store.sessions.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {store.sessions.slice(0, 6).map((s) => {
              const acc = s.totalItems > 0 ? Math.round((s.correctCount / s.totalItems) * 100) : 0;
              return (
                <div
                  key={s.id}
                  className="card-subtle"
                  style={{
                    padding: '10px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                  }}
                >
                  <div>
                    <strong style={{ fontSize: 13.5 }}>{getStudyModeLabel(s.mode)}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {new Date(s.finishedAt).toLocaleString(locale)} • {Math.max(1, Math.round(s.durationSec / 60))}m •{' '}
                      {s.kanjiIds.slice(0, 8).join(' ')}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span className={`pill ${acc >= 80 ? 'status-mastered' : acc >= 60 ? 'status-learning' : 'status-weak'}`}>
                      <CheckCircle2 size={12} /> {s.correctCount}/{s.totalItems} ({acc}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
