import { useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { CreditsFooter } from './components/CreditsFooter';
import { HistorySidebar } from './components/HistorySidebar';
import { HomeSection } from './components/HomeSection';
import { HomeworkSection } from './components/HomeworkSection';
import { OfficeSection } from './components/OfficeSection';
import { ParticleBackground } from './components/ParticleBackground';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { t } from './i18n/strings';
import {
  editOfficeDocWithAi,
  generateOfficeDocWithAi,
  getInitialAiStatus,
  probeCloudAiStatus,
  solveHomeworkWithAi,
} from './services/aiModelService';
import {
  consumeDailyQuota,
  deleteUserProject,
  getDailyQuota,
  getSavedSessionUser,
  getTodayKey,
  loadUserProjects,
  logCollectedAiUsage,
  saveUserProject,
  signOutAccount,
  updateUserProfile,
} from './services/firebaseService';
import {
  DAILY_EDIT_LIMIT,
  DAILY_GENERATION_LIMIT,
  type ActiveSection,
  type AiEngineStatus,
  type DailyQuota,
  type HomeworkEntry,
  type Language,
  type OfficeDocument,
  type OfficeFormat,
  type StudioProject,
  type ThemeMode,
  type UserProfile,
} from './types/app';

const THEME_STORAGE_KEY = 'kkstudio_theme';
const LANG_STORAGE_KEY = 'kkstudio_lang';

function createFreshProject(index: number, lang: Language): StudioProject {
  const now = Date.now();
  return {
    id: `proj_${crypto.randomUUID().slice(0, 10)}`,
    title: `${t(lang).projectDefaultName} ${index}`,
    createdAt: now,
    updatedAt: now,
    documents: [],
    homework: [],
  };
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'vi' ? 'vi' : 'en';
  });
  const [activeSection, setActiveSection] = useState<ActiveSection>('home');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => window.innerWidth > 960);

  const [user, setUser] = useState<UserProfile | null>(() => getSavedSessionUser());
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [quota, setQuota] = useState<DailyQuota>({
    date: getTodayKey(),
    generationsUsed: 0,
    editsUsed: 0,
  });

  const [aiStatus, setAiStatus] = useState<AiEngineStatus>(() => getInitialAiStatus());
  const [authOpen, setAuthOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const activeUid = user?.uid || 'guest_local';
  const copy = t(lang);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#07080b' : '#f4f6f9');
    }
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  }, [lang]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeSection]);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth <= 960) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    void probeCloudAiStatus(setAiStatus);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      const [loadedProjects, loadedQuota] = await Promise.all([
        loadUserProjects(activeUid),
        getDailyQuota(activeUid),
      ]);
      if (cancelled) return;
      if (loadedProjects.length > 0) {
        setProjects(loadedProjects);
        setActiveProjectId((prev) =>
          prev && loadedProjects.some((p) => p.id === prev) ? prev : loadedProjects[0].id
        );
      } else {
        const starter = createFreshProject(1, lang);
        setProjects([starter]);
        setActiveProjectId(starter.id);
        await saveUserProject(activeUid, starter);
      }
      setQuota(loadedQuota);
    };
    void hydrate();
    return () => {
      cancelled = true;
    };
    // Intentionally re-hydrate only when active account changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUid]);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0] || createFreshProject(1, lang);

  const persistProject = (updated: StudioProject) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === updated.id);
      const next = exists ? prev.map((p) => (p.id === updated.id ? updated : p)) : [updated, ...prev];
      return next.sort((a, b) => b.updatedAt - a.updatedAt);
    });
    void saveUserProject(activeUid, updated);
  };

  const handleCreateProject = () => {
    const fresh = createFreshProject(projects.length + 1, lang);
    setProjects((prev) => [fresh, ...prev]);
    setActiveProjectId(fresh.id);
    void saveUserProject(activeUid, fresh);
    if (activeSection === 'home') {
      setActiveSection('office');
    }
  };

  const handleDeleteProject = (projectId: string) => {
    void deleteUserProject(activeUid, projectId);
    setProjects((prev) => {
      const remaining = prev.filter((p) => p.id !== projectId);
      if (remaining.length === 0) {
        const fresh = createFreshProject(1, lang);
        setActiveProjectId(fresh.id);
        void saveUserProject(activeUid, fresh);
        return [fresh];
      }
      if (activeProjectId === projectId) {
        setActiveProjectId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleSelectProject = (projectId: string) => {
    setActiveProjectId(projectId);
    if (activeSection === 'home') {
      setActiveSection('office');
    }
  };

  const handleRecheckAi = () => {
    void probeCloudAiStatus(setAiStatus);
  };

  const handleAddDocument = (doc: OfficeDocument) => {
    const shouldRenameProject =
      activeProject.documents.length === 0 &&
      activeProject.homework.length === 0 &&
      activeProject.title.startsWith(copy.projectDefaultName);

    const updated: StudioProject = {
      ...activeProject,
      title: shouldRenameProject ? doc.title.slice(0, 44) : activeProject.title,
      activeDocId: doc.id,
      documents: [doc, ...activeProject.documents],
      updatedAt: Date.now(),
    };
    persistProject(updated);
  };

  const handleUpdateDocument = (doc: OfficeDocument) => {
    const updated: StudioProject = {
      ...activeProject,
      documents: activeProject.documents.map((d) => (d.id === doc.id ? doc : d)),
      updatedAt: Date.now(),
    };
    persistProject(updated);
  };

  const handleRemoveDocument = (docId: string) => {
    const remaining = activeProject.documents.filter((d) => d.id !== docId);
    const updated: StudioProject = {
      ...activeProject,
      documents: remaining,
      activeDocId: remaining[0]?.id,
      updatedAt: Date.now(),
    };
    persistProject(updated);
  };

  const handleGenerateOffice = async (format: OfficeFormat, prompt: string) => {
    const currentQuota = await getDailyQuota(activeUid);
    setQuota(currentQuota);
    if (currentQuota.generationsUsed >= DAILY_GENERATION_LIMIT) {
      throw new Error(copy.quotaExceededGen);
    }

    const generated = await generateOfficeDocWithAi({
      format,
      prompt,
      lang,
      onStatus: setAiStatus,
    });

    const consumed = await consumeDailyQuota(activeUid, 'generation');
    setQuota(consumed.quota);

    void logCollectedAiUsage(activeUid, {
      task: 'office_generate',
      format,
      promptPreview: prompt,
      lang,
    });

    handleAddDocument(generated);
  };

  const handleEditOffice = async (doc: OfficeDocument, instruction: string) => {
    const currentQuota = await getDailyQuota(activeUid);
    setQuota(currentQuota);
    if (currentQuota.editsUsed >= DAILY_EDIT_LIMIT) {
      throw new Error(copy.quotaExceededEdit);
    }

    const edited = await editOfficeDocWithAi({
      doc,
      instruction,
      lang,
      onStatus: setAiStatus,
    });

    const consumed = await consumeDailyQuota(activeUid, 'edit');
    setQuota(consumed.quota);

    void logCollectedAiUsage(activeUid, {
      task: 'office_edit',
      format: doc.format,
      promptPreview: instruction,
      lang,
    });

    handleUpdateDocument(edited);
  };

  const handleSolveHomework = async (
    question: string,
    imageDataUrl?: string,
    imageName?: string
  ): Promise<HomeworkEntry> => {
    void logCollectedAiUsage(activeUid, {
      task: 'homework_solve',
      promptPreview: question || `[Image: ${imageName || 'photo'}]`,
      hasImage: Boolean(imageDataUrl),
      lang,
    });

    const result = await solveHomeworkWithAi({
      question,
      imageDataUrl,
      lang,
      onStatus: setAiStatus,
    });

    const entry: HomeworkEntry = {
      id: `hw_${crypto.randomUUID().slice(0, 10)}`,
      question,
      imageDataUrl,
      imageName,
      answer: result.answer,
      whyAndHow: result.whyAndHow,
      modelLabel: result.modelLabel,
      createdAt: Date.now(),
    };

    const shouldRename =
      activeProject.documents.length === 0 &&
      activeProject.homework.length === 0 &&
      activeProject.title.startsWith(copy.projectDefaultName);

    const updated: StudioProject = {
      ...activeProject,
      title: shouldRename ? (question || imageName || 'Homework').slice(0, 44) : activeProject.title,
      homework: [entry, ...activeProject.homework],
      updatedAt: Date.now(),
    };
    persistProject(updated);
    return entry;
  };

  const handleDeleteHomeworkEntry = (entryId: string) => {
    const updated: StudioProject = {
      ...activeProject,
      homework: activeProject.homework.filter((h) => h.id !== entryId),
      updatedAt: Date.now(),
    };
    persistProject(updated);
  };

  const handleLogOut = () => {
    signOutAccount();
    setUser(null);
  };

  const handleSaveProfile = async (updatedProfile: UserProfile) => {
    const saved = await updateUserProfile(updatedProfile);
    setUser(saved);
  };

  return (
    <>
      <ParticleBackground theme={theme} />

      <div className="app-shell">
        <TopBar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          lang={lang}
          user={user}
          onOpenAuth={() => setAuthOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onLogOut={handleLogOut}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        />

        <div className="workspace-body">
          <HistorySidebar
            open={sidebarOpen}
            onCloseMobile={() => setSidebarOpen(false)}
            projects={projects}
            activeProjectId={activeProject.id}
            onSelectProject={handleSelectProject}
            onCreateProject={handleCreateProject}
            onDeleteProject={handleDeleteProject}
            quota={quota}
            lang={lang}
          />

          <main className={`main-stage ${sidebarOpen ? '' : 'sidebar-collapsed'}`}>
            <div className="stage-inner" key={activeSection}>
              {activeSection === 'home' && (
                <HomeSection
                  lang={lang}
                  user={user}
                  aiStatus={aiStatus}
                  onRecheckAi={handleRecheckAi}
                  onNavigate={setActiveSection}
                  onOpenAuth={() => setAuthOpen(true)}
                />
              )}

              {activeSection === 'office' && (
                <OfficeSection
                  project={activeProject}
                  lang={lang}
                  quota={quota}
                  aiStatus={aiStatus}
                  onRecheckAi={handleRecheckAi}
                  onGenerateWithAi={handleGenerateOffice}
                  onEditWithAi={handleEditOffice}
                  onAddDocument={handleAddDocument}
                  onUpdateDocument={handleUpdateDocument}
                  onSelectDocument={(docId) =>
                    persistProject({ ...activeProject, activeDocId: docId })
                  }
                  onRemoveDocument={handleRemoveDocument}
                />
              )}

              {activeSection === 'homework' && (
                <HomeworkSection
                  project={activeProject}
                  lang={lang}
                  aiStatus={aiStatus}
                  onRecheckAi={handleRecheckAi}
                  onSolveHomework={handleSolveHomework}
                  onDeleteHomeworkEntry={handleDeleteHomeworkEntry}
                />
              )}
            </div>

            <CreditsFooter lang={lang} />
          </main>
        </div>
      </div>

      <AuthModal
        open={authOpen}
        lang={lang}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={(loggedInUser) => setUser(loggedInUser)}
      />

      <SettingsModal
        key={`${user?.uid || 'none'}-${settingsOpen ? 'open' : 'closed'}`}
        open={settingsOpen}
        user={user}
        quota={quota}
        theme={theme}
        lang={lang}
        onChangeTheme={setTheme}
        onChangeLang={setLang}
        onSaveProfile={handleSaveProfile}
        onClose={() => setSettingsOpen(false)}
      />
    </>
  );
}

export default App;
