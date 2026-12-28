import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  Download,
  Flame,
  KeyRound,
  Layers,
  Moon,
  PenTool,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react';
import { JLPT_LEVELS } from '../data';
import { changeOwnPassword } from '../engine/authClient';
import { exportStoreToJson } from '../engine/storage';
import { LanguageSwitcher, useI18n } from '../i18n';
import { AuthStorageMode, UserProfile } from '../types/auth';
import { JlptLevel } from '../types/kanji';
import { AppLanguage, LearnerStore, UserSettings } from '../types/tracking';

interface MethodsSettingsViewProps {
  store: LearnerStore;
  currentUser: UserProfile;
  storageMode: AuthStorageMode;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onImportStore: (imported: LearnerStore) => void;
  onLoadDemo: () => void;
  onResetAll: () => void;
}

const PROVEN_METHODS = [
  {
    icon: Brain,
    title: '1. SRS — Lặp lại ngắt quãng (Spaced Repetition)',
    badge: 'Đánh bại đường cong quên lãng',
    desc: 'Thuật toán SM-2 cải tiến tự động nhắc lại đúng lúc não chuẩn bị quên (10 phút → 1 ngày → 4 ngày → 10 ngày → 25 ngày → 60 ngày...). Bạn không bao giờ lãng phí thời gian ôn lại chữ đã thuộc lòng.',
  },
  {
    icon: Sparkles,
    title: '2. Chiết tự Bộ thủ + Âm Hán Việt (Heisig RTK + WaniKani)',
    badge: 'Nhanh gấp 3x cho người Việt',
    desc: 'Người Việt có lợi thế khổng lồ là Âm Hán Việt! Tách mọi chữ phức tạp thành 2–3 bộ thủ quen thuộc rồi ghép thành câu chuyện 3 giây (VD: 休 = Người 亻 tựa gốc cây 木 = HƯU / nghỉ ngơi).',
  },
  {
    icon: PenTool,
    title: '3. Motor Memory — Luyện viết từng bước 1 → 2 → 3 → 4',
    badge: 'Chuẩn nét KanjiVG Nhật Bản',
    desc: 'Viết theo đúng thứ tự nét kích hoạt trí nhớ vận động. App kiểm tra từng nét vẽ, báo lỗi ngay nếu viết ngược chiều hoặc sai thứ tự để hình khối chữ ăn sâu vào trí nhớ.',
  },
  {
    icon: Layers,
    title: '4. Active Recall & Học trong Ngữ cảnh Ngữ pháp',
    badge: 'Nhớ cách dùng thực dụng',
    desc: 'Thay vì nhìn thụ động, bạn phải tự kéo thông tin từ trí nhớ (Flashcard, chọn âm On/Kun trong từ ghép thật, điền chữ vào câu ngữ pháp JLPT N5–N1).',
  },
  {
    icon: Flame,
    title: '5. Chunking (5 chữ/lượt) & Chữa điểm yếu mục tiêu',
    badge: 'Xóa sạch điểm mù cá nhân',
    desc: 'Học nhóm nhỏ 5 chữ tránh quá tải nhận thức. Sau mỗi phiên học, hệ thống gom riêng chữ hay quên, cặp chữ hay nhầm (như 待 ↔ 持) vào Phòng khám điểm yếu để xử lý dứt điểm.',
  },
];

