import { Cloud, Loader2, RefreshCw } from 'lucide-react';
import { t } from '../i18n/strings';
import type { AiEngineStatus, Language } from '../types/app';

interface AiStatusBarProps {
  status: AiEngineStatus;
  lang: Language;
  onRecheck: () => void;
}

export function AiStatusBar({ status, lang, onRecheck }: AiStatusBarProps) {
  const copy = t(lang);
  const isBusy = status.phase === 'checking' || status.phase === 'running';

  const heading =
    status.phase === 'running'
      ? copy.aiRunning
      : status.phase === 'checking'
      ? copy.aiChecking
      : status.phase === 'error'
      ? copy.aiErrorTitle
      : `${copy.aiReady} · ${status.modelLabel}`;

  return (
    <div id="ai-engine-status-bar" className="glass-panel ai-status-bar">
      <div className="ai-status-left">
        <span
          className={`status-dot ${
            status.phase === 'ready'
              ? 'ready'
              : isBusy
              ? 'loading'
              : status.phase === 'error'
              ? 'error'
              : ''
          }`}
        />
        <div className="ai-status-text">
          <div className="ai-status-title">
            <Cloud size={14} />
            <span>{heading}</span>
          </div>
          <div className="ai-status-sub">
            {status.statusText || copy.aiHint}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span className="pill-badge" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem' }}>
          {status.backend === 'cloudflare'
            ? 'Cloudflare GPU'
            : status.backend === 'puter'
            ? 'Puter Cloud'
            : 'Cloud AI'}
        </span>

        {status.phase === 'error' && (
          <button
            id="recheck-ai-btn"
            type="button"
            className="btn btn-sm"
            onClick={onRecheck}
          >
            <RefreshCw size={13} />
            <span>{copy.aiRetryBtn}</span>
          </button>
        )}

        {isBusy && <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />}
      </div>
    </div>
  );
}
