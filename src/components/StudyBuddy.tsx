import React from 'react';
import { AppLanguage } from '../types/tracking';

export type BuddyMood = 'thinking' | 'reveal' | 'happy' | 'encourage' | 'victory';

interface StudyBuddyProps {
  mood: BuddyMood;
  combo?: number;
  lang: AppLanguage;
  customLine?: string;
  size?: number;
}

function getMoodLine(mood: BuddyMood, combo: number, lang: AppLanguage): string {
  if (mood === 'victory') {
    if (lang === 'en') return 'Goal eye painted! Amazing focus today.';
    if (lang === 'ja') return '達磨に両目が入りました！お見事です！';
    return 'Tuyệt vời! Bạn đã hoàn thành trọn vẹn phiên học!';
  }
  if (mood === 'happy') {
    if (combo >= 5) {
      return lang === 'en'
        ? `Unstoppable! ${combo} in a row!`
        : lang === 'ja'
        ? `絶好調！${combo}連続正解！`
        : `Quá đỉnh! Chuỗi ${combo} chữ chuẩn liên tiếp!`;
    }
    if (combo >= 3) {
      return lang === 'en'
        ? `Great rhythm! Combo ×${combo}`
        : lang === 'ja'
        ? `いいリズム！コンボ ×${combo}`
        : `Nhịp nhớ rất tốt! Combo ×${combo}`;
    }
    return lang === 'en'
      ? 'Nice recall! Memory locked in.'
      : lang === 'ja'
      ? 'ナイス！しっかり定着しています。'
      : 'Chuẩn rồi! Ký ức đã được củng cố.';
  }
  if (mood === 'encourage') {
    return lang === 'en'
      ? 'No worries — reviewing mistakes makes them stick twice as fast.'
      : lang === 'ja'
      ? '大丈夫！間違えた字ほど次に強く定着します。'
      : 'Không sao đâu — xem kỹ lại một nhịp là lần sau nhớ gấp đôi!';
  }
  if (mood === 'reveal') {
    return lang === 'en'
      ? 'Check the 1→2→3→4 stroke order and rate honestly!'
      : lang === 'ja'
      ? '書き順 1→2→3→4 と読みを確認して自己評価しましょう。'
      : 'Kiểm tra lại thứ tự nét 1→2→3→4 và chấm đúng mức nhớ nhé!';
  }
  return lang === 'en'
    ? 'Recall the meaning, On/Kun reading, and a compound word...'
    : lang === 'ja'
    ? '読み・意味・熟語を頭の中で思い浮かべてみましょう…'
    : 'Thử nhớ nghĩa, âm On/Kun và 1 từ ghép trước khi lật thẻ nhé!';
}

/**
 * Refined minimal Japanese Daruma Sensei buddy (Navy × Warm Ivory × Gold accent)
 * Reacts with expressive eyes, subtle motion, and authentic Daruma tradition
 * (1 eye while studying, both eyes painted in on Victory!).
 */
