import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Filter,
  FolderPlus,
  GraduationCap,
  Keyboard,
  PenTool,
  Printer,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { ALL_KANJI, JLPT_LEVELS, KANJI_BY_LEVEL, RADICAL_DICT } from '../data';
import { getKanjiTopicInfo, matchesTopicFilter } from '../data/topicTaxonomy';
import { formatDueRelative, getOverallAccuracy, isWeakKanji } from '../engine/srs';
import { getEnglishMeaningById, useI18n } from '../i18n';
import { JlptLevel, KanjiItem } from '../types/kanji';
import { LearnerStore, StudyMode } from '../types/tracking';
import { openPrintableKanjiWorksheet } from '../utils/printWorksheet';
import { speakJapanese } from '../utils/speech';
import { CustomSelect, TopicGroupDropdown } from './CustomDropdown';
import { KanjiStrokeDiagram } from './KanjiStrokeDiagram';

interface KanjiExplorerViewProps {
  store: LearnerStore;
  initialLevel: JlptLevel | 'ALL';
  initialRadical?: string;
  initialQuery?: string;
  searchInputRef?: React.RefObject<HTMLInputElement>;
  onClearRadical?: () => void;
  onSelectKanji: (kanji: KanjiItem) => void;
  onStartStudy: (mode: StudyMode, opts?: { level?: JlptLevel; kanjiIds?: string[] }) => void;
  onOpenHandwriting: () => void;
  onCreateDeck: (name: string, kanjiIds?: string[]) => void;
  onDeleteDeck: (deckId: string) => void;
}

type StatusFilter = 'all' | 'new' | 'learning' | 'review' | 'mastered' | 'weak' | 'bookmarked';
type StrokeRange = 'all' | '1-4' | '5-8' | '9-12' | '13-16' | '17+';

const PAGE_SIZE = 60;

