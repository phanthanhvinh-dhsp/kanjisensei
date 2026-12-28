import React, { useState } from 'react';
import {
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Layers,
  PenTool,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import { AppLanguage } from '../types/tracking';

interface MethodCardSpec {
  id: 'srs' | 'radicals' | 'strokes' | 'recall' | 'chunking';
  num: string;
  shortLabel: Record<AppLanguage, string>;
  icon: typeof Brain;
  accent: string;
  accentBg: string;
  kanjiMotif: string;
  statPill: Record<AppLanguage, string>;
  frontTitle: Record<AppLanguage, string>;
  frontHook: Record<AppLanguage, string>;
  backBullets: Record<AppLanguage, Array<{ label: string; text: string }>>;
  backFormula: Record<AppLanguage, string[]>;
  chartTitle: Record<AppLanguage, string>;
  chartSubtitle: Record<AppLanguage, string>;
}

const METHOD_CARDS: MethodCardSpec[] = [
  {
    id: 'srs',
    num: '01',
    shortLabel: { vi: 'SRS', en: 'SRS', ja: 'SRS' },
    icon: Brain,
    accent: '#1d4ed8',
    accentBg: 'rgba(29, 78, 216, 0.10)',
    kanjiMotif: '忘 → 記',
    statPill: {
      vi: 'Giữ nhớ 90%+ sau 30 ngày',
      en: '90%+ retention at Day 30',
      ja: '30日後も記憶率90%以上',
    },
    frontTitle: {
      vi: 'Lặp lại ngắt quãng (SRS)',
      en: 'Spaced Repetition (SRS)',
      ja: '間隔反復アルゴリズム (SRS)',
    },
    frontHook: {
      vi: 'Tại sao ôn 4 lần đúng thời điểm nhớ lâu hơn chép phạt 30 lần trong 1 tối?',
      en: 'Why do 4 timed reviews beat cramming a Kanji 30 times in one night?',
      ja: 'なぜ1晩に30回書くより、適切な間隔の4回復習が定着する？',
    },
    backBullets: {
      vi: [
        { label: 'Nguyên lý', text: 'Nhắc lại đúng khoảnh khắc não sắp quên để nhân đôi chu kỳ ghi nhớ.' },
        { label: 'Tiết kiệm', text: 'Chữ đã thuộc tự lùi xa 25–60 ngày; chỉ tập trung thời gian cho chữ yếu.' },
        { label: 'Trong app', text: 'Chấm 4 mức (Quên / Khó / Tốt / Dễ) sau mỗi thẻ để SM-2 tự hẹn lịch.' },
      ],
      en: [
        { label: 'Principle', text: 'Reviews fire right before forgetting, doubling your memory interval each cycle.' },
        { label: 'Efficiency', text: 'Mastered Kanji space out to 25–60 days; effort stays on shaky characters.' },
        { label: 'In app', text: 'Rate 4 levels (Again / Hard / Good / Easy) to auto-schedule next review.' },
      ],
      ja: [
        { label: '原理', text: '忘れる直前に復習することで、記憶の保持期間が毎回倍増します。' },
        { label: '効率', text: '習得済みの漢字は25〜60日後へ自動で先送りし、弱点に集中できます。' },
        { label: '使い方', text: '4段階（再・難・良・優）を選ぶだけで最適な復習日を自動計算します。' },
      ],
    },
    backFormula: {
      vi: ['10 phút', '1 ngày', '4 ngày', '10 ngày', '25 ngày', '60 ngày'],
      en: ['10 min', '1 day', '4 days', '10 days', '25 days', '60 days'],
      ja: ['10分', '1日', '4日', '10日', '25日', '60日'],
    },
    chartTitle: {
      vi: 'Đồ thị Đường cong quên lãng vs. Nhịp ôn SRS',
      en: 'Forgetting Curve vs. SRS Retention Curve',
      ja: '忘却曲線 vs. SRS記憶保持グラフ',
    },
    chartSubtitle: {
      vi: 'Bấm vào từng mốc ngày trên đồ thị để xem mức nhớ',
      en: 'Click any review milestone dot to inspect retention',
      ja: '復習ポイントをクリックして記憶率を確認',
    },
  },
  {
    id: 'radicals',
    num: '02',
    shortLabel: { vi: 'Chiết tự', en: 'Radicals', ja: '部首分解' },
    icon: Sparkles,
    accent: '#0f766e',
    accentBg: 'rgba(15, 118, 110, 0.10)',
    kanjiMotif: '亻+木 = 休',
    statPill: {
      vi: 'Nhớ nhanh gấp 3×',
      en: '3× faster encoding',
      ja: '暗記スピード約3倍',
    },
    frontTitle: {
      vi: 'Chiết tự Bộ thủ + Hán Việt',
      en: 'Radical & Phonetic Families',
      ja: '部首分解＆同音グループ',
    },
    frontHook: {
      vi: '2.185 chữ Hán thực chất chỉ ghép từ 175 bộ thủ quen thuộc — đừng học vẹt từng nét rời!',
      en: 'All 2,185 Kanji recombine just 175 core radicals — stop memorizing strokes blindly.',
      ja: '2,185字は175の基本部首の組み合わせ。丸暗記をやめて体系的に理解しよう。',
    },
    backBullets: {
      vi: [
        { label: 'Lợi thế Việt', text: 'Âm Hán Việt liên kết thẳng vào nghĩa gốc (休 = HƯU = nghỉ ngơi).' },
        { label: 'Câu chuyện 3s', text: 'Người (亻) tựa gốc cây (木) → nghỉ ngơi (休); Nước (氵) + Do (由) → Dầu (油).' },
        { label: 'Trong app', text: 'Mục Bộ thủ gom sẵn 505 nhóm đồng bộ–đồng âm để học 1 lần nhớ cả cụm.' },
      ],
      en: [
        { label: 'Decompose', text: 'Break complex Kanji into 2–3 familiar building blocks in 3 seconds.' },
        { label: 'Example', text: 'Person (亻) leaning on Tree (木) = Rest (休); Water (氵) + Cause (由) = Oil (油).' },
        { label: 'In app', text: 'Browse 175 Radicals & 505 Phonetic Families to learn whole clusters at once.' },
      ],
      ja: [
        { label: '構造理解', text: '複雑な漢字も2〜3個の部首に分ければ3秒でイメージ化できます。' },
        { label: '具体例', text: '人（亻）が木（木）に寄り添う＝「休」、水（氵）＋由＝「油」。' },
        { label: 'アプリ活用', text: '175部首・505同音グループから関連漢字をまとめて攻略できます。' },
      ],
    },
    backFormula: {
      vi: ['亻 (Nhân)', '+', '木 (Mộc)', '=', '休 (HƯU · Nghỉ)'],
      en: ['亻 (Person)', '+', '木 (Tree)', '=', '休 (Rest)'],
      ja: ['亻 (にんべん)', '+', '木 (き)', '=', '休 (やすむ)'],
    },
    chartTitle: {
      vi: 'So sánh tốc độ & độ bền nhớ sau 14 ngày',
      en: 'Learning Speed & 14-Day Recall Comparison',
      ja: '学習時間と14日後定着率の比較',
    },
    chartSubtitle: {
      vi: 'Học vẹt từng nét vs. Chiết tự bộ thủ + Hán Việt',
      en: 'Rote copying vs. Radical decomposition',
      ja: '単純な書き取り vs. 部首分解イメージ法',
    },
  },
  {
    id: 'strokes',
    num: '03',
    shortLabel: { vi: 'Số nét', en: 'Strokes', ja: '書き順' },
    icon: PenTool,
    accent: '#0369a1',
    accentBg: 'rgba(3, 105, 161, 0.10)',
    kanjiMotif: '1 → 2 → 3 → 4',
    statPill: {
      vi: '100% chuẩn KanjiVG',
      en: '100% KanjiVG strokes',
      ja: 'KanjiVG公式筆順',
    },
    frontTitle: {
      vi: 'Trí nhớ vận động (Motor Memory)',
      en: 'Motor Memory Stroke Order',
      ja: '運動記憶（正しい書き順）',
    },
    frontHook: {
      vi: 'Viết tay đúng thứ tự nét kích hoạt vùng não vận động — nhớ sâu gấp 3 lần chỉ nhìn bằng mắt.',
      en: 'Tracing authentic stroke order activates motor cortex pathways — 3× deeper than passive reading.',
      ja: '正しい筆順で手を動かすことで運動野が活性化し、見るだけの約3倍記憶に残ります。',
    },
    backBullets: {
      vi: [
        { label: 'Quy tắc vàng', text: 'Trên trước dưới sau · Trái trước phải sau · Ngang trước sổ sau · Đóng cửa cuối cùng.' },
        { label: 'Nhận diện chữ', text: 'Quen thứ tự nét giúp đọc được chữ viết tay và tra chữ vẽ tay cực nhanh.' },
        { label: 'Trong app', text: 'Đủ đánh số 1–2–3–4 trên 2.185 chữ + chế độ tự viết từ trí nhớ có chấm điểm nét.' },
      ],
      en: [
        { label: 'Core rules', text: 'Top-to-bottom · Left-to-right · Horizontal before vertical · Close frame last.' },
        { label: 'Payoff', text: 'Muscle memory makes handwriting recognition and distinguishing lookalikes effortless.' },
        { label: 'In app', text: 'Every one of 2,185 Kanji includes numbered 1–2–3–4 diagrams + stroke grading.' },
      ],
      ja: [
        { label: '基本原則', text: '上から下・左から右・横画が先で縦画が後・最後に枠を閉じる。' },
        { label: '効果', text: '字形バランスが整い、手書き文字の判読や手書き検索も正確になります。' },
        { label: 'アプリ活用', text: '全2,185字に1→2→3→4番号図と記憶書きテストを収録。' },
      ],
    },
    backFormula: {
      vi: ['Trên → Dưới', 'Trái → Phải', 'Ngang → Sổ', 'Đóng sau cùng'],
      en: ['Top → Bottom', 'Left → Right', 'Horiz → Vert', 'Close last'],
      ja: ['上 → 下', '左 → 右', '横 → 縦', '最後に閉じる'],
    },
    chartTitle: {
      vi: 'Tỷ lệ nhớ mặt chữ theo kênh tiếp nhận',
      en: 'Kanji Shape Retention by Study Channel',
      ja: '学習チャネル別の字形定着率',
    },
    chartSubtitle: {
      vi: 'Kết hợp nhìn + đọc + viết chuẩn nét tạo trí nhớ đa kênh',
      en: 'Combining visual + audio + correct stroke tracing',
      ja: '視覚＋音声＋正しい筆順のマルチチャネル効果',
    },
  },
  {
    id: 'recall',
    num: '04',
    shortLabel: { vi: 'Gõ nhớ', en: 'Recall', ja: '想起練習' },
    icon: Layers,
    accent: '#6d28d9',
    accentBg: 'rgba(109, 40, 217, 0.10)',
    kanjiMotif: 'gaku → がく',
    statPill: {
      vi: 'Chống ảo giác đã thuộc',
      en: 'Kills false familiarity',
      ja: '覚えたつもりを防止',
    },
    frontTitle: {
      vi: 'Active Recall & Gõ Romaji → Kana',
      en: 'Active Recall & Direct Typing',
      ja: 'アクティブリコール＆読み入力',
    },
    frontHook: {
      vi: 'Nhìn chữ thấy "quen quen" không có nghĩa là đã thuộc — chỉ khi tự gõ ra được mới thật sự nhớ!',
      en: 'Recognizing a Kanji feels easy, yet fails in exams — typing readings forces real retrieval.',
      ja: '見て「わかる気がする」だけでは不十分。自分で読みを入力して初めて定着します。',
    },
    backBullets: {
      vi: [
        { label: 'Hiệu ứng kiểm tra', text: 'Mỗi lần tự kéo đáp án từ trí nhớ giúp kết nối thần kinh bền gấp 3,8× đọc lại.' },
        { label: 'Học theo từ ghép', text: 'Gắn âm On/Kun vào từ thực dụng (学生・学ぶ) thay vì học rời rạc.' },
        { label: 'Trong app', text: 'Chế độ Gõ đáp án kiểu WaniKani tự đổi Romaji → ひらがな + Trắc nghiệm ngữ cảnh.' },
      ],
      en: [
        { label: 'Testing effect', text: 'Retrieving answers from scratch strengthens memory traces 3.8× more than re-reading.' },
        { label: 'Real context', text: 'Lock On/Kun readings inside practical compounds (学生・学ぶ) and JLPT sentences.' },
        { label: 'In app', text: 'WaniKani-style Romaji → ひらがな typing drills + JLPT grammar quizzes.' },
      ],
      ja: [
        { label: 'テスト効果', text: '思い出す負荷をかけることで、読み返すだけの約3.8倍の定着効果が得られます。' },
        { label: '文脈で覚える', text: '単体ではなく実用熟語（学生・学ぶ）と例文の中で音訓を使い分けます。' },
        { label: 'アプリ活用', text: 'ローマ字→ひらがな直接入力テスト＆JLPT文脈クイズを搭載。' },
      ],
    },
    backFormula: {
      vi: ['Nhìn chữ 学', '→', 'Tự gõ gaku', '→', 'がく (Học sinh 学生)'],
      en: ['See 学', '→', 'Type gaku', '→', 'がく (学生 student)'],
      ja: ['学を見る', '→', 'gakuと入力', '→', 'がく（学生）'],
    },
    chartTitle: {
      vi: 'Đọc thụ động vs. Tự truy xuất (Active Recall)',
      en: 'Passive Re-reading vs. Active Recall Over 30 Days',
      ja: '受動的な見直し vs. アクティブリコール（30日間）',
    },
    chartSubtitle: {
      vi: 'Khoảng cách nhớ nới rộng rõ rệt sau tuần đầu tiên',
      en: 'The retention gap widens dramatically after Week 1',
      ja: '1週間後から記憶の差が大きく開きます',
    },
  },
  {
    id: 'chunking',
    num: '05',
    shortLabel: { vi: 'Chia cụm', en: 'Chunking', ja: '分割学習' },
    icon: Flame,
    accent: '#b45309',
    accentBg: 'rgba(180, 83, 9, 0.10)',
    kanjiMotif: '待 ↔ 持',
    statPill: {
      vi: 'Điểm ngọt: 5 chữ / lượt',
      en: 'Sweet spot: 5 / session',
      ja: '最適ペース：1回5字',
    },
    frontTitle: {
      vi: 'Chia cụm 5 chữ & Sửa điểm yếu',
      en: '5-Kanji Chunking & Weakness Clinic',
      ja: '5字分割学習＆弱点クリニック',
    },
    frontHook: {
      vi: 'Nhồi 30 chữ 1 lúc khiến độ chính xác rơi xuống 36% — học cụm 5 chữ giúp giữ mức 92% nhẹ nhàng.',
      en: 'Cramming 30 Kanji drops accuracy to 36% — 5-Kanji micro-batches keep recall above 90%.',
      ja: '一度に30字詰め込むと正答率は36%へ低下。5字ずつの分割なら92%を維持できます。',
    },
    backBullets: {
      vi: [
        { label: 'Trí nhớ làm việc', text: 'Não chỉ xử lý mượt 4–7 đơn vị mới cùng lúc; vượt ngưỡng sẽ gây nhiễu chéo.' },
        { label: 'Chữa cặp hay nhầm', text: 'So sánh trực diện cặp na ná (待 chờ vs. 持 cầm) giúp hết nhầm vĩnh viễn.' },
        { label: 'Trong app', text: 'Mọi lỗi sai tự gom về Phòng khám điểm yếu & cập nhật ngay vào Ghi chú tiến độ.' },
      ],
      en: [
        { label: 'Working memory', text: 'Human working memory handles 4–7 new items cleanly before interference spikes.' },
        { label: 'Confusable pairs', text: 'Comparing lookalikes side-by-side (待 wait vs. 持 hold) eliminates repeat errors.' },
        { label: 'In app', text: 'Every mistake auto-routes to Weakness Clinic & updates your Study Notes.' },
      ],
      ja: [
        { label: 'ワーキングメモリ', text: '一度に処理できる新情報は4〜7個が限界。5字単位が最も効率的です。' },
        { label: '類似漢字対策', text: '似た漢字（待 vs 持）を並べて部首の違いを比較すると混同が消えます。' },
        { label: 'アプリ活用', text: '間違えた字は自動で弱点クリニックへ集約され、学習メモも即更新されます。' },
      ],
    },
    backFormula: {
      vi: ['5 chữ mới', '→', 'Quiz ngay', '→', 'Gom lỗi yếu', '→', 'Ôn dứt điểm'],
      en: ['5 new Kanji', '→', 'Quick quiz', '→', 'Log weak', '→', 'Clinic drill'],
      ja: ['新出5字', '→', '即クイズ', '→', '弱点抽出', '→', '集中復習'],
    },
    chartTitle: {
      vi: 'Độ chính xác theo số chữ nhồi trong 1 buổi',
      en: 'Recall Accuracy by New Kanji Batch Size',
      ja: '1回に学ぶ新出漢字数と正答率の関係',
    },
    chartSubtitle: {
      vi: 'Vùng xanh (5 chữ/lượt) là điểm tối ưu tránh quá tải não',
      en: 'The emerald zone (5 Kanji/session) prevents cognitive overload',
      ja: '緑ゾーン（1回5字）が脳の過負荷を防ぐ最適ライン',
    },
  },
];

// ========================================================
// BESPOKE INTERACTIVE SVG CHARTS (ONE PER METHOD)
// ========================================================

const SrsCurveChart: React.FC<{ lang: AppLanguage }> = ({ lang }) => {
  const milestones = [
    { day: 1, x: 54, srsY: 36, noSrsY: 108, srsPct: 96, noSrsPct: 48, label: { vi: 'Ngày 1', en: 'Day 1', ja: '1日目' } },
    { day: 4, x: 136, srsY: 34, noSrsY: 132, srsPct: 95, noSrsPct: 33, label: { vi: 'Ngày 4', en: 'Day 4', ja: '4日目' } },
    { day: 10, x: 230, srsY: 32, noSrsY: 146, srsPct: 94, noSrsPct: 25, label: { vi: 'Ngày 10', en: 'Day 10', ja: '10日目' } },
    { day: 25, x: 348, srsY: 34, noSrsY: 155, srsPct: 92, noSrsPct: 19, label: { vi: 'Ngày 25', en: 'Day 25', ja: '25日目' } },
  ];
  const [activeIdx, setActiveIdx] = useState(2);
  const active = milestones[activeIdx];

  return (
    <div className="method-chart-box">
      <svg viewBox="0 0 400 205" className="method-svg-chart" role="img" aria-label="SRS retention chart">
        <defs>
          <linearGradient id="srsFillGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {[
          { y: 26, lbl: '100%' },
          { y: 74, lbl: '70%' },
          { y: 122, lbl: '40%' },
          { y: 170, lbl: '10%' },
        ].map((g) => (
          <g key={g.lbl}>
            <line x1="38" y1={g.y} x2="386" y2={g.y} stroke="var(--border)" strokeDasharray="3 3" strokeWidth="1" />
            <text x="32" y={g.y + 3.5} textAnchor="end" fontSize="9.5" fill="var(--text-muted)" fontWeight="600">
              {g.lbl}
            </text>
          </g>
        ))}

        {/* Optimal retention band (80%+) */}
        <rect x="38" y="26" width="348" height="32" fill="rgba(16, 185, 129, 0.08)" rx="4" />

        {/* Forgetting curve (No SRS) — passes cleanly through all 4 milestone dots */}
        <path
          d="M 40 28 C 44 76, 48 100, 54 108 C 76 123, 106 129, 136 132 C 174 139, 204 144, 230 146 C 280 151, 322 154, 382 157"
          fill="none"
          stroke="#dc2626"
          strokeWidth="2.2"
          strokeDasharray="5 4"
          opacity="0.82"
        />

        {/* SRS Area fill */}
        <path
          d="M 40 28 Q 48 56 54 64 L 54 32 Q 95 68 136 66 L 136 30 Q 182 54 230 56 L 230 28 Q 290 48 348 49 L 348 28 Q 368 35 382 37 L 382 170 L 40 170 Z"
          fill="url(#srsFillGrad)"
        />

        {/* SRS Sawtooth Retention Curve */}
        <path
          d="M 40 28 Q 48 56 54 64 L 54 32 Q 95 68 136 66 L 136 30 Q 182 54 230 56 L 230 28 Q 290 48 348 49 L 348 28 Q 368 35 382 37"
          fill="none"
          stroke="#1d4ed8"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Vertical guide for selected milestone */}
        <line
          x1={active.x}
          y1="26"
          x2={active.x}
          y2="170"
          stroke="#1d4ed8"
          strokeWidth="1.2"
          strokeDasharray="2 2"
          opacity="0.55"
        />

        {/* Interactive milestone dots */}
        {milestones.map((m, i) => {
          const isSel = i === activeIdx;
          return (
            <g key={m.day} style={{ cursor: 'pointer' }} onClick={() => setActiveIdx(i)}>
              <circle cx={m.x} cy={m.noSrsY} r={isSel ? 5 : 3.5} fill="#dc2626" stroke="var(--surface)" strokeWidth="1.5" />
              <circle
                cx={m.x}
                cy={m.srsY - 4}
                r={isSel ? 7 : 5}
                fill={isSel ? '#1d4ed8' : 'var(--surface)'}
                stroke="#1d4ed8"
                strokeWidth="2.2"
              />
              <text
                x={m.x}
                y="188"
                textAnchor="middle"
                fontSize="10"
                fontWeight={isSel ? '800' : '600'}
                fill={isSel ? 'var(--accent)' : 'var(--text-muted)'}
              >
                {m.label[lang]}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="method-chart-readout">
        <div className="method-chart-legend">
          <span className="legend-dot-item">
            <i style={{ background: '#1d4ed8' }} />
            {lang === 'en' ? 'With SRS' : lang === 'ja' ? 'SRSあり' : 'Ôn đúng nhịp SRS'}:{' '}
            <strong style={{ color: '#1d4ed8' }}>{active.srsPct}%</strong>
          </span>
          <span className="legend-dot-item">
            <i style={{ background: '#dc2626' }} />
            {lang === 'en' ? 'No review' : lang === 'ja' ? '復習なし' : 'Không ôn'}:{' '}
            <strong style={{ color: '#dc2626' }}>{active.noSrsPct}%</strong>
          </span>
        </div>
        <span className="method-chart-pill">
          {active.label[lang]} · +{active.srsPct - active.noSrsPct}%
        </span>
      </div>
    </div>
  );
};

const RadicalsComparisonChart: React.FC<{ lang: AppLanguage }> = ({ lang }) => {
  const rows = [
    {
      label: lang === 'en' ? '14-day retention' : lang === 'ja' ? '14日後の定着率' : 'Độ nhớ sau 14 ngày',
      methodPct: 88,
      rotePct: 34,
      methodVal: '88%',
      roteVal: '34%',
    },
    {
      label: lang === 'en' ? 'Speed (Kanji / 15m)' : lang === 'ja' ? '15分あたりの習得数' : 'Tốc độ (chữ / 15 phút)',
      methodPct: 90,
      rotePct: 30,
      methodVal: lang === 'en' ? '12 kanji' : lang === 'ja' ? '12字' : '12 chữ',
      roteVal: lang === 'en' ? '4 kanji' : lang === 'ja' ? '4字' : '4 chữ',
    },
    {
      label: lang === 'en' ? 'Guess new compounds' : lang === 'ja' ? '未知熟語の推測力' : 'Đoán nghĩa chữ mới',
      methodPct: 82,
      rotePct: 22,
      methodVal: '82%',
      roteVal: '22%',
    },
  ];

  return (
    <div className="method-chart-box">
      <div className="radical-equation-strip">
        <span className="eq-tile jp-serif">亻</span>
        <span className="eq-op">+</span>
        <span className="eq-tile jp-serif">木</span>
        <span className="eq-op">=</span>
        <span className="eq-tile result jp-serif">休</span>
        <span className="eq-caption">
          {lang === 'en' ? 'Person + Tree = Rest' : lang === 'ja' ? '人＋木＝休む' : 'Người tựa cây = Nghỉ (HƯU)'}
        </span>
      </div>

      <div className="method-bars-stack">
        {rows.map((r) => (
          <div key={r.label} className="method-bar-group">
            <div className="method-bar-head">
              <span>{r.label}</span>
              <strong style={{ color: '#0f766e' }}>{r.methodVal}</strong>
            </div>
            <div className="method-dual-bar">
              <div className="method-bar-track">
                <div className="method-bar-fill" style={{ width: `${r.methodPct}%`, background: '#0f766e' }} />
              </div>
              <div className="method-bar-track faint">
                <div className="method-bar-fill" style={{ width: `${r.rotePct}%`, background: '#94a3b8' }} />
                <span className="method-bar-inline-val">{r.roteVal}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="method-chart-readout">
        <div className="method-chart-legend">
          <span className="legend-dot-item">
            <i style={{ background: '#0f766e' }} />
            {lang === 'en' ? 'Radicals + Meaning' : lang === 'ja' ? '部首分解法' : 'Chiết tự + Hán Việt'}
          </span>
          <span className="legend-dot-item">
            <i style={{ background: '#94a3b8' }} />
            {lang === 'en' ? 'Rote copying' : lang === 'ja' ? '単純暗記' : 'Học vẹt'}
          </span>
        </div>
      </div>
    </div>
  );
};

const MotorMemoryChart: React.FC<{ lang: AppLanguage }> = ({ lang }) => {
  const cols = [
    {
      label: lang === 'en' ? 'Look only' : lang === 'ja' ? '見るだけ' : 'Chỉ nhìn',
      pct: 28,
      color: '#94a3b8',
    },
    {
      label: lang === 'en' ? 'Look + Audio' : lang === 'ja' ? '見る＋音' : 'Nhìn + Đọc',
      pct: 54,
      color: '#38bdf8',
    },
    {
      label: lang === 'en' ? 'Random write' : lang === 'ja' ? '自己流書き' : 'Viết sai nét',
      pct: 64,
      color: '#60a5fa',
    },
    {
      label: lang === 'en' ? '1→2→3→4 Trace' : lang === 'ja' ? '正順なぞり' : 'Viết chuẩn nét',
      pct: 88,
      color: '#0369a1',
    },
  ];

  return (
    <div className="method-chart-box">
      <svg viewBox="0 0 400 198" className="method-svg-chart" role="img" aria-label="Motor memory recall chart">
        {[25, 50, 75, 100].map((v) => {
          const y = 160 - v * 1.3;
          return (
            <g key={v}>
              <line x1="36" y1={y} x2="386" y2={y} stroke="var(--border)" strokeDasharray="3 3" strokeWidth="1" />
              <text x="30" y={y + 3.5} textAnchor="end" fontSize="9.5" fill="var(--text-muted)" fontWeight="600">
                {v}%
              </text>
            </g>
          );
        })}

        {cols.map((c, idx) => {
          const barW = 54;
          const x = 58 + idx * 84;
          const h = c.pct * 1.3;
          const y = 160 - h;
          const isBest = idx === cols.length - 1;
          return (
            <g key={c.label}>
              <rect x={x} y={y} width={barW} height={h} rx="8" fill={c.color} opacity={isBest ? 1 : 0.85} />
              <text
                x={x + barW / 2}
                y={y - 7}
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="800"
                fill={isBest ? '#0369a1' : 'var(--text-secondary)'}
              >
                {c.pct}%
              </text>
              <text
                x={x + barW / 2}
                y="179"
                textAnchor="middle"
                fontSize="9.8"
                fontWeight={isBest ? '800' : '600'}
                fill={isBest ? 'var(--text)' : 'var(--text-muted)'}
              >
                {c.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="method-chart-readout">
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
          {lang === 'en'
            ? 'Motor memory boosts visual shape recall up to 3.1×'
            : lang === 'ja'
            ? '正しい筆順の運動記憶で見るだけの約3.1倍定着'
            : 'Trí nhớ vận động giúp nhớ hình khối chữ cao gấp 3,1× so với chỉ nhìn'}
        </span>
      </div>
    </div>
  );
};

const ActiveRecallChart: React.FC<{ lang: AppLanguage }> = ({ lang }) => {
  const days = [
    { lbl: lang === 'en' ? 'Day 1' : lang === 'ja' ? '1日目' : 'Ngày 1', x: 56, active: 86, passive: 79 },
    { lbl: lang === 'en' ? 'Day 7' : lang === 'ja' ? '7日目' : 'Ngày 7', x: 162, active: 80, passive: 41 },
    { lbl: lang === 'en' ? 'Day 14' : lang === 'ja' ? '14日目' : 'Ngày 14', x: 268, active: 77, passive: 28 },
    { lbl: lang === 'en' ? 'Day 30' : lang === 'ja' ? '30日目' : 'Ngày 30', x: 364, active: 74, passive: 19 },
  ];

  const yOf = (pct: number) => 162 - pct * 1.32;
  const activePath = days.map((d, i) => `${i === 0 ? 'M' : 'L'} ${d.x} ${yOf(d.active)}`).join(' ');
  const passivePath = days.map((d, i) => `${i === 0 ? 'M' : 'L'} ${d.x} ${yOf(d.passive)}`).join(' ');

  return (
    <div className="method-chart-box">
      <svg viewBox="0 0 400 198" className="method-svg-chart" role="img" aria-label="Active recall vs passive reading chart">
        {[20, 40, 60, 80, 100].map((v) => {
          const y = yOf(v);
          return (
            <g key={v}>
              <line x1="36" y1={y} x2="384" y2={y} stroke="var(--border)" strokeDasharray="3 3" strokeWidth="1" />
              <text x="30" y={y + 3.5} textAnchor="end" fontSize="9.5" fill="var(--text-muted)" fontWeight="600">
                {v}%
              </text>
            </g>
          );
        })}

        <path d={passivePath} fill="none" stroke="#94a3b8" strokeWidth="2.3" strokeDasharray="5 4" />
        <path d={activePath} fill="none" stroke="#6d28d9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

        {days.map((d) => (
          <g key={d.lbl}>
            <circle cx={d.x} cy={yOf(d.passive)} r="4" fill="#94a3b8" />
            <text x={d.x} y={yOf(d.passive) + 14} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-muted)">
              {d.passive}%
            </text>
            <circle cx={d.x} cy={yOf(d.active)} r="5.5" fill="#6d28d9" stroke="var(--surface)" strokeWidth="2" />
            <text x={d.x} y={yOf(d.active) - 9} textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#6d28d9">
              {d.active}%
            </text>
            <text x={d.x} y="183" textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--text-muted)">
              {d.lbl}
            </text>
          </g>
        ))}
      </svg>

      <div className="method-chart-readout">
        <div className="method-chart-legend">
          <span className="legend-dot-item">
            <i style={{ background: '#6d28d9' }} />
            {lang === 'en' ? 'Active Recall + Typing' : lang === 'ja' ? '想起＋入力テスト' : 'Gõ đáp án & Truy xuất chủ động'}
          </span>
          <span className="legend-dot-item">
            <i style={{ background: '#94a3b8' }} />
            {lang === 'en' ? 'Passive reading' : lang === 'ja' ? '見直すだけ' : 'Đọc lướt'}
          </span>
        </div>
        <span className="method-chart-pill" style={{ color: '#6d28d9', background: 'rgba(109, 40, 217, 0.1)' }}>
          3.8×
        </span>
      </div>
    </div>
  );
};

const ChunkingLoadChart: React.FC<{ lang: AppLanguage }> = ({ lang }) => {
  const batches = [
    { n: '5', pct: 92, x: 74, best: true },
    { n: '10', pct: 78, x: 158, best: false },
    { n: '15', pct: 64, x: 242, best: false },
    { n: '25+', pct: 38, x: 326, best: false },
  ];
  const yOf = (pct: number) => 160 - pct * 1.28;

  return (
    <div className="method-chart-box">
      <svg viewBox="0 0 400 198" className="method-svg-chart" role="img" aria-label="Chunking batch size accuracy chart">
        {/* Highlight sweet spot column */}
        <rect x="46" y="24" width="56" height="136" rx="10" fill="rgba(16, 185, 129, 0.10)" stroke="rgba(16, 185, 129, 0.3)" strokeDasharray="3 3" />

        {[25, 50, 75, 100].map((v) => {
          const y = yOf(v);
          return (
            <g key={v}>
              <line x1="36" y1={y} x2="382" y2={y} stroke="var(--border)" strokeDasharray="3 3" strokeWidth="1" />
              <text x="30" y={y + 3.5} textAnchor="end" fontSize="9.5" fill="var(--text-muted)" fontWeight="600">
                {v}%
              </text>
            </g>
          );
        })}

        <path
          d={`M ${batches[0].x} ${yOf(batches[0].pct)} Q 120 ${yOf(86)} ${batches[1].x} ${yOf(batches[1].pct)} T ${batches[2].x} ${yOf(batches[2].pct)} T ${batches[3].x} ${yOf(batches[3].pct)}`}
          fill="none"
          stroke="#b45309"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {batches.map((b) => (
          <g key={b.n}>
            <circle
              cx={b.x}
              cy={yOf(b.pct)}
              r={b.best ? 7 : 5}
              fill={b.best ? '#059669' : '#b45309'}
              stroke="var(--surface)"
              strokeWidth="2"
            />
            <text
              x={b.x}
              y={yOf(b.pct) - 10}
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill={b.best ? '#059669' : 'var(--text-secondary)'}
            >
              {b.pct}%
            </text>
            <text x={b.x} y="180" textAnchor="middle" fontSize="10" fontWeight={b.best ? '800' : '600'} fill={b.best ? '#059669' : 'var(--text-muted)'}>
              {lang === 'en' ? `${b.n} kanji` : lang === 'ja' ? `${b.n}字` : `${b.n} chữ`}
            </text>
          </g>
        ))}
      </svg>

      <div className="method-chart-readout">
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
          {lang === 'en'
            ? 'Sweet spot: 5 new Kanji/batch keeps accuracy > 90%'
            : lang === 'ja'
            ? '1回5字ペースが正答率90%超えの最適ライン'
            : 'Mốc tối ưu 5 chữ/lượt giữ độ chính xác trên 90%'}
        </span>
        <span className="method-chart-pill" style={{ color: '#059669', background: 'rgba(16, 185, 129, 0.12)' }}>
          {lang === 'en' ? 'Optimal' : lang === 'ja' ? '最適' : 'Tối ưu'}
        </span>
      </div>
    </div>
  );
};

// ========================================================
// MAIN EXPORTED INTERACTIVE DECK
// ========================================================

export const MethodShowcaseDeck: React.FC<{ lang: AppLanguage }> = ({ lang }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [readIds, setReadIds] = useState<Record<string, boolean>>({});

  const card = METHOD_CARDS[activeIndex];
  const Icon = card.icon;
  const readCount = Object.values(readIds).filter(Boolean).length;

  const selectCard = (idx: number) => {
    const wrapped = (idx + METHOD_CARDS.length) % METHOD_CARDS.length;
    setActiveIndex(wrapped);
    setFlipped(false);
  };

  const toggleFlip = () => {
    setFlipped((prev) => {
      const next = !prev;
      if (next) {
        setReadIds((r) => ({ ...r, [card.id]: true }));
      }
      return next;
    });
  };

  return (
    <div className="card method-showcase-card" style={{ marginBottom: 20 }}>
      {/* Header + Read Progress */}
      <div className="method-showcase-header">
        <div>
          <h2 style={{ margin: '0 0 3px', fontSize: 16.5, fontWeight: 800 }}>
            {lang === 'en'
              ? '5 Science-Backed Methods — Interactive Flashcards & Charts'
              : lang === 'ja'
              ? '5つの科学的学習法 — フラッシュカード＆グラフ解説'
              : '5 phương pháp học Hán tự — Flashcard tương tác & Đồ thị'}
          </h2>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-muted)' }}>
            {lang === 'en'
              ? 'Tap any card to flip and explore the data behind how KanjiSensei works.'
              : lang === 'ja'
              ? 'カードをタップして裏返し、科学データとともに学習法をチェックしましょう。'
              : 'Bấm vào thẻ để lật xem bí quyết ngắn gọn và xem trực quan đồ thị khoa học bên cạnh.'}
          </p>
        </div>

        <div className="method-read-counter">
          <span>
            {lang === 'en'
              ? `${readCount}/${METHOD_CARDS.length} explored`
              : lang === 'ja'
              ? `${readCount}/${METHOD_CARDS.length} 確認済み`
              : `Đã lật ${readCount}/${METHOD_CARDS.length} thẻ`}
          </span>
        </div>
      </div>

      {/* 5 Numbered Pill Selector Tabs */}
      <div className="method-tab-strip" role="tablist">
        {METHOD_CARDS.map((m, idx) => {
          const TabIcon = m.icon;
          const isActive = idx === activeIndex;
          const isRead = Boolean(readIds[m.id]);
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`method-pill-tab ${isActive ? 'active' : ''}`}
              style={isActive ? { borderColor: m.accent, background: m.accentBg, color: m.accent } : undefined}
              onClick={() => selectCard(idx)}
            >
              <TabIcon size={14} />
              <span>{m.num} · {m.shortLabel[lang]}</span>
              {isRead && <Check size={12} color="#16a34a" />}
            </button>
          );
        })}
      </div>

      {/* Main Split Stage: Left 3D Flip Flashcard | Right Bespoke SVG Chart */}
      <div className="method-stage-grid">
        {/* Left: 3D Flippable Flashcard */}
        <div className="method-fc-col">
          <div
            className={`method-fc-scene ${flipped ? 'is-flipped' : ''}`}
            onClick={toggleFlip}
            role="button"
            tabIndex={0}
            data-testid="method-flashcard"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleFlip();
              }
            }}
          >
            <div className="method-fc-inner">
              {/* FRONT */}
              <div className="method-fc-face method-fc-front">
                <div className="method-fc-top">
                  <span className="method-fc-num" style={{ color: card.accent, background: card.accentBg }}>
                    <Icon size={14} /> {card.num} / 05
                  </span>
                  <span className="method-fc-stat" style={{ color: card.accent, background: card.accentBg }}>
                    {card.statPill[lang]}
                  </span>
                </div>

                <div className="method-fc-motif jp-serif" style={{ color: card.accent }}>
                  {card.kanjiMotif}
                </div>

                <h3 className="method-fc-title">{card.frontTitle[lang]}</h3>
                <p className="method-fc-hook">{card.frontHook[lang]}</p>

                <div className="method-fc-flip-hint">
                  <RotateCw size={13} />
                  <span>
                    {lang === 'en'
                      ? 'Tap card to flip for key takeaway'
                      : lang === 'ja'
                      ? 'タップしてポイントを見る'
                      : 'Bấm để lật thẻ xem bí quyết'}
                  </span>
                </div>
              </div>

              {/* BACK */}
              <div className="method-fc-face method-fc-back">
                <div className="method-fc-top">
                  <strong style={{ fontSize: 14, color: card.accent }}>
                    {card.num}. {card.frontTitle[lang]}
                  </strong>
                  <span className="method-fc-flip-badge">
                    <RotateCw size={11} />
                    {lang === 'en' ? 'Flip' : lang === 'ja' ? '戻す' : 'Lật lại'}
                  </span>
                </div>

                <div className="method-fc-bullets">
                  {card.backBullets[lang].map((b) => (
                    <div key={b.label} className="method-fc-bullet-row">
                      <span className="method-fc-bullet-tag" style={{ color: card.accent, background: card.accentBg }}>
                        {b.label}
                      </span>
                      <span className="method-fc-bullet-text">{b.text}</span>
                    </div>
                  ))}
                </div>

                <div className="method-fc-formula">
                  {card.backFormula[lang].map((step, i) => (
                    <span
                      key={`${step}-${i}`}
                      className={step === '→' || step === '+' || step === '=' ? 'formula-sep' : 'formula-chip'}
                    >
                      {step}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Prev / Flip / Next Controls */}
          <div className="method-fc-controls">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => selectCard(activeIndex - 1)}
            >
              <ChevronLeft size={15} />
              {lang === 'en' ? 'Prev' : lang === 'ja' ? '前へ' : 'Thẻ trước'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={toggleFlip}
              data-testid="method-flip-btn"
            >
              <RotateCw size={14} />
              {flipped
                ? lang === 'en'
                  ? 'Show Front'
                  : lang === 'ja'
                  ? '表面を見る'
                  : 'Xem mặt trước'
                : lang === 'en'
                ? 'Flip Card'
                : lang === 'ja'
                ? 'カードをめくる'
                : 'Lật thẻ xem chi tiết'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => selectCard(activeIndex + 1)}
            >
              {lang === 'en' ? 'Next' : lang === 'ja' ? '次へ' : 'Thẻ tiếp'}
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        {/* Right: Bespoke Interactive SVG Chart */}
        <div className="method-chart-col" data-testid="method-chart-panel">
          <div className="method-chart-header">
            <strong className="method-chart-title">{card.chartTitle[lang]}</strong>
            <span className="method-chart-sub">{card.chartSubtitle[lang]}</span>
          </div>

          {card.id === 'srs' && <SrsCurveChart lang={lang} />}
          {card.id === 'radicals' && <RadicalsComparisonChart lang={lang} />}
          {card.id === 'strokes' && <MotorMemoryChart lang={lang} />}
          {card.id === 'recall' && <ActiveRecallChart lang={lang} />}
          {card.id === 'chunking' && <ChunkingLoadChart lang={lang} />}
        </div>
      </div>
    </div>
  );
};
