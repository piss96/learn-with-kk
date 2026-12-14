import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  BookOpenCheck,
  FileSpreadsheet,
  Gamepad2,
  Home,
  LogOut,
  Moon,
  PanelLeft,
  Settings,
  Sun,
} from 'lucide-react';
import { t } from '../i18n/strings';
import type { ActiveSection, Language, ThemeMode, UserProfile } from '../types/app';

interface TopBarProps {
  activeSection: ActiveSection;
  onSelectSection: (section: ActiveSection) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  lang: Language;
  onChangeLang: (lang: Language) => void;
  user: UserProfile;
  onOpenSettings: () => void;
  onLogOut: () => void;
  onToggleSidebar: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function TopBar({
  activeSection,
  onSelectSection,
  theme,
  onToggleTheme,
  lang,
  onChangeLang,
  user,
  onOpenSettings,
  onLogOut,
  onToggleSidebar,
}: TopBarProps) {
  const copy = t(lang);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  return (
    <header className="topbar" role="banner">
      <div className="topbar-left">
        <button
          id="toggle-sidebar-btn"
          type="button"
          className="icon-btn"
          onClick={onToggleSidebar}
          aria-label="Toggle history sidebar"
          title={copy.historyTitle}
        >
          <PanelLeft size={18} />
        </button>
        <button
          id="brand-home-btn"
          type="button"
          className="brand-btn"
          onClick={() => onSelectSection('home')}
        >
          <span className="brand-mark">KK</span>
          <span className="brand-label">{copy.brand}</span>
        </button>
      </div>

      {/* Centered 5-section pill in exact order: Home, Lesson, Fun, Homework, Office */}
      <nav className="topbar-nav" aria-label="Main navigation">
        <button
          id="nav-home-btn"
          type="button"
          className={`nav-pill-btn ${activeSection === 'home' ? 'active' : ''}`}
          onClick={() => onSelectSection('home')}
        >
          <Home size={15} />
          <span>{copy.navHome}</span>
        </button>
        <button
          id="nav-lesson-btn"
          type="button"
          className={`nav-pill-btn ${activeSection === 'lesson' ? 'active' : ''}`}
          onClick={() => onSelectSection('lesson')}
        >
          <BookOpen size={15} />
          <span>{copy.navLesson}</span>
        </button>
        <button
          id="nav-fun-btn"
          type="button"
          className={`nav-pill-btn ${activeSection === 'fun' ? 'active' : ''}`}
          onClick={() => onSelectSection('fun')}
        >
          <Gamepad2 size={15} />
          <span>{copy.navFun}</span>
        </button>
        <button
          id="nav-homework-btn"
          type="button"
          className={`nav-pill-btn ${activeSection === 'homework' ? 'active' : ''}`}
          onClick={() => onSelectSection('homework')}
        >
          <BookOpenCheck size={15} />
          <span>{copy.navHomework}</span>
        </button>
        <button
          id="nav-office-btn"
          type="button"
          className={`nav-pill-btn ${activeSection === 'office' ? 'active' : ''}`}
          onClick={() => onSelectSection('office')}
        >
          <FileSpreadsheet size={15} />
          <span>{copy.navOffice}</span>
        </button>
      </nav>

      {/* Top right: Language switch (VI/EN) -> Theme switch -> Profile picture */}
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

        <div className="avatar-menu-wrap" ref={menuRef}>
          <button
            id="profile-avatar-btn"
            type="button"
            className="avatar-btn"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
            title={user.displayName}
          >
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.displayName} className="avatar-img" />
            ) : (
              <span
                className="avatar-initials"
                style={{ background: user.avatarTone || '#272c38' }}
              >
                {getInitials(user.displayName)}
              </span>
            )}
          </button>

          {menuOpen && (
            <div
              id="profile-dropdown-menu"
              className="glass-panel-strong avatar-dropdown"
              role="menu"
            >
              <div className="avatar-dropdown-head">
                <div className="avatar-dropdown-name">{user.displayName}</div>
                <div className="avatar-dropdown-email">{user.email}</div>
              </div>
              <button
                id="dropdown-settings-btn"
                type="button"
                className="dropdown-item-btn"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSettings();
                }}
              >
                <Settings size={15} />
                <span>{copy.settings}</span>
              </button>
              <button
                id="dropdown-logout-btn"
                type="button"
                className="dropdown-item-btn danger"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onLogOut();
                }}
              >
                <LogOut size={15} />
                <span>{copy.logOut}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
