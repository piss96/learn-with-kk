import { useEffect, useState } from 'react';
import { CreditsFooter } from './components/CreditsFooter';
import { FunSection } from './components/FunSection';
import { HistorySidebar } from './components/HistorySidebar';
import { HomeSection } from './components/HomeSection';
import { HomeworkSection } from './components/HomeworkSection';
import { LessonSection } from './components/LessonSection';
import { LoginPage } from './components/LoginPage';
import { OfficeSection, type OfficeGeneratePayload } from './components/OfficeSection';
import { ParticleBackground } from './components/ParticleBackground';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { t } from './i18n/strings';
import {
  askLessonCoachWithAi,
  editOfficeDocWithAi,
  generateFunGamePackWithAi,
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
  type FunGamePack,
  type HomeworkEntry,
  type Language,
  type LessonEntry,
  type LessonFocus,
  type OfficeDocument,
  type StudioProject,
  type ThemeMode,
  type UserProfile,
} from './types/app';

const THEME_STORAGE_KEY = 'kkstudio_theme';
const LANG_STORAGE_KEY = 'kkstudio_lang_v2';

function createFreshProject(index: number, lang: Language): StudioProject {
  const now = Date.now();
  return {
    id: `proj_${crypto.randomUUID().slice(0, 10)}`,
    title: `${t(lang).projectDefaultName} ${index}`,
    createdAt: now,
    updatedAt: now,
    documents: [],
    homework: [],
    lessons: [],
    funPacks: [],
  };
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'en' ? 'en' : 'vi';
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingFunTopic, setPendingFunTopic] = useState<string>('');

  const activeUid = user?.uid || '';
  const copy = t(lang);

  const handleChangeLang = (nextLang: Language) => {
    setLang(nextLang);
    localStorage.setItem(LANG_STORAGE_KEY, nextLang);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#07080b' : '#f4f6f9');
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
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
    if (!activeUid) return;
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

  const isProjectEmptyDefault = (p: StudioProject) =>
    (p.documents?.length || 0) === 0 &&
    (p.homework?.length || 0) === 0 &&
    (p.lessons?.length || 0) === 0 &&
    (p.funPacks?.length || 0) === 0 &&
    p.title.startsWith(copy.projectDefaultName);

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
      setActiveSection('lesson');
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
      setActiveSection('lesson');
    }
  };

  const handleRecheckAi = () => {
    void probeCloudAiStatus(setAiStatus);
  };

  /* -------------------- Office Handlers -------------------- */
  const handleAddDocument = (doc: OfficeDocument) => {
    const updated: StudioProject = {
      ...activeProject,
      title: isProjectEmptyDefault(activeProject) ? doc.title.slice(0, 44) : activeProject.title,
      activeDocId: doc.id,
      documents: [doc, ...(activeProject.documents || [])],
      updatedAt: Date.now(),
    };
    persistProject(updated);
  };

  const handleUpdateDocument = (doc: OfficeDocument) => {
    const updated: StudioProject = {
      ...activeProject,
      documents: (activeProject.documents || []).map((d) => (d.id === doc.id ? doc : d)),
      updatedAt: Date.now(),
    };
    persistProject(updated);
  };

  const handleRemoveDocument = (docId: string) => {
    const remaining = (activeProject.documents || []).filter((d) => d.id !== docId);
    const updated: StudioProject = {
      ...activeProject,
      documents: remaining,
      activeDocId: remaining[0]?.id,
      updatedAt: Date.now(),
    };
    persistProject(updated);
  };

  const handleGenerateOffice = async (payload: OfficeGeneratePayload) => {
    const currentQuota = await getDailyQuota(activeUid);
    setQuota(currentQuota);
    if (currentQuota.generationsUsed >= DAILY_GENERATION_LIMIT) {
      throw new Error(copy.quotaExceededGen);
    }

    const generated = await generateOfficeDocWithAi({
      format: payload.format,
      prompt: payload.prompt,
      designPrompt: payload.designPrompt,
      slideCount: payload.slideCount,
      includeImages: payload.includeImages,
      posterAspectRatio: payload.posterAspectRatio,
      lang,
      onStatus: setAiStatus,
    });

    const consumed = await consumeDailyQuota(activeUid, 'generation');
    setQuota(consumed.quota);

    void logCollectedAiUsage(activeUid, {
      task: 'office_generate',
      format: payload.format,
      promptPreview: payload.prompt,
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

  /* -------------------- Homework Handlers -------------------- */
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

    const updated: StudioProject = {
      ...activeProject,
      title: isProjectEmptyDefault(activeProject)
        ? (question || imageName || 'Homework').slice(0, 44)
        : activeProject.title,
      homework: [entry, ...(activeProject.homework || [])],
      updatedAt: Date.now(),
    };
    persistProject(updated);
    return entry;
  };

  const handleDeleteHomeworkEntry = (entryId: string) => {
    const updated: StudioProject = {
      ...activeProject,
      homework: (activeProject.homework || []).filter((h) => h.id !== entryId),
      updatedAt: Date.now(),
    };
    persistProject(updated);
  };

  /* -------------------- Lesson Handlers -------------------- */
  const handleAskLesson = async (
    topic: string,
    question: string,
    focus: LessonFocus
  ): Promise<LessonEntry> => {
    void logCollectedAiUsage(activeUid, {
      task: 'lesson_ask',
      promptPreview: `${topic}: ${question}`.slice(0, 300),
      lang,
    });

    const result = await askLessonCoachWithAi({
      topic,
      question,
      focus,
      lang,
      onStatus: setAiStatus,
    });

    const entry: LessonEntry = {
      id: `les_${crypto.randomUUID().slice(0, 10)}`,
      topic,
      question,
      focus,
      answer: result.answer,
      howToDo: result.howToDo,
      howToImprove: result.howToImprove,
      modelLabel: result.modelLabel,
      createdAt: Date.now(),
    };

    const updated: StudioProject = {
      ...activeProject,
      title: isProjectEmptyDefault(activeProject) ? topic.slice(0, 44) : activeProject.title,
      lessons: [entry, ...(activeProject.lessons || [])],
      updatedAt: Date.now(),
    };
    persistProject(updated);
    return entry;
  };

  const handleDeleteLesson = (lessonId: string) => {
    const updated: StudioProject = {
      ...activeProject,
      lessons: (activeProject.lessons || []).filter((l) => l.id !== lessonId),
      updatedAt: Date.now(),
    };
    persistProject(updated);
  };

  /* -------------------- Fun Handlers -------------------- */
  const handleGenerateFunPack = async (topic: string): Promise<FunGamePack> => {
    void logCollectedAiUsage(activeUid, {
      task: 'fun_generate',
      promptPreview: topic,
      lang,
    });

    const pack = await generateFunGamePackWithAi({
      topic,
      lang,
      onStatus: setAiStatus,
    });

    const updated: StudioProject = {
      ...activeProject,
      title: isProjectEmptyDefault(activeProject) ? topic.slice(0, 44) : activeProject.title,
      funPacks: [pack, ...(activeProject.funPacks || [])],
      updatedAt: Date.now(),
    };
    persistProject(updated);
    return pack;
  };

  const handleDeleteFunPack = (packId: string) => {
    const updated: StudioProject = {
      ...activeProject,
      funPacks: (activeProject.funPacks || []).filter((f) => f.id !== packId),
      updatedAt: Date.now(),
    };
    persistProject(updated);
  };

  const handlePracticeTopicInFun = (topic: string) => {
    setPendingFunTopic(topic);
    setActiveSection('fun');
  };

  const handleLogOut = () => {
    signOutAccount();
    setSettingsOpen(false);
    setProjects([]);
    setActiveProjectId(null);
    setPendingFunTopic('');
    setActiveSection('home');
    setUser(null);
  };

  const handleSaveProfile = async (updatedProfile: UserProfile) => {
    const saved = await updateUserProfile(updatedProfile);
    setUser(saved);
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  if (!user) {
    return (
      <>
        <ParticleBackground theme={theme} />
        <LoginPage
          lang={lang}
          onChangeLang={handleChangeLang}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onAuthenticated={(loggedInUser) => {
            setActiveSection('home');
            setUser(loggedInUser);
          }}
        />
      </>
    );
  }

  return (
    <>
      <ParticleBackground theme={theme} />

      <div className="app-shell">
        <TopBar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          lang={lang}
          onChangeLang={handleChangeLang}
          user={user}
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
            <div className={`stage-inner ${activeSection === 'office' ? 'office-wide' : ''}`} key={activeSection}>
              {activeSection === 'home' && (
                <HomeSection
                  lang={lang}
                  aiStatus={aiStatus}
                  onRecheckAi={handleRecheckAi}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'lesson' && (
                <LessonSection
                  project={activeProject}
                  lang={lang}
                  aiStatus={aiStatus}
                  onRecheckAi={handleRecheckAi}
                  onAskLesson={handleAskLesson}
                  onDeleteLesson={handleDeleteLesson}
                  onPracticeTopicInFun={handlePracticeTopicInFun}
                />
              )}

              {activeSection === 'fun' && (
                <FunSection
                  project={activeProject}
                  lang={lang}
                  aiStatus={aiStatus}
                  topicDraft={pendingFunTopic}
                  onChangeTopicDraft={setPendingFunTopic}
                  onRecheckAi={handleRecheckAi}
                  onGenerateFunPack={handleGenerateFunPack}
                  onDeleteFunPack={handleDeleteFunPack}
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
            </div>

            <CreditsFooter lang={lang} />
          </main>
        </div>
      </div>

      <SettingsModal
        key={`${user.uid}-${settingsOpen ? 'open' : 'closed'}`}
        open={settingsOpen}
        user={user}
        quota={quota}
        theme={theme}
        lang={lang}
        onChangeTheme={setTheme}
        onChangeLang={handleChangeLang}
        onSaveProfile={handleSaveProfile}
        onClose={() => setSettingsOpen(false)}
      />
    </>
  );
}

export default App;