export const KanjiExplorerView: React.FC<KanjiExplorerViewProps> = ({
  store,
  initialLevel,
  initialRadical = '',
  initialQuery = '',
  searchInputRef,
  onClearRadical,
  onSelectKanji,
  onStartStudy,
  onOpenHandwriting,
  onCreateDeck,
  onDeleteDeck,
}) => {
  const { t, lang, locale, getKanjiMeaning } = useI18n();
  const [selectedLevel, setSelectedLevel] = useState<JlptLevel | 'ALL'>(initialLevel);
  const [selectedDeckId, setSelectedDeckId] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [selectedRadicals, setSelectedRadicals] = useState<string[]>(
    initialRadical ? [initialRadical] : []
  );
  const [strokeRange, setStrokeRange] = useState<StrokeRange>('all');
  const [exactStrokes, setExactStrokes] = useState<string>('');
  const [showRadicalDrawer, setShowRadicalDrawer] = useState<boolean>(false);
  const [radicalSearch, setRadicalSearch] = useState<string>('');
  const [query, setQuery] = useState<string>(initialQuery);
  const [showStrokeView, setShowStrokeView] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);

  // Create custom deck inline modal
  const [showNewDeck, setShowNewDeck] = useState(false);
  const [newDeckName, setNewDeckName] = useState('');
  const [seedDeckFromFiltered, setSeedDeckFromFiltered] = useState(false);

  useEffect(() => {
    setSelectedLevel(initialLevel);
    setSelectedDeckId('ALL');
    setPage(1);
  }, [initialLevel]);

  useEffect(() => {
    if (initialRadical) {
      setSelectedRadicals([initialRadical]);
      setSelectedLevel('ALL');
      setSelectedDeckId('ALL');
      setPage(1);
    }
  }, [initialRadical]);

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      setPage(1);
    }
  }, [initialQuery]);

  const customDecks = store.customDecks || [];
  const activeDeck = useMemo(
    () => customDecks.find((d) => d.id === selectedDeckId) || null,
    [customDecks, selectedDeckId]
  );

  // Dynamic counts for the grouped Topic dropdown based on current Level/Deck scope
  const topicCounts = useMemo(() => {
    const deckSet = activeDeck ? new Set(activeDeck.kanjiIds) : null;
    const scope = ALL_KANJI.filter((k) => {
      if (deckSet && !deckSet.has(k.id)) return false;
      if (!deckSet && selectedLevel !== 'ALL' && k.jlpt !== selectedLevel) return false;
      return true;
    });
    const groupCounts: Record<string, number> = {};
    const subCounts: Record<string, number> = {};
    for (const k of scope) {
      const info = getKanjiTopicInfo(k.id);
      groupCounts[info.groupId] = (groupCounts[info.groupId] || 0) + 1;
      subCounts[info.subId] = (subCounts[info.subId] || 0) + 1;
    }
    return { groupCounts, subCounts, total: scope.length };
  }, [activeDeck, selectedLevel]);

  // Multi-radical list filterable by Vietnamese name or radical symbol
  const visibleRadicals = useMemo(() => {
    const q = radicalSearch.trim().toLowerCase();
    if (!q) return RADICAL_DICT;
    return RADICAL_DICT.filter(
      (r) =>
        r.symbol.includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.meaning.toLowerCase().includes(q)
    );
  }, [radicalSearch]);

  const toggleRadical = (sym: string) => {
    setSelectedRadicals((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
    setSelectedLevel('ALL');
    setPage(1);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const deckSet = activeDeck ? new Set(activeDeck.kanjiIds) : null;
    const exactNum = exactStrokes.trim() ? Number(exactStrokes.trim()) : null;

    return ALL_KANJI.filter((k) => {
      if (deckSet && !deckSet.has(k.id)) return false;
      if (!deckSet && selectedLevel !== 'ALL' && k.jlpt !== selectedLevel) return false;
      if (!matchesTopicFilter(k.id, topicFilter)) return false;

      // Exact stroke count or range filter
      if (exactNum && Number.isFinite(exactNum) && exactNum > 0) {
        if (k.strokeCount !== exactNum) return false;
      } else if (strokeRange !== 'all') {
        if (strokeRange === '1-4' && k.strokeCount > 4) return false;
        if (strokeRange === '5-8' && (k.strokeCount < 5 || k.strokeCount > 8)) return false;
        if (strokeRange === '9-12' && (k.strokeCount < 9 || k.strokeCount > 12)) return false;
        if (strokeRange === '13-16' && (k.strokeCount < 13 || k.strokeCount > 16)) return false;
        if (strokeRange === '17+' && k.strokeCount < 17) return false;
      }

      // Multi-radical AND filter (e.g., 氵 + 由 -> 油!)
      if (selectedRadicals.length > 0) {
        const charRadSyms = new Set([k.char, ...k.radicals.map((r) => r.symbol)]);
        const hasAll = selectedRadicals.every((sym) => charRadSyms.has(sym));
        if (!hasAll) return false;
      }

      const p = store.progress[k.id];
      const st = p?.status || 'new';
      if (statusFilter === 'new' && st !== 'new') return false;
      if (statusFilter === 'learning' && st !== 'learning') return false;
      if (statusFilter === 'review' && st !== 'review') return false;
      if (statusFilter === 'mastered' && st !== 'mastered') return false;
      if (statusFilter === 'weak' && !isWeakKanji(p)) return false;
      if (statusFilter === 'bookmarked' && !p?.bookmarked) return false;

      if (q) {
        const hay = [
          k.char,
          k.hanViet,
          k.meaning,
          getEnglishMeaningById(k.id),
          k.topic,
          ...k.onyomi.map((r) => `${r.kana} ${r.romaji}`),
          ...k.kunyomi.map((r) => `${r.kana} ${r.romaji}`),
          ...k.vocab.map((v) => `${v.word} ${v.reading} ${v.meaning}`),
          ...k.radicals.map((r) => `${r.symbol} ${r.name}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    activeDeck,
    selectedLevel,
    statusFilter,
    topicFilter,
    selectedRadicals,
    strokeRange,
    exactStrokes,
    query,
    store.progress,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const levelCounts = useMemo(() => {
    const map: Record<string, { total: number; mastered: number }> = {
      ALL: { total: ALL_KANJI.length, mastered: 0 },
    };
    for (const lvl of JLPT_LEVELS) {
      const items = KANJI_BY_LEVEL[lvl];
      const m = items.filter((k) => store.progress[k.id]?.status === 'mastered').length;
      map[lvl] = { total: items.length, mastered: m };
      map.ALL.mastered += m;
    }
    return map;
  }, [store.progress]);

  const activeLevelForAction: JlptLevel =
    selectedLevel === 'ALL' ? store.settings.targetJlpt : selectedLevel;

  const handlePrintCurrent = () => {
    const title = activeDeck
      ? `Sổ tay: ${activeDeck.name}`
      : selectedLevel === 'ALL'
      ? `Tất cả (Trang ${safePage})`
      : `Khung JLPT ${selectedLevel} (Trang ${safePage})`;
    openPrintableKanjiWorksheet(pageItems.slice(0, 20), title);
  };

  const handleCreateDeckSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newDeckName.trim();
    if (!clean) return;
    const initIds = seedDeckFromFiltered ? pageItems.slice(0, 20).map((k) => k.id) : [];
    onCreateDeck(clean, initIds);
    setNewDeckName('');
    setSeedDeckFromFiltered(false);
    setShowNewDeck(false);
  };

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="page-title">
            {t('explorerTitle', { count: ALL_KANJI.length.toLocaleString(locale) })}
          </h1>
          <p className="page-subtitle">{t('explorerSub')}</p>
        </div>

        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          {activeDeck && activeDeck.kanjiIds.length > 0 ? (
            <>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onStartStudy('typing_recall', { kanjiIds: activeDeck.kanjiIds })}
              >
                <Keyboard size={14} /> {t('typeDeckBtn', { n: activeDeck.kanjiIds.length })}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onStartStudy('flashcard', { kanjiIds: activeDeck.kanjiIds })}
              >
                <GraduationCap size={14} /> {t('flashDeckBtn')}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onStartStudy('guided_new', { level: activeLevelForAction })}
            >
              <GraduationCap size={15} /> {t('learn5New', { level: activeLevelForAction })}
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handlePrintCurrent}
            disabled={pageItems.length === 0}
            title={t('printA4Btn')}
          >
            <Printer size={14} /> {t('printA4Btn')}
          </button>
        </div>
      </div>

      {/* JLPT Level Tabs + Custom Decks Bar */}
      <div className="filter-tabs" style={{ alignItems: 'center' }}>
        <button
          type="button"
          className={`tab-chip ${selectedDeckId === 'ALL' && selectedLevel === 'ALL' ? 'active' : ''}`}
          onClick={() => {
            setSelectedDeckId('ALL');
            setSelectedLevel('ALL');
            setPage(1);
          }}
        >
          {t('all')} ({levelCounts.ALL.total})
        </button>
        {JLPT_LEVELS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            className={`tab-chip ${selectedDeckId === 'ALL' && selectedLevel === lvl ? 'active' : ''}`}
            onClick={() => {
              setSelectedDeckId('ALL');
              setSelectedLevel(lvl);
              setPage(1);
            }}
          >
            <span>{lvl}</span>
            <span style={{ opacity: 0.78, fontSize: 12 }}>
              {levelCounts[lvl].mastered}/{levelCounts[lvl].total}
            </span>
          </button>
        ))}

        {/* Custom Decks Chips */}
        {customDecks.map((deck) => (
          <div key={deck.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
            <button
              type="button"
              className={`tab-chip ${selectedDeckId === deck.id ? 'active' : ''}`}
              onClick={() => {
                setSelectedDeckId(deck.id);
                setSelectedLevel('ALL');
                setPage(1);
              }}
            >
              <Bookmark size={12} />
              <span>{deck.name}</span>
              <span style={{ opacity: 0.78, fontSize: 11.5 }}>({deck.kanjiIds.length})</span>
            </button>
            {selectedDeckId === deck.id && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: 4, color: 'var(--danger)' }}
                title={t('clear')}
                onClick={() => {
                  onDeleteDeck(deck.id);
                  setSelectedDeckId('ALL');
                }}
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        ))}

        <button
          type="button"
          className="tab-chip"
          style={{ borderStyle: 'dashed', color: 'var(--accent)' }}
          onClick={() => setShowNewDeck((v) => !v)}
        >
          <FolderPlus size={14} /> {t('createDeckBtn')}
        </button>
      </div>

      {/* Inline Create Custom Deck Form */}
      {showNewDeck && (
        <form
          onSubmit={handleCreateDeckSubmit}
          className="card"
          style={{ marginBottom: 14, padding: '14px 16px', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}
        >
          <input
            className="input-box"
            style={{ flex: '1 1 220px' }}
            placeholder={t('deckNamePh')}
            value={newDeckName}
            onChange={(e) => setNewDeckName(e.target.value)}
            required
          />
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={seedDeckFromFiltered}
              onChange={(e) => setSeedDeckFromFiltered(e.target.checked)}
            />
            <span>{t('seedFromFiltered', { n: Math.min(20, pageItems.length) })}</span>
          </label>
          <button type="submit" className="btn btn-primary btn-sm">
            {t('createDeckBtn')}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowNewDeck(false)}>
            {t('cancel')}
          </button>
        </form>
      )}

      {/* Search + Handwriting + Multi-Radical + Filters Row */}
      <div className="search-row">
        <div style={{ position: 'relative', flex: '1 1 260px', display: 'flex', gap: 6 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              ref={searchInputRef}
              className="input-box"
              style={{ width: '100%', paddingLeft: 36, paddingRight: query ? 32 : 12 }}
              placeholder={t('explorerSearchPh')}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
            {query && (
              <button
                type="button"
                style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  padding: 4,
                }}
                onClick={() => setQuery('')}
                aria-label={t('clear')}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenHandwriting}
            title={t('drawSearch')}
          >
            <PenTool size={15} color="var(--accent)" /> {t('drawSearch')}
          </button>
        </div>

        <button
          type="button"
          className={`tab-chip ${showRadicalDrawer || selectedRadicals.length > 0 || strokeRange !== 'all' || exactStrokes ? 'active' : ''}`}
          onClick={() => setShowRadicalDrawer((v) => !v)}
        >
          <Filter size={14} />
          {t('radicalsAndStrokes')}
          {(selectedRadicals.length > 0 || strokeRange !== 'all' || exactStrokes) && (
            <span style={{ fontSize: 11, fontWeight: 800 }}>
              ({selectedRadicals.length + (strokeRange !== 'all' || exactStrokes ? 1 : 0)})
            </span>
          )}
        </button>

        <CustomSelect
          value={statusFilter}
          onChange={(v) => {
            setStatusFilter(v as StatusFilter);
            setPage(1);
          }}
          testId="status-filter-dropdown"
          ariaLabel={t('statusFilterAll')}
          minMenuWidth={220}
          options={[
            { value: 'all', label: t('statusFilterAll') },
            { value: 'new', label: t('statusNew') },
            { value: 'learning', label: t('statusLearning') },
            { value: 'review', label: t('statusReview') },
            { value: 'mastered', label: t('statusMasteredFull') },
            { value: 'weak', label: t('statusWeak') },
            { value: 'bookmarked', label: t('statusFilterBookmarked') },
          ]}
        />

        <TopicGroupDropdown
          value={topicFilter}
          onChange={(v) => {
            setTopicFilter(v);
            setPage(1);
          }}
          groupCounts={topicCounts.groupCounts}
          subCounts={topicCounts.subCounts}
          totalCount={topicCounts.total}
          testId="topic-group-dropdown"
        />

        <button
          type="button"
          className={`tab-chip ${showStrokeView ? 'active' : ''}`}
          onClick={() => setShowStrokeView((v) => !v)}
        >
          <PenTool size={14} /> {showStrokeView ? t('strokeViewOn') : t('strokeViewOff')}
        </button>
      </div>

      {/* Multi-Radical & Stroke Count Picker Drawer (Jisho-style!) */}
      {showRadicalDrawer && (
        <div className="card" style={{ marginBottom: 16, padding: '16px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 13.5 }}>{t('strokeCountLabel')}</strong>
              {(['all', '1-4', '5-8', '9-12', '13-16', '17+'] as StrokeRange[]).map((rng) => (
                <button
                  key={rng}
                  type="button"
                  className={`tab-chip ${!exactStrokes && strokeRange === rng ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => {
                    setExactStrokes('');
                    setStrokeRange(rng);
                    setPage(1);
                  }}
                >
                  {rng === 'all' ? t('all') : t('strokesUnit', { n: rng })}
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={30}
                className="input-box"
                style={{ width: 98, padding: '4px 9px', fontSize: 12.5 }}
                placeholder={t('exactStrokesPh')}
                value={exactStrokes}
                onChange={(e) => {
                  setExactStrokes(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSelectedRadicals([]);
                setStrokeRange('all');
                setExactStrokes('');
                onClearRadical?.();
              }}
            >
              {t('clearFilters')}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 13.5 }}>{t('multiRadicalHint')}</strong>
            <input
              className="input-box"
              style={{ width: 220, padding: '5px 10px', fontSize: 12.5 }}
              placeholder={t('radicalSearchPh')}
              value={radicalSearch}
              onChange={(e) => setRadicalSearch(e.target.value)}
            />
          </div>

          <div className="multi-radical-grid">
            {visibleRadicals.map((r) => {
              const active = selectedRadicals.includes(r.symbol);
              return (
                <button
                  key={r.id}
                  type="button"
                  className={`radical-pick-chip ${active ? 'active' : ''}`}
                  onClick={() => toggleRadical(r.symbol)}
                  title={`${r.name}: ${r.meaning}`}
                >
                  <span className="jp-serif" style={{ fontSize: 17, fontWeight: 700 }}>
                    {r.symbol}
                  </span>
                  <span style={{ fontSize: 10.5, opacity: active ? 0.92 : 0.72 }}>
                    {r.name.replace(/^Bộ\s+/i, '')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Multi-Radical Badges */}
      {selectedRadicals.length > 0 && (
        <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
            {t('activeRadicalsLabel')}
          </span>
          {selectedRadicals.map((sym) => (
            <button
              key={sym}
              type="button"
              className="pill status-review"
              style={{ border: 'none', fontSize: 13, padding: '4px 10px' }}
              onClick={() => toggleRadical(sym)}
            >
              <strong className="jp-serif" style={{ fontSize: 15 }}>{sym}</strong>
              <X size={12} />
            </button>
          ))}
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              setSelectedRadicals([]);
              onClearRadical?.();
            }}
          >
            {t('clearAll')}
          </button>
        </div>
      )}

      {/* Results & Pagination header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          marginBottom: 12,
          flexWrap: 'wrap',
          fontSize: 12.5,
          color: 'var(--text-muted)',
        }}
      >
        <span>
          {t('foundKanjiCount', {
            n: filtered.length.toLocaleString(locale),
            page: safePage,
            total: totalPages,
          })}
        </span>

        {totalPages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} /> {t('prevPage')}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              {t('nextPage')} <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>

      {pageItems.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text-secondary)' }}>
          <div>{t('noKanjiFound')}</div>
          {query.trim() && selectedLevel !== 'ALL' && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ marginTop: 12 }}
              onClick={() => {
                setSelectedLevel('ALL');
                setSelectedDeckId('ALL');
                setStatusFilter('all');
                setTopicFilter('ALL');
                setPage(1);
              }}
            >
              {t('searchAllKanjiBtn', {
                q: query.trim(),
                total: ALL_KANJI.length.toLocaleString(locale),
              })}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="kanji-grid">
            {pageItems.map((k) => {
              const p = store.progress[k.id];
              const st = p?.status || 'new';
              const weak = isWeakKanji(p);
              const acc = p ? getOverallAccuracy(p) : 0;
              const localizedMeaning = getKanjiMeaning(k);
              const cardHeadline =
                lang === 'vi'
                  ? k.hanViet
                  : lang === 'en'
                  ? localizedMeaning.split(',')[0]
                  : k.kunyomi[0]?.kana || k.onyomi[0]?.kana || k.char;

              return (
                <div
                  key={k.id}
                  className="kanji-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectKanji(k)}
                  onKeyDown={(e) => e.key === 'Enter' && onSelectKanji(k)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className={`pill pill-${k.jlpt.toLowerCase()}`} style={{ padding: '2px 7px', fontSize: 10.5 }}>
                      {k.jlpt}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      {p?.bookmarked && <Bookmark size={13} color="var(--accent)" fill="var(--accent)" />}
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {lang === 'en' && k.strokeCount === 1
                          ? '1 stroke'
                          : t('strokesUnit', { n: k.strokeCount })}
                      </span>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ border: 'none', padding: 3, borderRadius: 6 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          speakJapanese(k.vocab[0]?.word || k.char);
                        }}
                        title={t('listen')}
                      >
                        <Volume2 size={13} />
                      </button>
                    </div>
                  </div>

                  {showStrokeView ? (
                    <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 2px' }}>
                      <KanjiStrokeDiagram kanjiId={k.id} size={94} showNumbers />
                    </div>
                  ) : (
                    <div className="kanji-card-char">{k.char}</div>
                  )}
                  <div className="kanji-card-hv">{cardHeadline}</div>
                  <div className="kanji-card-meaning">
                    {lang === 'en' && localizedMeaning === cardHeadline
                      ? k.vocab[0]?.word || '\u00A0'
                      : localizedMeaning}
                  </div>

                  <div
                    className="jp-sans"
                    style={{
                      fontSize: 11.5,
                      color: 'var(--text-muted)',
                      textAlign: 'center',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      marginTop: 2,
                    }}
                  >
                    {k.onyomi[0]?.kana ? `On: ${k.onyomi[0].kana}` : ''}
                    {k.onyomi[0]?.kana && k.kunyomi[0]?.kana ? ' · ' : ''}
                    {k.kunyomi[0]?.kana ? `Kun: ${k.kunyomi[0].kana}` : ''}
                  </div>

                  <div
                    style={{
                      marginTop: 'auto',
                      paddingTop: 8,
                      borderTop: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 11,
                    }}
                  >
                    <span
                      className={`pill ${
                        weak
                          ? 'status-weak'
                          : st === 'mastered'
                          ? 'status-mastered'
                          : st === 'review'
                          ? 'status-review'
                          : st === 'learning'
                          ? 'status-learning'
                          : 'status-new'
                      }`}
                      style={{ padding: '2px 7px', fontSize: 10.5 }}
                    >
                      {weak
                        ? `${t('statusWeak')} (${acc}%)`
                        : st === 'mastered'
                        ? `${t('statusMastered')} ✓`
                        : st === 'review'
                        ? `${t('statusReview')} (${acc}%)`
                        : st === 'learning'
                        ? t('statusLearning')
                        : t('statusNew')}
                    </span>
                    <span style={{ color: 'var(--text-muted)', fontSize: 10.5 }}>
                      {p && st !== 'new' ? formatDueRelative(p.dueAt, Date.now(), lang) : k.radicals[0]?.symbol}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 22 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={safePage <= 1}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <ChevronLeft size={15} /> {t('prevPageLong')}
              </button>
              <span style={{ fontSize: 13, fontWeight: 700 }}>
                {t('pageOf', { page: safePage, total: totalPages })}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={safePage >= totalPages}
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                {t('nextPageLong')} <ChevronRight size={15} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
