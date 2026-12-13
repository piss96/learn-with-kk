import React, { useState } from 'react';
import { Cpu, Database, Layers, Mail, ShieldCheck } from 'lucide-react';
import { t } from '../i18n/translations';
import {
  hasNativeFirebaseAuthConfig,
  logInWithEmail,
  signInWithOAuthProvider,
  signUpWithEmail,
} from '../services/firebaseService';
import type { Language, UserProfile } from '../types/app';

interface AuthStudioPageProps {
  lang: Language;
  onAuthenticated: (user: UserProfile) => void;
  onOpenFirebaseConfig: () => void;
}

export const AuthStudioPage: React.FC<AuthStudioPageProps> = ({
  lang,
  onAuthenticated,
  onOpenFirebaseConfig,
}) => {
  const [isSignUp, setIsSignUp] = useState(true);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Interactive OAuth sheet when Firebase Web apiKey hasn't been added yet
  const [oauthPromptProvider, setOauthPromptProvider] = useState<'google' | 'apple' | null>(null);
  const [oauthEmail, setOauthEmail] = useState('');
  const [oauthName, setOauthName] = useState('');

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const user = isSignUp
        ? await signUpWithEmail(displayName, email, password)
        : await logInWithEmail(email, password);
      onAuthenticated(user);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleOAuthClick = async (provider: 'google' | 'apple') => {
    setErrorMsg(null);
    if (hasNativeFirebaseAuthConfig()) {
      setBusy(true);
      try {
        const user = await signInWithOAuthProvider(provider);
        onAuthenticated(user);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : `${provider} sign-in failed`);
      } finally {
        setBusy(false);
      }
    } else {
      setOauthPromptProvider(provider);
      setOauthName(provider === 'google' ? 'Google Learner' : 'Apple Learner');
      setOauthEmail('');
    }
  };

  const handleConfirmFallbackOAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oauthPromptProvider) return;
    if (!oauthEmail.includes('@')) {
      setErrorMsg(lang === 'vi' ? 'Vui lòng nhập email hợp lệ.' : 'Please enter a valid email.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const user = await signInWithOAuthProvider(oauthPromptProvider, {
        email: oauthEmail,
        displayName: oauthName,
      });
      setOauthPromptProvider(null);
      onAuthenticated(user);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page" id="auth-studio-main">
      <section className="auth-showcase">
        <span className="hero-eyebrow">{t(lang, 'freeOpenSourceBadge')}</span>
        <h1 className="hero-headline">{t(lang, 'heroTitle')}</h1>
        <p className="hero-lead">{t(lang, 'heroSubtitle')}</p>

        <div className="hero-artwork-frame">
          <img
            src="/images/flow-studio-cover.jpg"
            alt="Learn with KK open-source local AI studio tactile workspace"
          />
        </div>

        <div className="hero-pillars">
          <div className="hero-pillar">
            <div className="hero-pillar-title">
              <Cpu size={16} style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'localAiFeatureTitle')}</span>
            </div>
            <p className="hero-pillar-desc">{t(lang, 'localAiFeatureDesc')}</p>
          </div>

          <div className="hero-pillar">
            <div className="hero-pillar-title">
              <Layers size={16} style={{ color: 'var(--accent-warm)' }} />
              <span>{t(lang, 'flowFeatureTitle')}</span>
            </div>
            <p className="hero-pillar-desc">{t(lang, 'flowFeatureDesc')}</p>
          </div>
        </div>
      </section>

      <section className="auth-card" aria-label="Authentication">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h2 style={{ fontSize: 22 }}>
            {isSignUp ? t(lang, 'authCreateAccount') : t(lang, 'authWelcomeBack')}
          </h2>
          <span
            style={{
              fontSize: 12,
              color: 'var(--accent-sage)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Database size={13} />
            {t(lang, 'firebaseConnected')}
          </span>
        </div>

        {errorMsg && (
          <div className="alert-banner alert-error" id="auth-error-banner">
            {errorMsg}
          </div>
        )}

        {/* Google & Apple Sign-In Buttons */}
        <div className="oauth-stack">
          <button
            type="button"
            id="btn-oauth-google"
            className="oauth-btn"
            disabled={busy}
            onClick={() => handleOAuthClick('google')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            <span>{t(lang, 'continueWithGoogle')}</span>
          </button>

          <button
            type="button"
            id="btn-oauth-apple"
            className="oauth-btn"
            disabled={busy}
            onClick={() => handleOAuthClick('apple')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
            </svg>
            <span>{t(lang, 'continueWithApple')}</span>
          </button>
        </div>

        <div className="auth-divider">{t(lang, 'orWithEmail')}</div>

        {/* Email & Password Sign Up / Log In Form */}
        <form className="auth-form" id="auth-email-form" onSubmit={handleEmailSubmit}>
          {isSignUp && (
            <div className="field-group">
              <label className="field-label" htmlFor="input-display-name">
                {t(lang, 'displayNameLabel')}
              </label>
              <input
                id="input-display-name"
                type="text"
                className="input-text"
                placeholder={t(lang, 'displayNamePlaceholder')}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="input-email">
              {t(lang, 'emailLabel')}
            </label>
            <input
              id="input-email"
              type="email"
              className="input-text"
              placeholder={t(lang, 'emailPlaceholder')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="input-password">
              {t(lang, 'passwordLabel')}
            </label>
            <input
              id="input-password"
              type="password"
              className="input-text"
              placeholder={t(lang, 'passwordPlaceholder')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <button
            type="submit"
            id="btn-auth-submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '12px 18px', marginTop: 4 }}
            disabled={busy}
          >
            <Mail size={15} />
            <span>{isSignUp ? t(lang, 'signUpBtn') : t(lang, 'signInBtn')}</span>
          </button>
        </form>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            id="btn-toggle-auth-mode"
            className="btn btn-ghost"
            style={{ fontSize: 13 }}
            onClick={() => {
              setIsSignUp((v) => !v);
              setErrorMsg(null);
            }}
          >
            {isSignUp ? t(lang, 'authSwitchToLogin') : t(lang, 'authSwitchToSignup')}
          </button>

          <button
            type="button"
            id="btn-inline-firebase-cfg"
            className="btn btn-ghost"
            style={{ fontSize: 12, color: 'var(--ink-tertiary)' }}
            onClick={onOpenFirebaseConfig}
          >
            <ShieldCheck size={13} />
            <span>{t(lang, 'configureFirebaseAuth')}</span>
          </button>
        </div>
      </section>

      {/* OAuth Profile Confirmation / Firebase Key Helper Modal */}
      {oauthPromptProvider && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 460 }}>
            <h3 style={{ fontSize: 19 }}>
              {oauthPromptProvider === 'google' ? t(lang, 'continueWithGoogle') : t(lang, 'continueWithApple')}
            </h3>
            <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
              {lang === 'vi'
                ? 'Nhập email tài khoản của bạn để đăng nhập và đồng bộ trực tiếp lên Firebase Realtime Database (hoặc thêm Firebase Web API Key để bật cửa sổ OAuth popup gốc).'
                : 'Enter your account email to sign in and sync directly with Firebase Realtime Database (or add your Firebase Web API Key anytime for native OAuth popups).'}
            </p>
            <form onSubmit={handleConfirmFallbackOAuth} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field-group">
                <label className="field-label" htmlFor="oauth-name-input">
                  {t(lang, 'displayNameLabel')}
                </label>
                <input
                  id="oauth-name-input"
                  className="input-text"
                  value={oauthName}
                  onChange={(e) => setOauthName(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="oauth-email-input">
                  {oauthPromptProvider === 'google' ? 'Google Email' : 'Apple ID Email'}
                </label>
                <input
                  id="oauth-email-input"
                  type="email"
                  className="input-text"
                  placeholder={oauthPromptProvider === 'google' ? 'you@gmail.com' : 'you@icloud.com'}
                  value={oauthEmail}
                  onChange={(e) => setOauthEmail(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setOauthPromptProvider(null);
                    onOpenFirebaseConfig();
                  }}
                >
                  {t(lang, 'configureFirebaseAuth')}
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setOauthPromptProvider(null)}
                  >
                    {t(lang, 'cancelBtn')}
                  </button>
                  <button type="submit" id="btn-confirm-oauth" className="btn btn-primary" disabled={busy}>
                    {oauthPromptProvider === 'google' ? 'Sign in (Google)' : 'Sign in (Apple)'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};
