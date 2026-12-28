import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  FolderPlus,
  Layers,
  Lightbulb,
  Puzzle,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { KANJI_BY_ID, SIMILAR_GROUP_BY_ID } from '../data';
import { formatDueRelative, getOverallAccuracy } from '../engine/srs';
import { useI18n } from '../i18n';
import { KanjiItem } from '../types/kanji';
import { CustomKanjiDeck, KanjiProgress, ReviewRating } from '../types/tracking';
import { speakJapanese } from '../utils/speech';
import { StrokeOrderStudio } from './StrokeOrderStudio';

interface KanjiDetailModalProps {
  kanji: KanjiItem;
  progress?: KanjiProgress;
  customDecks?: CustomKanjiDeck[];
  onClose: () => void;
  onSelectOtherKanji: (kanjiId: string) => void;
  onToggleBookmark: (kanjiId: string) => void;
  onToggleInDeck?: (deckId: string, kanjiId: string) => void;
  onCreateDeckWithKanji?: (name: string, kanjiId: string) => void;
  onUpdateNote: (kanjiId: string, note: string) => void;
  onQuickLogPractice: (kanjiId: string, rating: ReviewRating, isWriting: boolean, mistakes?: number) => void;
}

const STATUS_LABELS: Record<string, { text: string; cls: string }> = {
  new: { text: 'Chưa học', cls: 'status-new' },
  learning: { text: 'Đang học', cls: 'status-learning' },
  review: { text: 'Đang củng cố', cls: 'status-review' },
  mastered: { text: 'Đã thuộc bền vững', cls: 'status-mastered' },
};