export const StudyBuddy: React.FC<StudyBuddyProps> = ({
  mood,
  combo = 0,
  lang,
  customLine,
  size = 46,
}) => {
  const line = customLine || getMoodLine(mood, combo, lang);

  return (
    <div className={`buddy-bar mood-${mood}`} data-testid="study-buddy">
      <div className={`buddy-avatar-wrap mood-${mood}`} style={{ width: size, height: size }}>
        <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
          {/* Soft halo behind Daruma */}
          <circle
            cx="32"
            cy="34"
            r="27"
            fill={
              mood === 'happy' || mood === 'victory'
                ? 'rgba(14, 159, 110, 0.12)'
                : mood === 'encourage'
                ? 'rgba(217, 119, 6, 0.13)'
                : 'rgba(22, 58, 112, 0.08)'
            }
          />
          {/* Rounded Daruma Body in Signature Deep Navy */}
          <path
            d="M11 38 C11 20 19 10 32 10 C45 10 53 20 53 38 C53 51 44 56 32 56 C20 56 11 51 11 38 Z"
            fill={mood === 'victory' ? '#b91c1c' : '#163a70'}
          />
          {/* Subtle gold Daruma brow ornament */}
          <path
            d="M21 16 Q32 12 43 16"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.9"
          />
          {/* Warm Ivory Face Oval */}
          <ellipse cx="32" cy="31" rx="15.5" ry="11.5" fill="#fffaf2" />
          {/* Traditional Stylised Eyebrows */}
          {mood === 'encourage' ? (
            <>
              <path d="M21 25 Q24.5 23.5 27.5 26" fill="none" stroke="#163a70" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M43 25 Q39.5 23.5 36.5 26" fill="none" stroke="#163a70" strokeWidth="2.2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M20.5 25.5 Q24 22.5 28 24.5" fill="none" stroke="#163a70" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M43.5 25.5 Q40 22.5 36 24.5" fill="none" stroke="#163a70" strokeWidth="2.2" strokeLinecap="round" />
            </>
          )}

          {/* Expressive Eyes */}
          {mood === 'happy' || mood === 'victory' ? (
            <>
              <path d="M22 31.5 Q25.5 27.5 29 31.5" fill="none" stroke="#0f1f3d" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M35 31.5 Q38.5 27.5 42 31.5" fill="none" stroke="#0f1f3d" strokeWidth="2.4" strokeLinecap="round" />
              {/* Rosy happy cheeks */}
              <ellipse cx="21" cy="34.5" rx="2.6" ry="1.5" fill="#fb7185" opacity="0.55" />
              <ellipse cx="43" cy="34.5" rx="2.6" ry="1.5" fill="#fb7185" opacity="0.55" />
            </>
          ) : mood === 'encourage' ? (
            <>
              <circle cx="25.5" cy="31" r="2.6" fill="#0f1f3d" />
              <circle cx="24.8" cy="30.2" r="0.9" fill="#ffffff" />
              <circle cx="38.5" cy="31" r="2.6" fill="#0f1f3d" />
              <circle cx="37.8" cy="30.2" r="0.9" fill="#ffffff" />
              <ellipse cx="21" cy="34.5" rx="2.2" ry="1.3" fill="#f59e0b" opacity="0.4" />
              <ellipse cx="43" cy="34.5" rx="2.2" ry="1.3" fill="#f59e0b" opacity="0.4" />
            </>
          ) : mood === 'reveal' ? (
            <>
              <circle cx="25.5" cy="30.8" r="2.9" fill="#0f1f3d" />
              <circle cx="26.4" cy="29.8" r="1.1" fill="#ffffff" />
              <circle cx="38.5" cy="30.8" r="2.9" fill="#0f1f3d" />
              <circle cx="39.4" cy="29.8" r="1.1" fill="#ffffff" />
            </>
          ) : (
            /* Thinking: focused eyes glancing slightly upward */
            <>
              <circle cx="25.5" cy="30.4" r="2.5" fill="#0f1f3d" />
              <circle cx="26.3" cy="29.6" r="0.9" fill="#ffffff" />
              <circle cx="38.5" cy="30.4" r="2.5" fill="#0f1f3d" />
              <circle cx="39.3" cy="29.6" r="0.9" fill="#ffffff" />
            </>
          )}

          {/* Mouth & Whisker Accent */}
          {mood === 'happy' || mood === 'victory' ? (
            <path d="M28.5 36.2 Q32 39.8 35.5 36.2" fill="none" stroke="#0f1f3d" strokeWidth="2.1" strokeLinecap="round" />
          ) : mood === 'encourage' ? (
            <path d="M29 37.5 Q32 35.5 35 37.5" fill="none" stroke="#0f1f3d" strokeWidth="2" strokeLinecap="round" />
          ) : mood === 'reveal' ? (
            <circle cx="32" cy="37" r="1.9" fill="#163a70" />
          ) : (
            <path d="M29.5 36.8 L34.5 36.8" stroke="#0f1f3d" strokeWidth="2" strokeLinecap="round" />
          )}

          {/* Gold Belly Kanji Stamp (福 / 学) */}
          <text
            x="32"
            y="50.5"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="800"
            fill="#fde68a"
            style={{ fontFamily: 'var(--font-jp), serif' }}
          >
            {mood === 'victory' ? '勝' : '学'}
          </text>

          {/* Subtle sparkle when happy / victory */}
          {(mood === 'happy' || mood === 'victory') && (
            <>
              <path d="M53 12 L54.2 15.5 L57.5 16.5 L54.2 17.5 L53 21 L51.8 17.5 L48.5 16.5 L51.8 15.5 Z" fill="#f59e0b" />
              <circle cx="11" cy="17" r="2" fill="#34d399" />
            </>
          )}
        </svg>
      </div>

      <div className="buddy-speech">
        <span>{line}</span>
      </div>
    </div>
  );
};

export const SakuraBurst: React.FC<{ active: boolean }> = ({ active }) => {
  if (!active) return null;
  const petals = [
    { left: '16%', delay: '0ms', rot: '-25deg', color: '#f9a8d4' },
    { left: '28%', delay: '40ms', rot: '18deg', color: '#fbbf24' },
    { left: '42%', delay: '20ms', rot: '-12deg', color: '#f9a8d4' },
    { left: '56%', delay: '60ms', rot: '32deg', color: '#34d399' },
    { left: '70%', delay: '30ms', rot: '-28deg', color: '#f9a8d4' },
    { left: '84%', delay: '50ms', rot: '15deg', color: '#60a5fa' },
  ];
  return (
    <div className="sakura-burst-layer" aria-hidden="true">
      {petals.map((p, idx) => (
        <span
          key={idx}
          className="sakura-petal"
          style={{
            left: p.left,
            animationDelay: p.delay,
            background: p.color,
            transform: `rotate(${p.rot})`,
          }}
        />
      ))}
    </div>
  );
};
