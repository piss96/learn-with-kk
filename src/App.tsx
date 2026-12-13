import React, { useEffect, useState } from 'react';
import { AuthStudioPage } from './components/AuthStudioPage';
import { CreateWorkspace } from './components/CreateWorkspace';
import { FirebaseConfigModal } from './components/FirebaseConfigModal';
import { LearnWorkspace } from './components/LearnWorkspace';
import { PlayWorkspace } from './components/PlayWorkspace';
import { ProjectsHubPage } from './components/ProjectsHubPage';
import { TopNavBar } from './components/TopNavBar';
import {
  deleteUserProject,
  getDailyQuota,
  getSavedSessionUser,
  getTodayKey,
  loadUserProjects,
  saveUserProject,
  signOutUser,
} from './services/firebaseService';
import { initializeLocalEngine } from './services/localAiService';
import type {
  DailyQuota,
  Language,
  LearningLevel,
  LearningProject,
  LocalAIEngineId,
  ProjectSection,
  ThemePreference,
  UserProfile,
} from './types/app';

export const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('lwkk_lang');
    return saved === 'vi' || saved === 'en' ? saved : 'en';
  });

  const [themePref, setThemePref] = useState<ThemePreference>(() => {
    const saved = localStorage.getItem('lwkk_theme_pref');
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'dark';
  });

  const [user, setUser] = useState<UserProfile | null>(() => getSavedSessionUser());
  const [projects, setProjects] = useState<LearningProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<ProjectSection>('learn');

  const [quota, setQuota] = useState<DailyQuota>({
    date: getTodayKey(),
    generationsUsed: 0,
    editsUsed: 0,
  });

  const [activeEngineId, setActiveEngineId] = useState<LocalAIEngineId>('instant-local');
  const [engineStatus, setEngineStatus] = useState<{ loading: boolean; text: string; pct: number }>({
    loading: false,
    text: 'Instant Local Engine active',
    pct: 100,
  });

  const [fbModalOpen, setFbModalOpen] = useState(false);

  // Sync Language to document & storage
  useEffect(() => {
    localStorage.setItem('lwkk_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  // Sync Light / Dark / System Theme
  useEffect(() => {
    localStorage.setItem('lwkk_theme_pref', themePref);
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const resolved = themePref === 'system' ? (media.matches ? 'dark' : 'light') : themePref;
      document.documentElement.setAttribute('data-theme', resolved);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [themePref]);

  // Load user projects & daily quota from Firebase RTDB when authenticated
  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    (async () => {
      const [loadedProjects, loadedQuota] = await Promise.all([
        loadUserProjects(user.uid),
        getDailyQuota(user.uid),
      ]);
      if (!cancelled) {
        setProjects(loadedProjects);
        setQuota(loadedQuota);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSelectEngine = async (id: LocalAIEngineId) => {
    setEngineStatus({ loading: true, text: 'Initializing on-device AI...', pct: 5 });
    try {
      const readyId = await initializeLocalEngine(id, (text, pct) => {
        setEngineStatus({ loading: pct < 100, text, pct });
      });
      setActiveEngineId(readyId);
      setEngineStatus({ loading: false, text: 'Ready', pct: 100 });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load model';
      window.alert(msg);
      setActiveEngineId('instant-local');
      setEngineStatus({ loading: false, text: 'Fallback to Instant Local', pct: 100 });
    }
  };

  const handleCreateProject = async (params: {
    title: string;
    description: string;
    topics: string[];
    level: LearningLevel;
    accentHue: number;
  }) => {
    if (!user) return;
    const now = Date.now();
    const newProj: LearningProject = {
      id: `proj_${crypto.randomUUID().slice(0, 10)}`,
      ownerUid: user.uid,
      title: params.title,
      description: params.description,
      topics: params.topics,
      level: params.level,
      accentHue: params.accentHue,
      messages: [],
      memory: [],
      quizHistory: [],
      artifacts: [],
      createdAt: now,
      updatedAt: now,
    };

    setProjects((prev) => [newProj, ...prev]);
    setActiveProjectId(newProj.id);
    setActiveSection('learn');
    await saveUserProject(user.uid, newProj);
  };

  const handleUpdateProject = async (updated: LearningProject) => {
    if (!user) return;
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    await saveUserProject(user.uid, updated);
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!user) return;
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (activeProjectId === projectId) setActiveProjectId(null);
    await deleteUserProject(user.uid, projectId);
  };

  const handleSignOut = async () => {
    await signOutUser();
    setUser(null);
    setProjects([]);
    setActiveProjectId(null);
  };

  const activeProject = projects.find((p) => p.id === activeProjectId) || null;

  return (
    <div className="app-shell">
      <TopNavBar
        lang={lang}
        onChangeLang={setLang}
        themePref={themePref}
        onChangeTheme={setThemePref}
        user={user}
        onSignOut={handleSignOut}
        activeProject={activeProject}
        onBackToProjects={() => setActiveProjectId(null)}
        activeSection={activeSection}
        onChangeSection={setActiveSection}
        activeEngineId={activeEngineId}
        engineLoadingStatus={engineStatus}
        onSelectEngine={handleSelectEngine}
        quota={user ? quota : null}
        onOpenFirebaseConfig={() => setFbModalOpen(true)}
      />

      {!user ? (
        <AuthStudioPage
          lang={lang}
          onAuthenticated={(u) => setUser(u)}
          onOpenFirebaseConfig={() => setFbModalOpen(true)}
        />
      ) : !activeProject ? (
        <ProjectsHubPage
          lang={lang}
          projects={projects}
          onOpenProject={(proj) => {
            setActiveProjectId(proj.id);
            setActiveSection('learn');
          }}
          onCreateProject={handleCreateProject}
          onDeleteProject={handleDeleteProject}
        />
      ) : activeSection === 'learn' ? (
        <LearnWorkspace
          lang={lang}
          project={activeProject}
          engineId={activeEngineId}
          onUpdateProject={handleUpdateProject}
        />
      ) : activeSection === 'play' ? (
        <PlayWorkspace
          lang={lang}
          project={activeProject}
          onUpdateProject={handleUpdateProject}
        />
      ) : (
        <CreateWorkspace
          lang={lang}
          user={user}
          project={activeProject}
          quota={quota}
          onQuotaUpdated={setQuota}
          onUpdateProject={handleUpdateProject}
        />
      )}

      {fbModalOpen && (
        <FirebaseConfigModal lang={lang} onClose={() => setFbModalOpen(false)} />
      )}
    </div>
  );
};

export default App;
