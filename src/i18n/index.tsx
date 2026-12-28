import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import rawMeaningsEn from '../data/kanjiMeaningsEn.json';
import { JlptLevel, KanjiItem } from '../types/kanji';
import { AppLanguage, StudyMode } from '../types/tracking';
import { TranslationKey, TRANSLATIONS } from './translations';

const LANG_STORAGE_KEY = 'kanji_sensei_lang_v1';
const MEANINGS_EN: Record<string, string> = rawMeaningsEn as Record<string, string>;

export const LANGUAGE_OPTIONS: Array<{ code: AppLanguage; short: string; label: string }> = [
  { code: 'vi', short: 'VI', label: 'Tiếng Việt' },
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'ja', short: '日本語', label: '日本語' },
];

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  locale: string;
  getKanjiMeaning: (kanji: KanjiItem) => string;
  getJlptName: (level: JlptLevel) => string;
  getWeekdays: () => string[];
  getStudyModeLabel: (mode: StudyMode) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readInitialLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'vi' || saved === 'en' || saved === 'ja') return saved;
  } catch {
    // ignore
  }
  return 'vi';
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(readInitialLanguage);

  const setLang = (next: AppLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = TRANSLATIONS[lang].appTitle;
  }, [lang]);

  const value = useMemo<I18nContextValue>(() => {
    const dict = TRANSLATIONS[lang];
    const locale = lang === 'vi' ? 'vi-VN' : lang === 'en' ? 'en-US' : 'ja-JP';

    const t = (key: TranslationKey, vars?: Record<string, string | number>): string => {
      let str: string = dict[key] ?? TRANSLATIONS.vi[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
      }
      return str;
    };

    const getKanjiMeaning = (kanji: KanjiItem): string => {
      if (lang === 'en') {
        return MEANINGS_EN[kanji.id] || kanji.meaning;
      }
      if (lang === 'ja') {
        const readings = [
          ...kanji.kunyomi.slice(0, 1).map((r) => r.kana),
          ...kanji.onyomi.slice(0, 1).map((r) => r.kana),
        ].filter(Boolean);
        const en = MEANINGS_EN[kanji.id];
        if (readings.length > 0 && en) return `${readings.join('・')}（${en.split(',')[0]}）`;
        return readings.join('・') || en || kanji.meaning;
      }
      return kanji.meaning;
    };

    const getJlptName = (level: JlptLevel): string => {
      const map: Record<JlptLevel, TranslationKey> = {
        N5: 'jlptN5',
        N4: 'jlptN4',
        N3: 'jlptN3',
        N2: 'jlptN2',
        N1: 'jlptN1',
      };
      return t(map[level]);
    };

    const getWeekdays = (): string[] => {
      if (lang === 'en') return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      if (lang === 'ja') return ['月', '火', '水', '木', '金', '土', '日'];
      return ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    };

    const getStudyModeLabel = (mode: StudyMode): string => {
      if (lang === 'en') {
        const m: Record<StudyMode, string> = {
          srs_due: 'SRS Review',
          guided_new: 'Guided New',
          flashcard: 'Flashcards',
          typing_recall: 'Typing Recall',
          context_quiz: 'Context Quiz',
          writing_drill: 'Writing Drill',
          weakness_clinic: 'Weakness Clinic',
        };
        return m[mode] || mode;
      }
      if (lang === 'ja') {
        const m: Record<StudyMode, string> = {
          srs_due: 'SRS復習',
          guided_new: '新出レッスン',
          flashcard: 'フラッシュカード',
          typing_recall: '読み入力テスト',
          context_quiz: '文脈クイズ',
          writing_drill: '書き取りドリル',
          weakness_clinic: '弱点克服',
        };
        return m[mode] || mode;
      }
      const m: Record<StudyMode, string> = {
        srs_due: 'Ôn tập SRS',
        guided_new: 'Học chữ mới',
        flashcard: 'Thẻ ghi nhớ',
        typing_recall: 'Gõ đáp án (WaniKani)',
        context_quiz: 'Trắc nghiệm ngữ cảnh',
        writing_drill: 'Luyện viết nét',
        weakness_clinic: 'Ôn điểm yếu',
      };
      return m[mode] || mode;
    };

    return { lang, setLang, t, locale, getKanjiMeaning, getJlptName, getWeekdays, getStudyModeLabel };
  }, [lang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}

export function getEnglishMeaningById(kanjiId: string): string {
  return MEANINGS_EN[kanjiId] || '';
}

export const LanguageFlag: React.FC<{ code: AppLanguage; size?: number }> = ({
  code,
  size = 20,
}) => {
  const clipId = `flag-clip-${code}-${size}`;
  if (code === 'vi') {
    return (
      <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
        <circle cx="16" cy="16" r="16" fill="#DA251D" />
        <polygon
          fill="#FFDF00"
          points="16,7.4 18.2,13.8 25,13.8 19.5,17.8 21.6,24.2 16,20.3 10.4,24.2 12.5,17.8 7,13.8 13.8,13.8"
        />
      </svg>
    );
  }
  if (code === 'en') {
    return (
      <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
        <defs>
          <clipPath id={clipId}>
            <circle cx="16" cy="16" r="16" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect width="32" height="32" fill="#FFFFFF" />
          <rect y="0" width="32" height="2.6" fill="#B22234" />
          <rect y="5" width="32" height="2.6" fill="#B22234" />
          <rect y="10" width="32" height="2.6" fill="#B22234" />
          <rect y="15" width="32" height="2.6" fill="#B22234" />
          <rect y="20" width="32" height="2.6" fill="#B22234" />
          <rect y="25" width="32" height="2.6" fill="#B22234" />
          <rect y="29.6" width="32" height="2.6" fill="#B22234" />
          <rect x="0" y="0" width="16.5" height="17.5" fill="#3C3B6E" />
          <g fill="#FFFFFF">
            <circle cx="4" cy="4" r="1" />
            <circle cx="8.2" cy="4" r="1" />
            <circle cx="12.4" cy="4" r="1" />
            <circle cx="6.1" cy="7.2" r="1" />
            <circle cx="10.3" cy="7.2" r="1" />
            <circle cx="14.2" cy="7.2" r="1" />
            <circle cx="4" cy="10.4" r="1" />
            <circle cx="8.2" cy="10.4" r="1" />
            <circle cx="12.4" cy="10.4" r="1" />
            <circle cx="6.1" cy="13.6" r="1" />
            <circle cx="10.3" cy="13.6" r="1" />
            <circle cx="14.2" cy="13.6" r="1" />
          </g>
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
      <circle cx="16" cy="16" r="15.25" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="7.2" fill="#BC002D" />
    </svg>
  );
};

interface LanguageSwitcherProps {
  variant?: 'topbar' | 'pills';
  onChangeExtra?: (next: AppLanguage) => void;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'pills',
  onChangeExtra,
}) => {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleSelect = (next: AppLanguage) => {
    setLang(next);
    onChangeExtra?.(next);
    setOpen(false);
  };

  const activeOpt = LANGUAGE_OPTIONS.find((o) => o.code === lang) || LANGUAGE_OPTIONS[0];

  if (variant === 'topbar') {
    return (
      <div ref={rootRef} className="ks-dropdown">
        <button
          type="button"
          className={`ks-dropdown-trigger ks-trigger-topbar ${open ? 'open' : ''}`}
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={t('languageLabel')}
          title={t('languageLabel')}
          data-testid="topbar-lang-select"
        >
          <LanguageFlag code={activeOpt.code} size={17} />
          <span className="ks-trigger-text">{activeOpt.short}</span>
          <ChevronDown
            size={13}
            className={`ks-trigger-chevron ${open ? 'rotated' : ''}`}
          />
        </button>

        {open && (
          <div
            className="ks-dropdown-menu align-right lang-flag-menu"
            role="listbox"
            aria-label={t('languageLabel')}
            data-testid="topbar-lang-menu"
          >
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = lang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`lang-flag-option ${active ? 'active' : ''}`}
                  onClick={() => handleSelect(opt.code)}
                  data-testid={`topbar-lang-select-opt-${opt.code}`}
                >
                  <span className="lang-flag-tile">
                    <LanguageFlag code={opt.code} size={19} />
                  </span>
                  <span className="lang-flag-label">{opt.label}</span>
                  <span className="lang-flag-check">
                    {active ? <Check size={16} strokeWidth={2.5} /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="lang-flag-pills" role="group" aria-label={t('languageLabel')}>
      {LANGUAGE_OPTIONS.map((opt) => {
        const active = lang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            className={`lang-flag-pill ${active ? 'active' : ''}`}
            onClick={() => handleSelect(opt.code)}
            data-testid={`lang-btn-${opt.code}`}
          >
            <span className="lang-flag-tile">
              <LanguageFlag code={opt.code} size={19} />
            </span>
            <span className="lang-flag-label">{opt.label}</span>
            {active && (
              <span className="lang-flag-check">
                <Check size={16} strokeWidth={2.5} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
