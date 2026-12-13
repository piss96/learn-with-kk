import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Cpu,
  Database,
  Gamepad2,
  Globe,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import { t } from '../i18n/translations';
import { LOCAL_AI_MODELS, isWebGPUSupported } from '../services/localAiService';
import {
  DAILY_EDIT_LIMIT,
  DAILY_GENERATION_LIMIT,
  type DailyQuota,
  type Language,
  type LearningProject,
  type LocalAIEngineId,
  type ProjectSection,
  type ThemePreference,
  type UserProfile,
} from '../types/app';

interface TopNavBarProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  themePref: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
  user: UserProfile | null;
  onSignOut: () => void;
  activeProject: LearningProject | null;
  onBackToProjects: () => void;
  activeSection: ProjectSection;
  onChangeSection: (sec: ProjectSection) => void;
  activeEngineId: LocalAIEngineId;
  engineLoadingStatus: { loading: boolean; text: string; pct: number };
  onSelectEngine: (id: LocalAIEngineId) => void;
  quota: DailyQuota | null;
  onOpenFirebaseConfig: () => void;
}

export const TopNavBar: React.FC<TopNavBarProps> = ({
  lang,
  onChangeLang,
  themePref,
  onChangeTheme,
  user,
  onSignOut,
  activeProject,
  onBackToProjects,
  activeSection,
  onChangeSection,
  activeEngineId,
  engineLoadingStatus,
  onSelectEngine,
  quota,
  onOpenFirebaseConfig,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [enginePopoverOpen, setEnginePopoverOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (engineRef.current && !engineRef.current.contains(e.target as Node)) {
        setEnginePopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const currentModel = LOCAL_AI_MODELS.find((m) => m.id === activeEngineId) || LOCAL_AI_MODELS[0];
  const webgpuOk = isWebGPUSupported();

  return (
    <header className="topbar" id="studio-topbar">
      <div className="topbar-left">
        {activeProject ? (
          <>
            <button
              type="button"
              id="btn-back-projects"
              className="btn btn-secondary"
              onClick={onBackToProjects}
              title={t(lang, 'backToProjects')}
            >
              <ArrowLeft size={15} />
              <span>{t(lang, 'backToProjects')}</span>
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontWeight: 700, fontSize: 15 }}>{activeProject.title}</span>
              <span style={{ fontSize: 11.5, color: 'var(--ink-tertiary)' }}>
                {activeProject.topics.slice(0, 3).join(' · ')}
              </span>
            </div>
          </>
        ) : (
          <a href="#top" className="brand-lockup" id="brand-home-link">
            <div className="brand-mark">KK</div>
            <div className="brand-text-col">
              <span className="brand-name">{t(lang, 'brandName')}</span>
              <span className="brand-sub">{t(lang, 'brandTag')}</span>
            </div>
          </a>
        )}
      </div>

      {activeProject && (
        <nav className="topbar-center" aria-label="Project Sections">
          <div className="flow-segmented" id="project-section-switcher">
            <button
              type="button"
              id="tab-section-learn"
              className={`flow-segment-btn ${activeSection === 'learn' ? 'active' : ''}`}
              onClick={() => onChangeSection('learn')}
            >
              <BookOpen size={15} />
              <span>{t(lang, 'sectionLearn')}</span>
            </button>
            <button
              type="button"
              id="tab-section-play"
              className={`flow-segment-btn ${activeSection === 'play' ? 'active' : ''}`}
              onClick={() => onChangeSection('play')}
            >
              <Gamepad2 size={15} />
              <span>{t(lang, 'sectionPlay')}</span>
            </button>
            <button
              type="button"
              id="tab-section-create"
              className={`flow-segment-btn ${activeSection === 'create' ? 'active' : ''}`}
              onClick={() => onChangeSection('create')}
            >
              <Sparkles size={15} />
              <span>{t(lang, 'sectionCreate')}</span>
            </button>
          </div>
        </nav>
      )}

      <div className="topbar-right">
        {user && quota && (
          <div
            className="chip"
            id="daily-quota-badge"
            title={t(lang, 'quotaSustainabilityNote')}
            style={{ gap: 8 }}
          >
            <span>
              Gen:{' '}
              <strong style={{ color: 'var(--ink-primary)' }}>
                {DAILY_GENERATION_LIMIT - quota.generationsUsed}/{DAILY_GENERATION_LIMIT}
              </strong>
            </span>
            <span style={{ opacity: 0.4 }}>|</span>
            <span>
              Edit:{' '}
              <strong style={{ color: 'var(--ink-primary)' }}>
                {DAILY_EDIT_LIMIT - quota.editsUsed}/{DAILY_EDIT_LIMIT}
              </strong>
            </span>
          </div>
        )}

        {/* Local AI Engine Picker */}
        <div style={{ position: 'relative' }} ref={engineRef}>
          <button
            type="button"
            id="btn-local-ai-engine"
            className="btn btn-secondary"
            onClick={() => setEnginePopoverOpen((v) => !v)}
          >
            <Cpu size={15} style={{ color: 'var(--accent-primary)' }} />
            <span>
              {engineLoadingStatus.loading
                ? `${engineLoadingStatus.pct}%`
                : currentModel.name.replace(' Instruct', '')}
            </span>
          </button>

          {enginePopoverOpen && (
            <div className="dropdown-popover" id="popover-local-ai" style={{ width: 340 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, fontSize: 13.5 }}>{t(lang, 'localEngineLabel')}</span>
                <span className={`chip ${webgpuOk ? 'chip-sage' : 'chip-warm'}`}>
                  {webgpuOk ? 'WebGPU Ready' : 'CPU / WASM Mode'}
                </span>
              </div>
              {engineLoadingStatus.loading && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${engineLoadingStatus.pct}%` }} />
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                    {engineLoadingStatus.text}
                  </span>
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {LOCAL_AI_MODELS.map((m) => {
                  const active = m.id === activeEngineId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      id={`select-model-${m.id}`}
                      onClick={() => {
                        onSelectEngine(m.id);
                        if (m.id === 'instant-local') setEnginePopoverOpen(false);
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: active ? 'var(--accent-primary-soft)' : 'var(--bg-elevated)',
                        border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 3,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{m.name}</span>
                        <span style={{ fontSize: 11, color: 'var(--ink-tertiary)' }}>{m.sizeLabel}</span>
                      </div>
                      <span style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                        {m.runtime} · {m.bilingualScore}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Main Studio Menu: Light/Dark/System, Language (EN/VI), Firebase & Account */}
        <div style={{ position: 'relative' }} ref={menuRef}>
          <button
            type="button"
            id="btn-studio-menu"
            className="btn-icon"
            aria-label={t(lang, 'menuTitle')}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <Settings size={17} />
          </button>

          {menuOpen && (
            <div className="dropdown-popover" id="popover-studio-menu">
              <div style={{ fontWeight: 700, fontSize: 14 }}>{t(lang, 'menuTitle')}</div>

              {/* Theme: Light / Dark / System */}
              <div className="field-group">
                <span className="field-label">{t(lang, 'themeLabel')}</span>
                <div className="flow-segmented" style={{ width: '100%', justifyContent: 'space-between' }}>
                  <button
                    type="button"
                    id="btn-theme-light"
                    className={`flow-segment-btn ${themePref === 'light' ? 'active' : ''}`}
                    style={{ flex: 1, justifyContent: 'center', padding: '6px 8px' }}
                    onClick={() => onChangeTheme('light')}
                  >
                    <Sun size={14} />
                    <span>{t(lang, 'themeLight')}</span>
                  </button>
                  <button
                    type="button"
                    id="btn-theme-dark"
                    className={`flow-segment-btn ${themePref === 'dark' ? 'active' : ''}`}
                    style={{ flex: 1, justifyContent: 'center', padding: '6px 8px' }}
                    onClick={() => onChangeTheme('dark')}
                  >
                    <Moon size={14} />
                    <span>{t(lang, 'themeDark')}</span>
                  </button>
                  <button
                    type="button"
                    id="btn-theme-system"
                    className={`flow-segment-btn ${themePref === 'system' ? 'active' : ''}`}
                    style={{ flex: 1, justifyContent: 'center', padding: '6px 8px' }}
                    onClick={() => onChangeTheme('system')}
                  >
                    <Monitor size={14} />
                    <span>{t(lang, 'themeSystem')}</span>
                  </button>
                </div>
              </div>

              {/* Language: English / Vietnamese */}
              <div className="field-group">
                <span className="field-label">
                  <Globe size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  {t(lang, 'languageLabel')}
                </span>
                <div className="flow-segmented" style={{ width: '100%' }}>
                  <button
                    type="button"
                    id="btn-lang-en"
                    className={`flow-segment-btn ${lang === 'en' ? 'active' : ''}`}
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => onChangeLang('en')}
                  >
                    {t(lang, 'langEn')}
                  </button>
                  <button
                    type="button"
                    id="btn-lang-vi"
                    className={`flow-segment-btn ${lang === 'vi' ? 'active' : ''}`}
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => onChangeLang('vi')}
                  >
                    {t(lang, 'langVi')}
                  </button>
                </div>
              </div>

              <button
                type="button"
                id="btn-open-firebase-config"
                className="btn btn-secondary"
                style={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => {
                  setMenuOpen(false);
                  onOpenFirebaseConfig();
                }}
              >
                <Database size={14} />
                <span>{t(lang, 'configureFirebaseAuth')}</span>
              </button>

              {user && (
                <div
                  style={{
                    paddingTop: 10,
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{user.displayName}</span>
                    <span style={{ fontSize: 11.5, color: 'var(--ink-tertiary)' }}>
                      {user.email} · {user.provider.toUpperCase()}
                    </span>
                  </div>
                  <button
                    type="button"
                    id="btn-sign-out"
                    className="btn btn-danger"
                    style={{ width: '100%' }}
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                  >
                    <LogOut size={14} />
                    <span>{t(lang, 'signOutBtn')}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