export const MethodsSettingsView: React.FC<MethodsSettingsViewProps> = ({
  store,
  currentUser,
  storageMode,
  onUpdateSettings,
  onImportStore,
  onLoadDemo,
  onResetAll,
}) => {
  const { t, lang } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importMsg, setImportMsg] = useState<string>('');
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pwSaving, setPwSaving] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<
    (Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }) | null
  >(null);
  const [pwaInstalled, setPwaInstalled] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setPwaInstalled(isStandalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(
        e as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
      );
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') setPwaInstalled(true);
    setDeferredPrompt(null);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPw.length < 6) {
      setPwMsg({ ok: false, text: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
      return;
    }
    if (newPw !== confirmPw) {
      setPwMsg({ ok: false, text: 'Mật khẩu xác nhận không khớp.' });
      return;
    }
    setPwSaving(true);
    try {
      await changeOwnPassword(curPw, newPw);
      setCurPw('');
      setNewPw('');
      setConfirmPw('');
      setPwMsg({ ok: true, text: 'Đổi mật khẩu tài khoản thành công!' });
    } catch (err) {
      setPwMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Không thể đổi mật khẩu.',
      });
    } finally {
      setPwSaving(false);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as LearnerStore;
        if (!parsed || typeof parsed !== 'object' || !parsed.progress) {
          setImportMsg('File không đúng định dạng sao lưu KanjiSensei.');
          return;
        }
        onImportStore(parsed);
        setImportMsg('Đã khôi phục toàn bộ lịch sử học tập thành công!');
      } catch {
        setImportMsg('Lỗi đọc file JSON. Vui lòng kiểm tra lại file sao lưu.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const methodsByLang =
    lang === 'en'
      ? [
          {
            icon: Brain,
            title: '1. SRS — Spaced Repetition (SM-2)',
            badge: 'Beats the forgetting curve',
            desc: 'Schedules reviews right before you forget (10m → 1d → 4d → 10d → 25d → 60d+), focusing effort strictly on Kanji you still need.',
          },
          {
            icon: Sparkles,
            title: '2. Radicals & Phonetic Families (RTK + WaniKani)',
            badge: '3x faster recall',
            desc: 'Breaks complex Kanji into 175 core radicals and 505 phonetic-radical groups so you learn related characters together without mixing them up.',
          },
          {
            icon: PenTool,
            title: '3. Motor Memory — 1 → 2 → 3 → 4 Stroke Order',
            badge: 'Official KanjiVG',
            desc: 'Interactive stroke-by-stroke tracing and memory writing drills evaluate direction and stroke order to lock shapes into muscle memory.',
          },
          {
            icon: Layers,
            title: '4. Active Recall & Typing (Romaji → Kana)',
            badge: 'True mastery',
            desc: 'Type readings directly (e.g. gaku → がく) and solve JLPT context questions so recognition never turns into false familiarity.',
          },
          {
            icon: Flame,
            title: '5. Chunking (5/session) & Weakness Clinic',
            badge: 'Zero blind spots',
            desc: 'Learn in bite-sized 5-Kanji batches. Every mistake is logged and automatically surfaced in your personal Weakness Clinic.',
          },
        ]
      : lang === 'ja'
      ? [
          {
            icon: Brain,
            title: '1. SRS（間隔反復アルゴリズム）',
            badge: '忘却曲線を克服',
            desc: '忘れる直前の最適なタイミング（10分 → 1日 → 4日 → 10日 → 25日…）で自動出題し、長期記憶へ定着させます。',
          },
          {
            icon: Sparkles,
            title: '2. 部首分解・同部首グループ学習',
            badge: '体系的に暗記',
            desc: '175の基本部首と505の類似・同音グループで関連漢字をまとめて整理し、混同を防ぎます。',
          },
          {
            icon: PenTool,
            title: '3. 正しい書き順（1 → 2 → 3 → 4）なぞり練習',
            badge: 'KanjiVG準拠',
            desc: '公式書き順番号とリアルタイム筆順チェックにより、手の動きで漢字の形をしっかり覚えられます。',
          },
          {
            icon: Layers,
            title: '4. アクティブリコール & ローマ字読み入力',
            badge: '実戦的な定着',
            desc: 'フラッシュカードに加え、読みの直接入力（例: gaku → がく）と文脈クイズで確かな実力を養います。',
          },
          {
            icon: Flame,
            title: '5. 5字ずつの分割学習 & 弱点クリニック',
            badge: '苦手を集中的に解消',
            desc: '1回5字の無理ないペースで学習。間違えた漢字や似た漢字ペアを自動で抽出し、重点的に復習できます。',
          },
        ]
      : PROVEN_METHODS;

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="page-title">{t('settingsTitle')}</h1>
          <p className="page-subtitle">{t('settingsSub')}</p>
        </div>
      </div>

      {/* 5 Proven Methods */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h2 style={{ margin: '0 0 14px', fontSize: 16.5, fontWeight: 800 }}>
          {lang === 'en'
            ? '5 Science-Backed Kanji Methods Built into KanjiSensei'
            : lang === 'ja'
            ? 'KanjiSensei に組み込まれた5つの科学的学習法'
            : '5 phương pháp học Hán tự nhanh – nhớ lâu được áp dụng trong KanjiSensei'}
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12 }}>
          {methodsByLang.map((m, idx) => {
            const Icon = m.icon;
            return (
              <div key={idx} className="card-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Icon size={18} color="var(--accent)" />
                  <span className="pill status-review" style={{ fontSize: 10.5 }}>
                    {m.badge}
                  </span>
                </div>
                <strong style={{ fontSize: 14 }}>{m.title}</strong>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{m.desc}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Settings & Long-Term Data Management */}
      <div className="equal-two-col">
        <div className="card">
          <h2 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 800 }}>{t('settingsPersonalTitle')}</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Display Language Selector */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{t('languageLabel')}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Tiếng Việt / English / 日本語
                </div>
              </div>
              <LanguageSwitcher
                variant="pills"
                onChangeExtra={(next: AppLanguage) => onUpdateSettings({ language: next })}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 5 }}>
                {t('displayName')}
              </label>
              <input
                className="input-box"
                style={{ width: '100%' }}
                value={store.settings.learnerName}
                onChange={(e) => onUpdateSettings({ learnerName: e.target.value })}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 5 }}>
                {t('targetJlptField')}
              </label>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {JLPT_LEVELS.map((lvl: JlptLevel) => (
                  <button
                    key={lvl}
                    type="button"
                    className={`tab-chip ${store.settings.targetJlpt === lvl ? 'active' : ''}`}
                    onClick={() => onUpdateSettings({ targetJlpt: lvl })}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 5 }}>
                  {t('settingsDailyNew')}
                </label>
                <input
                  type="number"
                  min={3}
                  max={25}
                  className="input-box"
                  style={{ width: '100%' }}
                  value={store.settings.dailyNewGoal}
                  onChange={(e) =>
                    onUpdateSettings({ dailyNewGoal: Math.max(3, Math.min(25, Number(e.target.value) || 5)) })
                  }
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 5 }}>
                  {t('settingsDailyRev')}
                </label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  className="input-box"
                  style={{ width: '100%' }}
                  value={store.settings.dailyReviewGoal}
                  onChange={(e) =>
                    onUpdateSettings({ dailyReviewGoal: Math.max(5, Math.min(100, Number(e.target.value) || 20)) })
                  }
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{t('settingsThemeTitle')}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {t('settingsThemeDesc')}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  onUpdateSettings({ theme: store.settings.theme === 'light' ? 'dark' : 'light' })
                }
              >
                {store.settings.theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
                {store.settings.theme === 'light' ? t('switchDark') : t('switchLight')}
              </button>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={store.settings.showHanVietHint}
                onChange={(e) => onUpdateSettings({ showHanVietHint: e.target.checked })}
              />
              <span>{t('showHintToggle')}</span>
            </label>
          </div>
        </div>

        <div className="card">
          <h2 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 800 }}>
            {t('settingsBackupTitle')}
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
            <button type="button" className="btn btn-indigo" onClick={() => exportStoreToJson(store)}>
              <Download size={16} /> {t('exportJsonBtn')}
            </button>

            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
            <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
              <Upload size={16} /> {t('importJsonBtn')}
            </button>

            {importMsg && (
              <div className="card-subtle" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--jade)' }}>
                {importMsg}
              </div>
            )}

            <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '8px 0' }} />

            <button type="button" className="btn btn-secondary" onClick={onLoadDemo}>
              <Sparkles size={15} /> {t('loadDemoBtn')}
            </button>

            {!confirmReset ? (
              <button
                type="button"
                className="btn btn-ghost"
                style={{ color: 'var(--danger)' }}
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw size={15} /> {t('resetAllBtn')}
              </button>
            ) : (
              <div className="card-subtle" style={{ borderColor: 'var(--danger)' }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--danger)', marginBottom: 8 }}>
                  {t('resetAllBtn')}?
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      onResetAll();
                      setConfirmReset(false);
                    }}
                  >
                    {t('clear')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmReset(false)}>
                    {t('cancel')}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div style={{ marginTop: 18, fontSize: 11.5, color: 'var(--text-muted)' }}>
            <strong>{storageMode === 'server' ? 'Server DB (server/database.json)' : 'Offline Local DB'}</strong> · KanjiVG (CC BY-SA 3.0) & KANJIDIC2.
          </div>
        </div>
      </div>

      {/* Account Security & Password Change */}
      <div className="card" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <KeyRound size={18} color="var(--accent)" />
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
              {t('securityTitle', { user: currentUser.username })}
            </h2>
          </div>
          <span className={`pill ${currentUser.role === 'admin' ? 'status-mastered' : 'status-review'}`}>
            <ShieldCheck size={12} />
            {currentUser.role === 'admin' ? t('adminRoleAdmin') : t('adminRoleLearner')}
          </span>
        </div>

        <form onSubmit={handlePasswordChange} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12, alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 5 }}>
              {t('curPassword')}
            </label>
            <input
              type="password"
              className="input-box"
              style={{ width: '100%' }}
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              required
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 5 }}>
              {t('newPassword')}
            </label>
            <input
              type="password"
              className="input-box"
              style={{ width: '100%' }}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              required
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 5 }}>
              {t('confirmNewPassword')}
            </label>
            <input
              type="password"
              className="input-box"
              style={{ width: '100%' }}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={pwSaving}>
            <KeyRound size={15} /> {t('changePasswordBtn')}
          </button>
        </form>

        {pwMsg && (
          <div
            className="card-subtle"
            style={{
              marginTop: 12,
              fontSize: 12.5,
              fontWeight: 700,
              color: pwMsg.ok ? 'var(--jade)' : 'var(--danger)',
              borderColor: pwMsg.ok ? 'var(--jade)' : 'var(--danger)',
            }}
          >
            {pwMsg.text}
          </div>
        )}
      </div>

      {/* PWA Install Card for iPhone / iPad / Android / Desktop */}
      <div className="card" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Smartphone size={18} color="var(--accent)" />
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
              {t('pwaTitle')}
            </h2>
          </div>
          <span className={`pill ${pwaInstalled ? 'status-mastered' : 'status-review'}`}>
            {pwaInstalled ? t('pwaInstalled') : t('pwaReady')}
          </span>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
          {lang === 'en'
            ? 'Install KanjiSensei to your home screen for a full-screen native app experience, offline caching, and automatic server leaderboard sync.'
            : lang === 'ja'
            ? 'ホーム画面に追加すると、ネイティブアプリのように全画面で快適に利用でき、オフライン学習やランキング同期にも対応します。'
            : 'Cài KanjiSensei ra màn hình chính để mở toàn màn hình như ứng dụng gốc, dùng mượt kể cả khi rớt mạng tạm thời, và tự động đồng bộ Bảng xếp hạng + Thông báo chung khi có kết nối Server.'}
        </p>

        {deferredPrompt && !pwaInstalled && (
          <div style={{ marginBottom: 12 }}>
            <button type="button" className="btn btn-primary" onClick={handleInstallPwa}>
              <Smartphone size={15} /> {t('pwaInstallNow')}
            </button>
          </div>
        )}

        <div className="equal-two-col" style={{ marginBottom: 0 }}>
          <div className="card-subtle">
            <strong style={{ fontSize: 13, display: 'block', marginBottom: 4 }}>iPhone / iPad (Safari)</strong>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {lang === 'en' ? (
                <>
                  1. Open the app URL in <strong>Safari</strong>.<br />
                  2. Tap <strong>Share (↑)</strong> at the bottom.<br />
                  3. Tap <strong>“Add to Home Screen”</strong> → <strong>Add</strong>.
                </>
              ) : lang === 'ja' ? (
                <>
                  1. <strong>Safari</strong> でアプリを開きます。<br />
                  2. 下部の <strong>共有 (↑)</strong> をタップ。<br />
                  3. <strong>「ホーム画面に追加」</strong> → <strong>追加</strong> を選択。
                </>
              ) : (
                <>
                  1. Mở đường dẫn ứng dụng bằng <strong>Safari</strong>.<br />
                  2. Bấm nút <strong>Chia sẻ (↑)</strong> ở thanh dưới.<br />
                  3. Chọn <strong>“Thêm vào Màn hình chính”</strong> → bấm <strong>Thêm</strong>.
                </>
              )}
            </div>
          </div>
          <div className="card-subtle">
            <strong style={{ fontSize: 13, display: 'block', marginBottom: 4 }}>
              {lang === 'en' ? 'Android / Desktop (Chrome, Edge)' : lang === 'ja' ? 'Android / PC (Chrome・Edge)' : 'Android / Máy tính (Chrome, Edge)'}
            </strong>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {lang === 'en' ? (
                <>
                  1. Click the <strong>Install App (⊕)</strong> icon in the address bar or menu <strong>⋮</strong>.<br />
                  2. Choose <strong>“Install app / Add to Home screen”</strong>.<br />
                  3. Launch the Navy <strong>漢</strong> icon right from your screen.
                </>
              ) : lang === 'ja' ? (
                <>
                  1. アドレスバーの <strong>インストール (⊕)</strong> または <strong>⋮</strong> メニューを開く。<br />
                  2. <strong>「アプリをインストール」</strong> を選択。<br />
                  3. ホーム画面のネイビー <strong>漢</strong> アイコンから直接起動。
                </>
              ) : (
                <>
                  1. Bấm biểu tượng <strong>Cài đặt ứng dụng (⊕)</strong> trên thanh địa chỉ hoặc menu <strong>⋮</strong>.<br />
                  2. Chọn <strong>“Cài đặt ứng dụng / Thêm vào màn hình chính”</strong>.<br />
                  3. Mở biểu tượng chữ <strong>漢</strong> Xanh Navy trực tiếp ngoài màn hình.
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
