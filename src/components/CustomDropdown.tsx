import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  Compass,
  Globe,
  Home,
  Layers,
  Trees,
  Users,
} from 'lucide-react';
import {
  getTopicFilterDisplayLabel,
  TOPIC_TAXONOMY,
  TopicMajorGroup,
} from '../data/topicTaxonomy';
import { useI18n } from '../i18n';

export interface SelectOption {
  value: string;
  label: string;
  shortLabel?: string;
  badge?: string;
}

interface CustomSelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  title?: string;
  variant?: 'default' | 'topbar' | 'full';
  align?: 'left' | 'right';
  icon?: React.ReactNode;
  testId?: string;
  minMenuWidth?: number;
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  options,
  onChange,
  ariaLabel,
  title,
  variant = 'default',
  align = 'left',
  icon,
  testId,
  minMenuWidth,
}) => {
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

  const activeOpt = options.find((o) => o.value === value) || options[0];
  const triggerLabel =
    variant === 'topbar'
      ? activeOpt?.shortLabel || activeOpt?.label || value
      : activeOpt?.label || value;

  return (
    <div
      ref={rootRef}
      className={`ks-dropdown ${variant === 'full' ? 'ks-dropdown-full' : ''}`}
    >
      <button
        type="button"
        className={`ks-dropdown-trigger ${
          variant === 'topbar'
            ? 'ks-trigger-topbar'
            : variant === 'full'
            ? 'ks-trigger-full'
            : 'ks-trigger-default'
        } ${open ? 'open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        title={title}
        data-testid={testId}
      >
        {icon || (variant === 'topbar' ? <Globe size={14} style={{ opacity: 0.88, flexShrink: 0 }} /> : null)}
        <span className="ks-trigger-text">{triggerLabel}</span>
        <ChevronDown
          size={14}
          className={`ks-trigger-chevron ${open ? 'rotated' : ''}`}
        />
      </button>

      {open && (
        <div
          className={`ks-dropdown-menu ${align === 'right' ? 'align-right' : 'align-left'}`}
          role="listbox"
          style={minMenuWidth ? { minWidth: minMenuWidth } : undefined}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                className={`ks-dropdown-item ${selected ? 'active' : ''}`}
                data-testid={testId ? `${testId}-opt-${opt.value}` : undefined}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span className="ks-dropdown-check">
                  {selected ? <Check size={14} strokeWidth={2.5} /> : null}
                </span>
                <span className="ks-dropdown-item-label">{opt.label}</span>
                {opt.badge && <span className="ks-dropdown-item-badge">{opt.badge}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ==========================================================
// Hierarchical Grouped Topic Dropdown (6 Major Groups × 1..5)
// ==========================================================

interface TopicGroupDropdownProps {
  value: string; // 'ALL' | 'group:<id>' | 'sub:<id>'
  onChange: (value: string) => void;
  groupCounts: Record<string, number>;
  subCounts: Record<string, number>;
  totalCount: number;
  testId?: string;
}

function renderGroupIcon(icon: TopicMajorGroup['icon']) {
  const props = { size: 15, strokeWidth: 2.1 };
  switch (icon) {
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'users':
      return <Users {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    case 'home':
      return <Home {...props} />;
    case 'trees':
      return <Trees {...props} />;
    case 'compass':
      return <Compass {...props} />;
  }
}

export const TopicGroupDropdown: React.FC<TopicGroupDropdownProps> = ({
  value,
  onChange,
  groupCounts,
  subCounts,
  totalCount,
  testId = 'topic-group-dropdown',
}) => {
  const { lang, t } = useI18n();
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

  const activeDisplay = useMemo(() => getTopicFilterDisplayLabel(value, lang), [value, lang]);
  const triggerText = activeDisplay
    ? `${lang === 'en' ? 'Topic' : lang === 'ja' ? 'トピック' : 'Chủ đề'}: ${activeDisplay}`
    : t('topicFilterAll');

  const isFiltered = value !== 'ALL';

  return (
    <div ref={rootRef} className="ks-dropdown">
      <button
        type="button"
        className={`ks-dropdown-trigger ks-trigger-default ${isFiltered ? 'has-filter' : ''} ${
          open ? 'open' : ''
        }`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-testid={testId}
      >
        <Layers size={14} style={{ flexShrink: 0, opacity: isFiltered ? 1 : 0.78 }} />
        <span className="ks-trigger-text">{triggerText}</span>
        <ChevronDown
          size={14}
          className={`ks-trigger-chevron ${open ? 'rotated' : ''}`}
        />
      </button>

      {open && (
        <div
          className="ks-topic-popover"
          role="dialog"
          aria-label={t('topicFilterAll')}
          data-testid="topic-group-popover"
        >
          {/* Header: All Topics + Hint */}
          <div className="ks-topic-popover-head">
            <button
              type="button"
              className={`ks-topic-all-btn ${value === 'ALL' ? 'active' : ''}`}
              onClick={() => {
                onChange('ALL');
                setOpen(false);
              }}
            >
              <span className="ks-dropdown-check">
                {value === 'ALL' ? <Check size={14} strokeWidth={2.6} /> : null}
              </span>
              <span>{t('topicFilterAll')}</span>
              <span className="ks-topic-count-pill">{totalCount}</span>
            </button>
            <span className="ks-topic-popover-hint">
              {lang === 'en'
                ? 'Pick a major group or sub-topic 1–5'
                : lang === 'ja'
                ? '大分類または小分類 1〜5 を選択'
                : 'Chọn nhóm lớn hoặc mục nhỏ 1–5'}
            </span>
          </div>

          {/* 6 Major Groups in 2-Column Template-Matched Grid */}
          <div className="ks-topic-grid">
            {TOPIC_TAXONOMY.map((group) => {
              const grpFilterKey = `group:${group.id}`;
              const isGroupActive = value === grpFilterKey;
              const grpCount = groupCounts[group.id] || 0;

              return (
                <div
                  key={group.id}
                  className={`ks-topic-group-card ${isGroupActive ? 'group-selected' : ''}`}
                >
                  {/* Major Group Header (clickable to filter entire group!) */}
                  <button
                    type="button"
                    className={`ks-topic-group-head ${isGroupActive ? 'active' : ''}`}
                    onClick={() => {
                      onChange(grpFilterKey);
                      setOpen(false);
                    }}
                    data-testid={`topic-group-${group.id}`}
                  >
                    <span className="ks-topic-group-icon">{renderGroupIcon(group.icon)}</span>
                    <span className="ks-topic-group-title">{group.label[lang]}</span>
                    <span className="ks-topic-count-pill">{grpCount}</span>
                  </button>

                  {/* Numbered Sub-groups 1, 2, 3, 4, 5 */}
                  <div className="ks-topic-sublist">
                    {group.subGroups.map((sub) => {
                      const subFilterKey = `sub:${sub.id}`;
                      const isSubActive = value === subFilterKey;
                      const cnt = subCounts[sub.id] || 0;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          className={`ks-topic-sub-btn ${isSubActive ? 'active' : ''}`}
                          onClick={() => {
                            onChange(subFilterKey);
                            setOpen(false);
                          }}
                          data-testid={`topic-sub-${sub.id}`}
                        >
                          <span className="ks-topic-sub-num">{sub.num}</span>
                          <span className="ks-topic-sub-label">{sub.label[lang]}</span>
                          <span className="ks-topic-sub-count">{cnt}</span>
                        </button>
                      );
                    })}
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
