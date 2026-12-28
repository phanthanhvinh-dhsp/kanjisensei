import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  Layers,
  LogIn,
  PenTool,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { ALL_KANJI, JLPT_LEVELS, KANJI_BY_LEVEL } from '../data';
import { loginAccount, registerAccount } from '../engine/authClient';
import { LanguageSwitcher, useI18n } from '../i18n';
import { AuthSession, AuthStorageMode } from '../types/auth';
import { JlptLevel } from '../types/kanji';

interface AuthViewProps {
  storageMode: AuthStorageMode;
  onAuthenticated: (session: AuthSession) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ storageMode, onAuthenticated }) => {
  const { t, locale } = useI18n();
  const [mode, setMode] = useState<'login' | 'register'>('login');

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
      setError('Vui lòng nhập đầy đủ tên đăng nhập/email và mật khẩu.');
      return;
    }
    setSubmitting(true);
    try {
      const session = await loginAccount(identifier.trim(), loginPassword);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(username.trim())) {
      setError('Username must be 3–24 ASCII chars (letters, numbers, ., _, -).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Invalid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirm) {
      setError('Passwords do not match.');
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
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">
        {/* Left Brand Showcase */}
        <section className="auth-hero">
          <div className="auth-hero-top">
            <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
              <div className="brand-seal" style={{ width: 48, height: 48, fontSize: 25 }}>
                漢
              </div>
              <div>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em' }}>
                  KanjiSensei
                </div>
                <div style={{ fontSize: 12.5, opacity: 0.8 }}>
                  {t('authSub', { count: ALL_KANJI.length.toLocaleString(locale) })}
                </div>
              </div>
            </div>

            <h1 className="auth-hero-title">{t('authHeroTitle')}</h1>
            <p className="auth-hero-desc">{t('authHeroDesc')}</p>

            <div className="auth-level-strip">
              {JLPT_LEVELS.map((lvl) => (
                <div key={lvl} className="auth-level-pill">
                  <strong>{lvl}</strong>
                  <span>{KANJI_BY_LEVEL[lvl].length}</span>
                </div>
              ))}
            </div>

            <div className="auth-feature-list">
              <div className="auth-feature-item">
                <PenTool size={17} />
                <span>{t('authFeat1')}</span>
              </div>
              <div className="auth-feature-item">
                <BookOpen size={17} />
                <span>{t('authFeat2')}</span>
              </div>
              <div className="auth-feature-item">
                <Layers size={17} />
                <span>{t('authFeat3')}</span>
              </div>
              <div className="auth-feature-item">
                <ShieldCheck size={17} />
                <span>{t('authFeat4')}</span>
              </div>
            </div>
          </div>

          <div className="auth-storage-badge">
            {storageMode === 'server' ? (
              <>
                <Database size={14} />
                <span>{t('storageServer')}</span>
              </>
            ) : (
              <>
                <HardDrive size={14} />
                <span>{t('storageLocal')}</span>
              </>
            )}
          </div>
        </section>

        {/* Right Interactive Auth Panel */}
        <section className="auth-form-panel">
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <LanguageSwitcher variant="pills" />
          </div>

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

          {error && (
            <div className="auth-alert error" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="auth-form">
              <div>
                <h2 style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 800 }}>
                  {t('loginTitle')}
                </h2>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                  {t('loginDesc')}
                </p>
              </div>

              <div className="form-field">
                <label htmlFor="login-identifier">{t('loginIdentifier')}</label>
                <input
                  id="login-identifier"
                  type="text"
                  className="input-box"
                  placeholder={t('loginIdentifierPh')}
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
                    placeholder={t('passwordPh')}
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

              <div className="auth-helper-box">
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 12.5 }}>
                  <CheckCircle2 size={15} color="var(--jade)" />
                  <span>{t('noAccountTitle')}</span>
                </div>
                <p style={{ margin: '4px 0 10px', fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {t('noAccountDesc')}
                </p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => switchMode('register')}
                >
                  <UserPlus size={14} /> {t('openRegisterBtn')}
                </button>
              </div>

              <div className="auth-admin-hint">
                <ShieldCheck size={14} />
                <span>
                  {t('adminHintPrefix')} <code>admin</code> {t('adminHintSuffix')}
                </span>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="auth-form">
              <div>
                <h2 style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 800 }}>
                  {t('regTitle')}
                </h2>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                  {t('regDesc')}
                </p>
              </div>

              <div className="form-field">
                <label htmlFor="reg-fullname">{t('fullName')}</label>
                <input
                  id="reg-fullname"
                  type="text"
                  className="input-box"
                  placeholder={t('fullNamePh')}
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
                    placeholder={t('usernamePh')}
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
                    placeholder="name@email.com"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-field">
                <label>{t('targetJlptLabel')}</label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {JLPT_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`tab-chip ${targetJlpt === lvl ? 'active' : ''}`}
                      onClick={() => setTargetJlpt(lvl)}
                    >
                      {lvl} ({KANJI_BY_LEVEL[lvl].length})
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
                      placeholder="••••••"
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
                    placeholder={t('confirmPasswordPh')}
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

              <div style={{ textAlign: 'center', fontSize: 12.5, color: 'var(--text-secondary)' }}>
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
