import { BookOpen, FileText, Gamepad2, HelpCircle, Plus, X } from 'lucide-react';
import { t } from '../i18n/strings';
import {
  DAILY_EDIT_LIMIT,
  DAILY_GENERATION_LIMIT,
  type DailyQuota,
  type Language,
  type StudioProject,
} from '../types/app';

interface HistorySidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  projects: StudioProject[];
  activeProjectId: string | null;
  onSelectProject: (projectId: string) => void;
  onCreateProject: () => void;
  onDeleteProject: (projectId: string) => void;
  quota: DailyQuota;
  lang: Language;
}

export function HistorySidebar({
  open,
  onCloseMobile,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  quota,
  lang,
}: HistorySidebarProps) {
  const copy = t(lang);
  const gensLeft = Math.max(0, DAILY_GENERATION_LIMIT - quota.generationsUsed);
  const editsLeft = Math.max(0, DAILY_EDIT_LIMIT - quota.editsUsed);

  return (
    <>
      {open && (
        <div
          id="sidebar-mobile-backdrop"
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        id="history-sidebar"
        className={`glass-panel history-sidebar ${open ? '' : 'collapsed'}`}
        aria-label={copy.historyTitle}
      >
        <div className="sidebar-header">
          <span className="sidebar-title">{copy.historyTitle}</span>
          <span className="pill-badge" style={{ padding: '2px 8px', fontSize: '0.7rem' }}>
            {projects.length}
          </span>
        </div>

        <button
          id="sidebar-new-project-btn"
          type="button"
          className="new-project-btn"
          onClick={onCreateProject}
        >
          <Plus size={16} />
          <span>{copy.newProject}</span>
        </button>

        <div className="history-list" role="list">
          {projects.length === 0 ? (
            <div style={{ padding: '16px 8px', fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
              {copy.noProjects}
            </div>
          ) : (
            projects.map((project) => {
              const isActive = project.id === activeProjectId;
              return (
                <div
                  key={project.id}
                  className={`history-item ${isActive ? 'active' : ''}`}
                  role="listitem"
                >
                  <button
                    id={`history-select-${project.id}`}
                    type="button"
                    className="history-item-select"
                    onClick={() => {
                      onSelectProject(project.id);
                      if (window.innerWidth <= 960) onCloseMobile();
                    }}
                  >
                    <span className="history-item-title">{project.title}</span>
                    <span className="history-item-meta">
                      <span title={copy.navLesson} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <BookOpen size={11} /> {project.lessons?.length || 0}
                      </span>
                      <span title={copy.navFun} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Gamepad2 size={11} /> {project.funPacks?.length || 0}
                      </span>
                      <span title={copy.navHomework} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <HelpCircle size={11} /> {project.homework?.length || 0}
                      </span>
                      <span title={copy.navOffice} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <FileText size={11} /> {project.documents?.length || 0}
                      </span>
                    </span>
                  </button>

                  <button
                    id={`history-delete-${project.id}`}
                    type="button"
                    className="history-delete-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteProject(project.id);
                    }}
                    aria-label={`${copy.deleteProjectAria}: ${project.title}`}
                    title={copy.deleteProjectAria}
                  >
                    <X size={15} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="sidebar-footer">
          <div className="quota-mini-row">
            <span>{copy.genRemaining}</span>
            <span className="quota-mini-val">
              {gensLeft}/{DAILY_GENERATION_LIMIT}
            </span>
          </div>
          <div className="quota-mini-row">
            <span>{copy.editRemaining}</span>
            <span className="quota-mini-val">
              {editsLeft}/{DAILY_EDIT_LIMIT}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
