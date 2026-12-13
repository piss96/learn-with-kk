import { useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import { t } from '../i18n/strings';
import { signInAccount, signUpAccount } from '../services/firebaseService';
import type { Language, UserProfile } from '../types/app';

interface AuthModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthModal({ open, lang, onClose, onAuthenticated }: AuthModalProps) {
  const copy = t(lang);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user =
        mode === 'signup'
          ? await signUpAccount(displayName, email, password)
          : await signInAccount(email, password);
      onAuthenticated(user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="auth-modal-overlay" className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
      <div className="glass-panel-strong modal-card">
        <div className="modal-head">
          <div>
            <h2 id="auth-modal-title">
              {mode === 'signup' ? copy.authTitleSignUp : copy.authTitleSignIn}
            </h2>
            <p className="modal-sub">{copy.authDesc}</p>
          </div>
          <button
            id="auth-modal-close-btn"
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <div id="auth-error-banner" className="alert-banner error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'signup' && (
            <div className="field-group">
              <label htmlFor="auth-name-input" className="field-label">
                {copy.displayNameLabel}
              </label>
              <input
                id="auth-name-input"
                type="text"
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
              className="glass-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="auth-password-input" className="field-label">
              {copy.passwordLabel}
            </label>
            <input
              id="auth-password-input"
              type="password"
              className="glass-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              minLength={6}
              required
            />
          </div>

          <button
            id="auth-submit-btn"
            type="submit"
            className="btn btn-primary"
            disabled={busy}
            style={{ marginTop: 4 }}
          >
            {busy && <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />}
            <span>{mode === 'signup' ? copy.signUp : copy.signIn}</span>
          </button>
        </form>

        <button
          id="auth-toggle-mode-btn"
          type="button"
          className="btn btn-sm"
          onClick={() => {
            setError('');
            setMode((prev) => (prev === 'signin' ? 'signup' : 'signin'));
          }}
        >
          {mode === 'signin' ? copy.switchToSignUp : copy.switchToSignIn}
        </button>
      </div>
    </div>
  );
}
