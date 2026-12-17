import { useState, type FormEvent } from 'react';
import {
  BookOpen,
  BookOpenCheck,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Gamepad2,
  Loader2,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { t } from '../i18n/strings';
import { signInAccount, signUpAccount } from '../services/firebaseService';
import type { Language, ThemeMode, UserProfile } from '../types/app';
import { evaluatePasswordStrength } from '../utils/security';
import { CreditsFooter } from './CreditsFooter';

interface LoginPageProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

export function LoginPage({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  onAuthenticated,
}: LoginPageProps) {
  const copy = t(lang);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pwStrength = mode === 'signup' ? evaluatePasswordStrength(password, lang) : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user =
        mode === 'signup'
          ? await signUpAccount(displayName, email, password, lang)
          : await signInAccount(email, password, lang);
      onAuthenticated(user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'vi'
          ? 'Đăng nhập thất bại. Vui lòng thử lại.'
          : 'Authentication failed. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="login-page" className="app-shell">
      <header className="topbar topbar-login" role="banner">
        <div className="topbar-left">
          <div className="brand-btn" style={{ cursor: 'default' }}>
            <span className="brand-mark">KK</span>
            <span className="brand-label">{copy.brand}</span>
          </div>
        </div>

        {/* Top-right: Vietnamese / English picker directly LEFT of Light/Dark switch */}
        <div className="topbar-right">
          <div
            id="lang-switch-group"
            className="lang-switch-pill"
            role="group"
            aria-label={copy.langSwitchAria}
          >
            <button
              id="lang-btn-vi"
              type="button"
              className={`lang-option-btn ${lang === 'vi' ? 'active' : ''}`}
              onClick={() => onChangeLang('vi')}
              aria-pressed={lang === 'vi'}
              title="Tiếng Việt"
            >
              VI
            </button>
            <button
              id="lang-btn-en"
              type="button"
              className={`lang-option-btn ${lang === 'en' ? 'active' : ''}`}
              onClick={() => onChangeLang('en')}
              aria-pressed={lang === 'en'}
              title="English"
            >
              EN
            </button>
          </div>

          <button
            id="theme-toggle-switch"
            type="button"
            className="theme-switch-btn"
            data-mode={theme}
            onClick={onToggleTheme}
            role="switch"
            aria-checked={theme === 'light'}
            aria-label={theme === 'dark' ? copy.lightMode : copy.darkMode}
            title={theme === 'dark' ? copy.lightMode : copy.darkMode}
          >
            <span className="theme-switch-track-icons" aria-hidden="true">
              <Moon size={12} />
              <Sun size={12} />
            </span>
            <span className="theme-switch-thumb">
              {theme === 'dark' ? <Moon size={13} /> : <Sun size={13} />}
            </span>
          </button>
        </div>
      </header>

      <main className="login-page-main">
        <div className="login-center-wrap">
          <section id="login-page-card" className="glass-panel-strong login-card">
            <div className="login-card-brand">
              <span className="brand-mark login-brand-mark">KK</span>
              <span className="pill-badge">
                <Sparkles size={12} />
                <span>{copy.loginWelcomeBadge}</span>
              </span>
            </div>

            <div className="login-card-heading">
              <h1>{mode === 'signup' ? copy.authTitleSignUp : copy.authTitleSignIn}</h1>
              <p>{copy.authDesc}</p>
            </div>

            <div className="login-mode-tabs" role="tablist" aria-label="Account mode">
              <button
                id="login-tab-signin"
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                className={`login-mode-tab ${mode === 'signin' ? 'active' : ''}`}
                onClick={() => {
                  setError('');
                  setMode('signin');
                }}
              >
                {copy.signIn}
              </button>
              <button
                id="login-tab-signup"
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                className={`login-mode-tab ${mode === 'signup' ? 'active' : ''}`}
                onClick={() => {
                  setError('');
                  setMode('signup');
                }}
              >
                {copy.signUp}
              </button>
            </div>

            {error && (
              <div id="auth-error-banner" className="alert-banner error" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="login-form">
              {mode === 'signup' && (
                <div className="field-group">
                  <label htmlFor="auth-name-input" className="field-label">
                    {copy.displayNameLabel}
                  </label>
                  <input
                    id="auth-name-input"
                    type="text"
                    autoComplete="name"
                    maxLength={64}
                    className="glass-input"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Huỳnh Khang"
                    required
                  />
                </div>
              )}

              <div className="field-group">
                <label htmlFor="auth-email-input" className="field-label">
                  {copy.emailLabel}
                </label>
                <input
                  id="auth-email-input"
                  type="email"
                  autoComplete="email"
                  maxLength={120}
                  className="glass-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@example.com"
                  required
                />
              </div>

              <div className="field-group">
                <label htmlFor="auth-password-input" className="field-label">
                  {copy.passwordLabel}
                </label>
                <div className="password-input-wrap">
                  <input
                    id="auth-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="glass-input"
                    style={{ paddingRight: 40 }}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? '••••••••' : '••••••'}
                    minLength={mode === 'signup' ? 8 : 6}
                    maxLength={128}
                    required
                  />
                  <button
                    id="auth-toggle-password-btn"
                    type="button"
                    className="password-eye-btn"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                {mode === 'signup' && pwStrength && password.length > 0 && (
                  <div className="pw-strength-box" aria-live="polite">
                    <div className="pw-strength-bars">
                      {[1, 2, 3, 4].map((lvl) => (
                        <span
                          key={lvl}
                          className={`pw-bar ${pwStrength.score >= lvl ? `lvl-${pwStrength.score}` : ''}`}
                        />
                      ))}
                    </div>
                    <div className="pw-strength-meta">
                      <span className="pw-strength-label">
                        <ShieldCheck size={12} /> {pwStrength.label}
                      </span>
                      <span className="pw-strength-hint">{pwStrength.hint}</span>
                    </div>
                  </div>
                )}
              </div>

              <button
                id="auth-submit-btn"
                type="submit"
                className="btn btn-primary login-submit-btn"
                disabled={busy}
              >
                {busy && <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />}
                <span>{mode === 'signup' ? copy.signUp : copy.signIn}</span>
              </button>
            </form>

            <div className="login-features-strip" aria-hidden="true">
              <span className="pill-badge">
                <BookOpen size={12} /> {copy.navLesson}
              </span>
              <span className="pill-badge">
                <Gamepad2 size={12} /> {copy.navFun}
              </span>
              <span className="pill-badge">
                <BookOpenCheck size={12} /> {copy.navHomework}
              </span>
              <span className="pill-badge">
                <FileSpreadsheet size={12} /> {copy.navOffice}
              </span>
            </div>

            <p className="login-subline">{copy.loginSubline}</p>
          </section>
        </div>

        <CreditsFooter lang={lang} />
      </main>
    </div>
  );
}