export const KanjiDetailModal: React.FC<KanjiDetailModalProps> = ({
  kanji,
  progress,
  customDecks = [],
  onClose,
  onSelectOtherKanji,
  onToggleBookmark,
  onToggleInDeck,
  onCreateDeckWithKanji,
  onUpdateNote,
  onQuickLogPractice,
}) => {
  const { t, lang, getKanjiMeaning } = useI18n();
  const [noteDraft, setNoteDraft] = useState(progress?.userNote || '');
  const [savedNotice, setSavedNotice] = useState(false);
  const [showDeckMenu, setShowDeckMenu] = useState(false);
  const [quickDeckName, setQuickDeckName] = useState('');

  useEffect(() => {
    setNoteDraft(progress?.userNote || '');
    setSavedNotice(false);
    setShowDeckMenu(false);
  }, [kanji.id, progress?.userNote]);

  const status = progress?.status || 'new';
  const statusLabel =
    status === 'mastered'
      ? t('statusMasteredFull')
      : status === 'review'
      ? t('statusReview')
      : status === 'learning'
      ? t('statusLearning')
      : t('statusNew');
  const statusCls = STATUS_LABELS[status]?.cls || 'status-new';
  const accuracy = progress ? getOverallAccuracy(progress) : 0;

  const primaryFamily = (kanji.similarGroupIds || [])
    .map((gid) => SIMILAR_GROUP_BY_ID[gid])
    .find((g) => g && g.part !== 0) || (kanji.similarGroupIds || []).map((gid) => SIMILAR_GROUP_BY_ID[gid])[0];

  const handleSaveNote = () => {
    onUpdateNote(kanji.id, noteDraft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div
              className="jp-serif"
              style={{
                width: 54,
                height: 54,
                borderRadius: 14,
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-strong)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 34,
                fontWeight: 800,
              }}
            >
              {kanji.char}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 19, fontWeight: 800, color: 'var(--accent)', letterSpacing: '0.04em' }}>
                  {lang === 'vi' ? kanji.hanViet : kanji.onyomi[0]?.kana || kanji.kunyomi[0]?.kana || kanji.hanViet}
                </span>
                <span className={`pill pill-${kanji.jlpt.toLowerCase()}`}>{kanji.jlpt}</span>
                <span className={`pill ${statusCls}`}>{statusLabel}</span>
                <span className="pill status-new">{t('strokesUnit', { n: kanji.strokeCount })}</span>
                {kanji.freq && (
                  <span className="pill status-new">Top #{kanji.freq}</span>
                )}
              </div>
              <div style={{ fontSize: 14.5, fontWeight: 600, marginTop: 2 }}>{getKanjiMeaning(kanji)}</div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, position: 'relative' }}>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              onClick={() => speakJapanese(kanji.vocab[0]?.word || kanji.char)}
            >
              <Volume2 size={15} /> {t('listen')}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${progress?.bookmarked ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => onToggleBookmark(kanji.id)}
            >
              <Bookmark size={15} /> {progress?.bookmarked ? t('bookmarked') : t('bookmark')}
            </button>
            {onToggleInDeck && (
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => setShowDeckMenu((v) => !v)}
                >
                  <FolderPlus size={15} /> {t('deckBtn')}
                </button>
                {showDeckMenu && (
                  <div className="deck-popover" onClick={(e) => e.stopPropagation()}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                      {t('saveToDeckTitle', { ch: kanji.char })}
                    </div>
                    {customDecks.length === 0 ? (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                        {t('noDeckYet')}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8, maxHeight: 160, overflowY: 'auto' }}>
                        {customDecks.map((deck) => {
                          const inside = deck.kanjiIds.includes(kanji.id);
                          return (
                            <button
                              key={deck.id}
                              type="button"
                              className="deck-popover-item"
                              onClick={() => onToggleInDeck(deck.id, kanji.id)}
                            >
                              <span>{deck.name} ({deck.kanjiIds.length})</span>
                              {inside && <Check size={14} color="var(--jade)" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {onCreateDeckWithKanji && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!quickDeckName.trim()) return;
                          onCreateDeckWithKanji(quickDeckName.trim(), kanji.id);
                          setQuickDeckName('');
                        }}
                        style={{ display: 'flex', gap: 5 }}
                      >
                        <input
                          className="input-box"
                          style={{ flex: 1, padding: '5px 8px', fontSize: 12 }}
                          placeholder={t('newDeckPh')}
                          value={quickDeckName}
                          onChange={(e) => setQuickDeckName(e.target.value)}
                        />
                        <button type="submit" className="btn btn-primary btn-sm" style={{ padding: '5px 9px' }}>
                          {t('addBtn')}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            )}
            <button type="button" className="btn btn-sm btn-ghost" onClick={onClose} aria-label={t('close')}>
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="modal-body">
          {/* Left Column: Interactive Stroke Order Studio */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card">
              <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 10, display: 'flex', justifyContent: 'space-between' }}>
                <span>{t('strokeTitle', { n: kanji.strokeCount })}</span>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>KanjiVG 2026</span>
              </div>
              <StrokeOrderStudio
                kanjiId={kanji.id}
                onPracticeComplete={({ passedAll, mistakes }) => {
                  onQuickLogPractice(kanji.id, passedAll ? 3 : 2, true, mistakes);
                }}
              />
            </div>

            {/* Personal Mastery Card */}
            <div className="card">
              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 10 }}>
                {t('trackKanjiTitle', { ch: kanji.char })}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 12.5 }}>
                <div className="card-subtle" style={{ padding: 10 }}>
                  <div style={{ color: 'var(--text-muted)' }}>{t('statAccuracy')}</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: accuracy >= 80 ? 'var(--jade)' : accuracy > 0 ? 'var(--amber)' : 'var(--text-muted)' }}>
                    {progress && progress.totalReviews > 0 ? `${accuracy}%` : t('notTested')}
                  </div>
                </div>
                <div className="card-subtle" style={{ padding: 10 }}>
                  <div style={{ color: 'var(--text-muted)' }}>{t('srsSchedule')}</div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 3 }}>
                    {progress ? formatDueRelative(progress.dueAt, Date.now(), lang) : t('notScheduled')}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button
                  type="button"
                  className="btn btn-sm btn-jade"
                  style={{ flex: 1 }}
                  onClick={() => onQuickLogPractice(kanji.id, 3, false)}
                >
                  <CheckCircle2 size={14} /> {t('markLearnedBtn')}
                </button>
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Radicals & Mnemonic */}
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 800 }}>
                  <Puzzle size={16} color="var(--accent)" />
                  <span>{t('radicalsAndMnemonic')}</span>
                </div>
                {kanji.pdfPages && kanji.pdfPages.length > 0 && (
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    p. {kanji.pdfPages.join(', ')}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                {kanji.radicals.map((rad, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '7px 12px',
                      borderRadius: 10,
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <span className="jp-serif" style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent)' }}>
                      {rad.symbol}
                    </span>
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 700 }}>{rad.name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{rad.meaning}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  padding: '11px 14px',
                  borderRadius: 10,
                  background: 'var(--accent-soft)',
                  borderLeft: '3px solid var(--accent)',
                  fontSize: 13.5,
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                }}
              >
                <Lightbulb size={17} color="var(--accent)" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>{t('mnemonicLabel')} </strong>
                  {kanji.mnemonic}
                </div>
              </div>

              <div style={{ marginTop: 12 }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                  {t('personalNoteLabel')}
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input-box"
                    style={{ flex: 1 }}
                    placeholder={t('personalNotePh')}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                  />
                  <button type="button" className="btn btn-sm btn-secondary" onClick={handleSaveNote}>
                    {savedNotice ? t('saved') : t('save')}
                  </button>
                </div>
              </div>
            </div>

            {/* Family Card */}
            {primaryFamily && primaryFamily.chars.length > 1 && (
              <div className="card" style={{ borderLeft: '4px solid var(--violet)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 800 }}>
                    <Layers size={16} color="var(--violet)" />
                    <span>{t('familyGroupTitle', { n: primaryFamily.chars.length })}</span>
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{t('clickCompare')}</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {primaryFamily.chars.map((c) => {
                    const item = KANJI_BY_ID[c];
                    const isSelf = c === kanji.id;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => !isSelf && item && onSelectOtherKanji(c)}
                        style={{
                          padding: '8px 11px',
                          borderRadius: 10,
                          border: isSelf ? '2px solid var(--accent)' : '1px solid var(--border-strong)',
                          background: isSelf ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                          textAlign: 'center',
                          minWidth: 74,
                        }}
                      >
                        <div className="jp-serif" style={{ fontSize: 24, fontWeight: 800 }}>{c}</div>
                        <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent)' }}>{item?.hanViet || ''}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{item?.jlpt || ''}</div>
                      </button>
                    );
                  })}
                </div>
                {primaryFamily.note && (
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 8 }}>
                    <strong>Mẹo phân biệt nhóm:</strong> {primaryFamily.note}
                  </div>
                )}
              </div>
            )}

            {/* On / Kun Readings */}
            <div className="card">
              <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 10 }}>
                {t('readingsTitle')}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="card-subtle" style={{ padding: 12 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--indigo)', marginBottom: 6 }}>
                    {t('onLabel')}
                  </div>
                  {kanji.onyomi.length > 0 ? (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {kanji.onyomi.map((r, i) => (
                        <button
                          key={i}
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => speakJapanese(r.kana)}
                        >
                          <span className="jp-sans" style={{ fontWeight: 700 }}>{r.kana}</span>
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>({r.romaji})</span>
                          <Volume2 size={13} />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t('noOn')}</span>
                  )}
                </div>

                <div className="card-subtle" style={{ padding: 12 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--jade)', marginBottom: 6 }}>
                    {t('kunLabel')}
                  </div>
                  {kanji.kunyomi.length > 0 ? (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {kanji.kunyomi.map((r, i) => (
                        <button
                          key={i}
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => speakJapanese(r.kana)}
                        >
                          <span className="jp-sans" style={{ fontWeight: 700 }}>{r.kana}</span>
                          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>({r.romaji})</span>
                          <Volume2 size={13} />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t('noKun')}</span>
                  )}
                </div>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 10 }}>
                <strong>{t('readingTipLabel')} </strong>
                {kanji.readingTip}
              </div>
            </div>

            {/* Practical Vocab */}
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 800, marginBottom: 10 }}>
                <BookOpen size={16} color="var(--indigo)" />
                <span>{t('vocabTitle', { n: kanji.vocab.length })}</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10 }}>
                {kanji.vocab.map((v, i) => (
                  <div
                    key={i}
                    className="card-subtle"
                    style={{
                      padding: '10px 12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span className="jp-sans" style={{ fontSize: 17, fontWeight: 700 }}>{v.word}</span>
                        <span
                          className="pill"
                          style={{
                            fontSize: 10,
                            padding: '1px 6px',
                            background: v.readingKind === 'on' ? 'var(--indigo-soft)' : 'var(--jade-soft)',
                            color: v.readingKind === 'on' ? 'var(--indigo)' : 'var(--jade)',
                          }}
                        >
                          {v.readingKind === 'on' ? 'On' : v.readingKind === 'kun' ? 'Kun' : 'On+Kun'}
                        </span>
                      </div>
                      <div className="jp-sans" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {v.reading} {v.hanViet ? `• ${v.hanViet}` : ''}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{v.meaning}</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => speakJapanese(v.word)}
                      title="Nghe phát âm"
                    >
                      <Volume2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Practical Grammar Example */}
            <div className="card" style={{ borderLeft: '4px solid var(--indigo)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 800 }}>
                  <Sparkles size={16} color="var(--indigo)" />
                  <span>{t('grammarTitle', { level: kanji.jlpt })}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => speakJapanese(kanji.grammarExample.sentence, 0.88)}
                >
                  <Volume2 size={14} /> {t('readSentence')}
                </button>
              </div>
              <div className="jp-sans" style={{ fontSize: 17, fontWeight: 700, marginBottom: 4 }}>
                {kanji.grammarExample.sentence}
              </div>
              <div className="jp-sans" style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}>
                {kanji.grammarExample.reading}
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>
                → {kanji.grammarExample.translation}
              </div>
              <div className="card-subtle" style={{ padding: '9px 12px', fontSize: 12.5 }}>
                <span className="pill" style={{ background: 'var(--indigo-soft)', color: 'var(--indigo)', marginRight: 8 }}>
                  {kanji.grammarExample.grammarPoint}
                </span>
                <span style={{ color: 'var(--text-secondary)' }}>{kanji.grammarExample.grammarNote}</span>
              </div>
            </div>

            {/* Confusable Kanji Warning */}
            {kanji.confusableWith.length > 0 && !primaryFamily && (
              <div className="card-subtle" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700 }}>
                  <AlertTriangle size={16} color="var(--amber)" />
                  <span>{t('confusableTitle')}</span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {kanji.confusableWith.map((c) => {
                    const exists = Boolean(KANJI_BY_ID[c]);
                    return (
                      <button
                        key={c}
                        type="button"
                        className="btn btn-sm btn-secondary"
                        disabled={!exists}
                        onClick={() => exists && onSelectOtherKanji(c)}
                      >
                        <span className="jp-serif" style={{ fontSize: 17, fontWeight: 700 }}>{c}</span>
                        {exists && <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{KANJI_BY_ID[c].hanViet}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
