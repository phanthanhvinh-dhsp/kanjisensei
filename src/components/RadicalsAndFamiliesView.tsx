import React, { useMemo, useState } from 'react';
import { Layers, Puzzle, Search, Sparkles } from 'lucide-react';
import {
  ALL_KANJI,
  JLPT_LEVELS,
  KANJI_BY_ID,
  RADICAL_DICT,
  SIMILAR_KANJI_GROUPS,
} from '../data';
import { getEnglishMeaningById, useI18n } from '../i18n';
import { JlptLevel, KanjiItem } from '../types/kanji';
import { LearnerStore, StudyMode } from '../types/tracking';
import { CustomSelect } from './CustomDropdown';

interface RadicalsAndFamiliesViewProps {
  store: LearnerStore;
  onSelectKanji: (kanji: KanjiItem) => void;
  onFilterByRadical: (radicalSymbol: string) => void;
  onStartStudy: (mode: StudyMode, opts?: { level?: JlptLevel; kanjiIds?: string[] }) => void;
}

export const RadicalsAndFamiliesView: React.FC<RadicalsAndFamiliesViewProps> = ({
  store,
  onSelectKanji,
  onFilterByRadical,
  onStartStudy,
}) => {
  const { t, lang, getKanjiMeaning } = useI18n();
  const [subTab, setSubTab] = useState<'families' | 'radicals'>('families');
  const [partFilter, setPartFilter] = useState<'ALL' | '0' | '1' | '2'>('ALL');
  const [levelFilter, setLevelFilter] = useState<JlptLevel | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [pageSize, setPageSize] = useState(36);

  // Count how many Kanji contain each radical symbol
  const radicalCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const k of ALL_KANJI) {
      const seen = new Set<string>();
      for (const r of k.radicals) {
        if (!seen.has(r.symbol)) {
          seen.add(r.symbol);
          counts[r.symbol] = (counts[r.symbol] || 0) + 1;
        }
      }
    }
    return counts;
  }, []);

  const filteredRadicals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RADICAL_DICT.filter((r) => {
      if (!q) return true;
      return `${r.symbol} ${r.name} ${r.meaning}`.toLowerCase().includes(q);
    });
  }, [query]);

  const filteredFamilies = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SIMILAR_KANJI_GROUPS.filter((g) => {
      if (partFilter !== 'ALL' && String(g.part) !== partFilter) return false;
      if (levelFilter !== 'ALL' && !g.levels.includes(levelFilter)) return false;
      if (q) {
        const hay = [
          g.title,
          g.note,
          ...g.chars.map((c) => {
            const k = KANJI_BY_ID[c];
            return k ? `${c} ${k.hanViet} ${k.meaning} ${getEnglishMeaningById(c)}` : c;
          }),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [partFilter, levelFilter, query]);

  const visibleFamilies = filteredFamilies.slice(0, pageSize);

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="page-title">{t('radTitle')}</h1>
          <p className="page-subtitle">{t('radSub')}</p>
        </div>
      </div>

      {/* Sub-tab Switcher */}
      <div className="filter-tabs" style={{ marginBottom: 16 }}>
        <button
          type="button"
          className={`tab-chip ${subTab === 'families' ? 'active' : ''}`}
          onClick={() => {
            setSubTab('families');
            setQuery('');
            setPageSize(36);
          }}
        >
          <Layers size={15} /> {t('radTab505')}
        </button>
        <button
          type="button"
          className={`tab-chip ${subTab === 'radicals' ? 'active' : ''}`}
          onClick={() => {
            setSubTab('radicals');
            setQuery('');
          }}
        >
          <Puzzle size={15} /> {t('radTab175')}
        </button>
      </div>

      {subTab === 'radicals' ? (
        <div>
          <div className="search-row">
            <div style={{ position: 'relative', flex: '1 1 280px' }}>
              <Search
                size={16}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                className="input-box"
                style={{ width: '100%', paddingLeft: 36 }}
                placeholder={t('radicalSearchPh')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              <strong>{filteredRadicals.length}</strong> / {RADICAL_DICT.length}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(156px, 1fr))',
              gap: 11,
            }}
          >
            {filteredRadicals.map((rad) => {
              const cnt = radicalCounts[rad.symbol] || 0;
              return (
                <button
                  key={rad.id}
                  type="button"
                  className="kanji-card"
                  style={{ alignItems: 'center', textAlign: 'center', padding: '14px 10px' }}
                  onClick={() => onFilterByRadical(rad.symbol)}
                >
                  <div style={{ fontSize: 10.5, color: 'var(--text-muted)', alignSelf: 'flex-end' }}>#{rad.id}</div>
                  <div className="jp-serif" style={{ fontSize: 38, fontWeight: 700, color: 'var(--accent)', lineHeight: 1.1 }}>
                    {rad.symbol}
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, marginTop: 4 }}>{rad.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{rad.meaning}</div>
                  <span className="pill status-new" style={{ marginTop: 6, fontSize: 10.5 }}>
                    {cnt > 0 ? t('charsUnit', { n: cnt }) : 'Radical'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div>
          {/* Filters for Similar Kanji Families */}
          <div className="search-row">
            <div style={{ position: 'relative', flex: '1 1 260px' }}>
              <Search
                size={16}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
              <input
                className="input-box"
                style={{ width: '100%', paddingLeft: 36 }}
                placeholder={t('explorerSearchPh')}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPageSize(36);
                }}
              />
            </div>

            <CustomSelect
              value={partFilter}
              onChange={(v) => {
                setPartFilter(v as 'ALL' | '0' | '1' | '2');
                setPageSize(36);
              }}
              minMenuWidth={250}
              options={[
                {
                  value: 'ALL',
                  label:
                    lang === 'en'
                      ? `All Volumes (${SIMILAR_KANJI_GROUPS.length} groups)`
                      : lang === 'ja'
                      ? `全巻 (${SIMILAR_KANJI_GROUPS.length}グループ)`
                      : `Nguồn: Trọn bộ Tập 1–3 (${SIMILAR_KANJI_GROUPS.length} nhóm)`,
                },
                {
                  value: '0',
                  label:
                    lang === 'en'
                      ? 'Vol. 1: Core 300 Kanji'
                      : lang === 'ja'
                      ? '第1巻: 基本300漢字'
                      : 'Tập 1: 300 chữ Kanji cơ bản',
                },
                {
                  value: '1',
                  label:
                    lang === 'en'
                      ? 'Vol. 2: Similar Kanji (Part 1)'
                      : lang === 'ja'
                      ? '第2巻: 類似漢字 (前編)'
                      : 'Tập 2: Kanji giống nhau (Phần 1)',
                },
                {
                  value: '2',
                  label:
                    lang === 'en'
                      ? 'Vol. 3: Similar Kanji (Part 2)'
                      : lang === 'ja'
                      ? '第3巻: 類似漢字 (後編)'
                      : 'Tập 3: Kanji giống nhau (Phần 2)',
                },
              ]}
            />

            <CustomSelect
              value={levelFilter}
              align="right"
              onChange={(v) => {
                setLevelFilter(v as JlptLevel | 'ALL');
                setPageSize(36);
              }}
              minMenuWidth={180}
              options={[
                { value: 'ALL', label: t('allLevelsChip') },
                ...JLPT_LEVELS.map((l) => ({
                  value: l,
                  label: t('levelChip', { level: l }),
                })),
              ]}
            />
          </div>

          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 14 }}>
            <strong>{filteredFamilies.length}</strong> {lang === 'en' ? 'phonetic & radical groups' : lang === 'ja' ? 'グループ' : 'nhóm Đồng bộ – Đồng âm'}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {visibleFamilies.map((group) => {
              const volPrefix = lang === 'en' ? 'Vol.' : lang === 'ja' ? '巻' : 'Tập ';
              const pagePrefix = lang === 'en' ? 'p.' : lang === 'ja' ? 'p.' : 'tr.';
              const partLabel = `${volPrefix}${group.part + 1} • ${pagePrefix}${group.page}`;
              return (
                <div key={group.id} className="card" style={{ padding: '16px 18px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      marginBottom: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="pill status-new">{partLabel}</span>
                      <strong style={{ fontSize: 14 }}>{group.title}</strong>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {group.levels.map((l) => (
                          <span key={l} className={`pill pill-${l.toLowerCase()}`} style={{ padding: '1px 7px', fontSize: 10.5 }}>
                            {l}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => onStartStudy('weakness_clinic', { kanjiIds: group.chars })}
                    >
                      <Sparkles size={13} color="var(--accent)" />{' '}
                      {lang === 'en' ? 'Practice this group' : lang === 'ja' ? 'このグループを練習' : 'Luyện phân biệt nhóm này'}
                    </button>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(136px, 1fr))',
                      gap: 9,
                    }}
                  >
                    {group.chars.map((ch) => {
                      const item = KANJI_BY_ID[ch];
                      const p = store.progress[ch];
                      const st = p?.status || 'new';
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => item && onSelectKanji(item)}
                          style={{
                            background: 'var(--bg-subtle)',
                            border: '1px solid var(--border)',
                            borderRadius: 11,
                            padding: '10px 9px',
                            textAlign: 'center',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 2,
                            transition: 'border-color 0.14s',
                          }}
                        >
                          <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
                            {item && (
                              <span
                                className={`pill pill-${item.jlpt.toLowerCase()}`}
                                style={{ padding: '1px 6px', fontSize: 10 }}
                              >
                                {item.jlpt}
                              </span>
                            )}
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: 99,
                                background:
                                  st === 'mastered'
                                    ? 'var(--jade)'
                                    : st === 'review'
                                    ? 'var(--indigo)'
                                    : st === 'learning'
                                    ? 'var(--amber)'
                                    : 'var(--border-strong)',
                              }}
                              title={st}
                            />
                          </div>
                          <div className="jp-serif" style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.15 }}>
                            {ch}
                          </div>
                          {lang === 'vi' && (
                            <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--accent)' }}>
                              {item?.hanViet || ''}
                            </div>
                          )}
                          <div
                            style={{
                              fontSize: 11.5,
                              color: 'var(--text-secondary)',
                              display: '-webkit-box',
                              WebkitLineClamp: 1,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                            }}
                          >
                            {item ? getKanjiMeaning(item) : ''}
                          </div>
                          {item?.onyomi[0]?.kana && (
                            <div className="jp-sans" style={{ fontSize: 10.5, color: 'var(--indigo)' }}>
                              {item.onyomi[0].kana}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {group.note && (
                    <div
                      style={{
                        marginTop: 10,
                        padding: '8px 12px',
                        borderRadius: 9,
                        background: 'var(--amber-soft)',
                        fontSize: 12.5,
                        color: 'var(--text)',
                      }}
                    >
                      <strong>{lang === 'en' ? 'Note:' : lang === 'ja' ? 'メモ:' : 'Ghi chú sách:'}</strong> {group.note}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {filteredFamilies.length > visibleFamilies.length && (
            <div style={{ textAlign: 'center', marginTop: 18 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPageSize((s) => s + 36)}
              >
                {lang === 'en'
                  ? `Load more (${visibleFamilies.length} / ${filteredFamilies.length})`
                  : lang === 'ja'
                  ? `さらに表示 (${visibleFamilies.length} / ${filteredFamilies.length})`
                  : `Xem thêm nhóm (${visibleFamilies.length} / ${filteredFamilies.length})`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
