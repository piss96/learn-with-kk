import { Cpu, Download, Loader2 } from 'lucide-react';
import { t } from '../i18n/strings';
import type { AiEngineStatus, Language } from '../types/app';

interface AiStatusBarProps {
  status: AiEngineStatus;
  lang: Language;
  onPreloadModel: () => void;
}

export function AiStatusBar({ status, lang, onPreloadModel }: AiStatusBarProps) {
  const copy = t(lang);
  const isBusy = status.phase === 'loading' || status.phase === 'running';

  return (
    <div id="ai-engine-status-bar" className="glass-panel ai-status-bar">
      <div className="ai-status-left">
        <span
          className={`status-dot ${
            status.phase === 'ready'
              ? 'ready'
              : status.phase === 'loading' || status.phase === 'running'
              ? 'loading'
              : status.phase === 'error'
              ? 'error'
              : ''
          }`}
        />
        <div className="ai-status-text">
          <div className="ai-status-title">
            <Cpu size={14} />
            <span>
              {status.phase === 'ready'
                ? `${copy.aiReady} · ${status.backend.toUpperCase()}`
                : status.phase === 'running'
                ? copy.aiRunning
                : copy.aiIdle}
            </span>
          </div>
          <div className="ai-status-sub">
            {status.statusText || copy.aiHint}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {status.phase === 'loading' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="progress-track" role="progressbar" aria-valuenow={status.progress} aria-valuemin={0} aria-valuemax={100}>
              <div className="progress-fill" style={{ width: `${Math.max(4, status.progress)}%` }} />
            </div>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>{status.progress}%</span>
          </div>
        )}

        {(status.phase === 'idle' || status.phase === 'error') && (
          <button
            id="preload-ai-model-btn"
            type="button"
            className="btn btn-sm"
            onClick={onPreloadModel}
            disabled={isBusy}
          >
            <Download size={14} />
            <span>{copy.aiLoadBtn}</span>
          </button>
        )}

        {isBusy && <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />}
      </div>
    </div>
  );
}
