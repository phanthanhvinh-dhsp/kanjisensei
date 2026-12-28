import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Eye, EyeOff, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { JLPT_LEVELS } from '../data';
import { loginAccount, registerAccount } from '../engine/authClient';
import { useI18n } from '../i18n';
import { AuthSession, AuthStorageMode } from '../types/auth';
import { JlptLevel } from '../types/kanji';

interface AuthViewProps {
  storageMode: AuthStorageMode;
  onAuthenticated: (session: AuthSession) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ onAuthenticated }) => {
  const { lang, t } = useI18n();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [adminPortal, setAdminPortal] = useState<boolean>(() =>
    typeof window !== 'undefined' && /^#\/admin(?:[/?]|$)/.test(window.location.hash)
  );
  const sealTapRef = useRef<{ count: number; lastTs: number }>({ count: 0, lastTs: 0 });

  useEffect(() => {
    const onHashOrPop = () => {
      const isHiddenAdmin = /^#\/admin(?:[/?]|$)/.test(window.location.hash);
      setAdminPortal(isHiddenAdmin);
      if (isHiddenAdmin) setMode('login');
    };
    window.addEventListener('hashchange', onHashOrPop);
    window.addEventListener('popstate', onHashOrPop);
    return () => {
      window.removeEventListener('hashchange', onHashOrPop);
      window.removeEventListener('popstate', onHashOrPop);
    };
  }, []);

  const handleSealClick = () => {
    const now = Date.now();
    if (now - sealTapRef.current.lastTs > 2500) {
      sealTapRef.current = { count: 1, lastTs: now };
    } else {
      sealTapRef.current = { count: sealTapRef.current.count + 1, lastTs: now };
    }
    if (sealTapRef.current.count >= 5) {
      sealTapRef.current = { count: 0, lastTs: 0 };
      const next = !adminPortal;
      setAdminPortal(next);
      setMode('login');
      setError(null);
      try {
        window.history.replaceState(null, '', next ? '#/admin' : '#/');
      } catch {
        // ignore
      }
    }
  };

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Register form state
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [targetJlpt, setTargetJlpt] = useState<JlptLevel>('N5');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !loginPassword) {
      setError(
        lang === 'en'
          ? 'Please enter your username/email and password.'
          : lang === 'ja'
            ? 'ユーザー名またはメールとパスワードを入力してください。'
            : 'Vui lòng nhập tên đăng nhập và mật khẩu.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const session = await loginAccount(identifier.trim(), loginPassword);
      onAuthenticated(session);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Sign in failed.'
            : lang === 'ja'
              ? 'ログインに失敗しました。'
              : 'Đăng nhập thất bại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError(
        lang === 'en'
          ? 'Full name must be at least 2 characters.'
          : lang === 'ja'
            ? '氏名は2文字以上で入力してください。'
            : 'Họ và tên cần ít nhất 2 ký tự.'
      );
      return;
    }
    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(username.trim())) {
      setError(
        lang === 'en'
          ? 'Username must be 3–24 ASCII characters (letters, numbers, ., _, -).'
          : lang === 'ja'
            ? 'ユーザー名は半角英数字・._- の3〜24文字で入力してください。'
            : 'Tên đăng nhập gồm 3–24 ký tự không dấu (chữ, số, ., _, -).'
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(
        lang === 'en'
          ? 'Invalid email address.'
          : lang === 'ja'
            ? 'メールアドレスの形式が正しくありません。'
            : 'Địa chỉ email không hợp lệ.'
      );
      return;
    }
    if (regPassword.length < 6) {
      setError(
        lang === 'en'
          ? 'Password must be at least 6 characters.'
          : lang === 'ja'
            ? 'パスワードは6文字以上で入力してください。'
            : 'Mật khẩu cần tối thiểu 6 ký tự.'
      );
      return;
    }
    if (regPassword !== regConfirm) {
      setError(
        lang === 'en'
          ? 'Passwords do not match.'
          : lang === 'ja'
            ? '確認用パスワードが一致しません。'
            : 'Mật khẩu xác nhận không khớp.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const session = await registerAccount({
        fullName: fullName.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password: regPassword,
        targetJlpt,
      });
      onAuthenticated(session);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Registration failed.'
            : lang === 'ja'
              ? 'アカウント作成に失敗しました。'
              : 'Đăng ký thất bại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <section className="auth-form-panel">
          <div className="auth-brand-header">
            <div
              className="brand-seal"
              style={{ width: 38, height: 38, fontSize: 20, cursor: 'default', userSelect: 'none' }}
              onClick={handleSealClick}
            >
              漢
            </div>
            <span className="auth-brand-name">KanjiSensei</span>
          </div>

          {adminPortal ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                padding: '8px 12px',
                borderRadius: 10,
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                color: 'var(--accent)',
                fontSize: 13,
                fontWeight: 700,
              }}
              data-testid="hidden-admin-portal-banner"
            >
              <ShieldCheck size={15} />
              <span>
                {lang === 'en'
                  ? 'System Administrator'
                  : lang === 'ja'
                  ? 'システム管理者ログイン'
                  : 'Quản trị hệ thống'}
              </span>
            </div>
          ) : (
            <div className="auth-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={`auth-tab-btn ${mode === 'login' ? 'active' : ''}`}
                onClick={() => switchMode('login')}
              >
                <LogIn size={16} />
                <span>{t('tabLogin')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`auth-tab-btn ${mode === 'register' ? 'active' : ''}`}
                onClick={() => switchMode('register')}
              >
                <UserPlus size={16} />
                <span>{t('tabRegister')}</span>
              </button>
            </div>
          )}

          {error && (
            <div className="auth-alert error" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="auth-form">
              <div className="form-field">
                <label htmlFor="login-identifier">{t('loginIdentifier')}</label>
                <input
                  id="login-identifier"
                  type="text"
                  className="input-box"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="login-password">{t('password')}</label>
                <div className="password-wrap">
                  <input
                    id="login-password"
                    type={showLoginPw ? 'text' : 'password'}
                    className="input-box"
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="pw-toggle"
                    onClick={() => setShowLoginPw((v) => !v)}
                  >
                    {showLoginPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', padding: '12px 16px', fontSize: 14.5 }}
                disabled={submitting}
              >
                <LogIn size={17} />
                {submitting ? t('authenticating') : t('loginBtn')}
              </button>

              <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
                {adminPortal ? (
                  <button
                    type="button"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent)',
                      fontWeight: 700,
                      padding: 0,
                      textDecoration: 'underline',
                    }}
                    onClick={() => {
                      setAdminPortal(false);
                      setError(null);
                      try {
                        window.history.replaceState(null, '', '#/');
                      } catch {
                        // ignore
                      }
                    }}
                  >
                    {lang === 'en'
                      ? 'Back to learner sign in'
                      : lang === 'ja'
                      ? '学習者ログインに戻る'
                      : 'Quay lại đăng nhập học viên'}
                  </button>
                ) : (
                  <>
                    {t('noAccountTitle')}{' '}
                    <button
                      type="button"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent)',
                        fontWeight: 700,
                        padding: 0,
                        textDecoration: 'underline',
                      }}
                      onClick={() => switchMode('register')}
                    >
                      {t('tabRegister')}
                    </button>
                  </>
                )}
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="auth-form">
              <div className="form-field">
                <label htmlFor="reg-fullname">{t('fullName')}</label>
                <input
                  id="reg-fullname"
                  type="text"
                  className="input-box"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="form-two-col">
                <div className="form-field">
                  <label htmlFor="reg-username">{t('username')}</label>
                  <input
                    id="reg-username"
                    type="text"
                    className="input-box"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="reg-email">{t('email')}</label>
                  <input
                    id="reg-email"
                    type="email"
                    className="input-box"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-field">
                <label>{t('targetJlptLabel')}</label>
                <div className="auth-jlpt-grid">
                  {JLPT_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`tab-chip auth-jlpt-chip ${targetJlpt === lvl ? 'active' : ''}`}
                      onClick={() => setTargetJlpt(lvl)}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-two-col">
                <div className="form-field">
                  <label htmlFor="reg-password">{t('passwordMin')}</label>
                  <div className="password-wrap">
                    <input
                      id="reg-password"
                      type={showRegPw ? 'text' : 'password'}
                      className="input-box"
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="pw-toggle"
                      onClick={() => setShowRegPw((v) => !v)}
                    >
                      {showRegPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
                <div className="form-field">
                  <label htmlFor="reg-confirm">{t('confirmPassword')}</label>
                  <input
                    id="reg-confirm"
                    type={showRegPw ? 'text' : 'password'}
                    className="input-box"
                    autoComplete="new-password"
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', padding: '12px 16px', fontSize: 14.5 }}
                disabled={submitting}
              >
                <UserPlus size={17} />
                {submitting ? t('creatingAccount') : t('regBtn')}
              </button>

              <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
                {t('alreadyHaveAcc')}{' '}
                <button
                  type="button"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--accent)',
                    fontWeight: 700,
                    padding: 0,
                    textDecoration: 'underline',
                  }}
                  onClick={() => switchMode('login')}
                >
                  {t('backToLogin')}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
};
