import React, { useState } from 'react';
import { BookMarked, FileSpreadsheet, FolderPlus, Plus, Sparkles, Trash2, Trophy, X } from 'lucide-react';
import { TOPIC_PRESETS, t } from '../i18n/translations';
import type { Language, LearningLevel, LearningProject } from '../types/app';

interface ProjectsHubPageProps {
  lang: Language;
  projects: LearningProject[];
  onOpenProject: (project: LearningProject) => void;
  onCreateProject: (params: {
    title: string;
    description: string;
    topics: string[];
    level: LearningLevel;
    accentHue: number;
  }) => void;
  onDeleteProject: (projectId: string) => void;
}

export const ProjectsHubPage: React.FC<ProjectsHubPageProps> = ({
  lang,
  projects,
  onOpenProject,
  onCreateProject,
  onDeleteProject,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [customTopic, setCustomTopic] = useState('');
  const [level, setLevel] = useState<LearningLevel>('intermediate');

  const toggleTopic = (label: string) => {
    setSelectedTopics((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const addCustomTopic = () => {
    const clean = customTopic.trim();
    if (clean && !selectedTopics.includes(clean)) {
      setSelectedTopics((prev) => [...prev, clean]);
    }
    setCustomTopic('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTopics =
      selectedTopics.length > 0
        ? selectedTopics
        : [lang === 'vi' ? TOPIC_PRESETS[0].vi : TOPIC_PRESETS[0].en];
    const finalTitle =
      title.trim() || finalTopics.slice(0, 2).join(' & ');

    const matchedPreset = TOPIC_PRESETS.find(
      (p) => finalTopics.includes(p.en) || finalTopics.includes(p.vi)
    );

    onCreateProject({
      title: finalTitle,
      description: description.trim(),
      topics: finalTopics,
      level,
      accentHue: matchedPreset ? matchedPreset.hue : 74,
    });

    setTitle('');
    setDescription('');
    setSelectedTopics([]);
    setCustomTopic('');
    setModalOpen(false);
  };

  return (
    <main className="projects-hub" id="projects-hub-main">
      <div className="hub-header">
        <div>
          <h1 className="hub-title">{t(lang, 'myProjects')}</h1>
          <p className="hub-subtitle">{t(lang, 'myProjectsSub')}</p>
        </div>

        <button
          type="button"
          id="btn-new-project-top"
          className="btn btn-primary"
          onClick={() => setModalOpen(true)}
        >
          <Plus size={16} />
          <span>{t(lang, 'newProjectBtn')}</span>
        </button>
      </div>

      <section className="projects-grid" aria-label="Projects">
        {/* Google Flow "+ New Project" Studio Tile */}
        <button
          type="button"
          id="card-create-new-project"
          className="project-card project-card-new"
          onClick={() => setModalOpen(true)}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: '50%',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)',
              display: 'grid',
              placeItems: 'center',
              color: 'var(--accent-primary)',
            }}
          >
            <FolderPlus size={22} />
          </div>
          <span style={{ fontWeight: 700, fontSize: 15.5 }}>{t(lang, 'newProjectBtn')}</span>
          <span style={{ fontSize: 12.5, maxWidth: 220, textAlign: 'center', opacity: 0.8 }}>
            {lang === 'vi'
              ? 'Chọn chủ đề yêu thích → Học tập · Chơi Quiz · Sáng tạo file'
              : 'Pick your topics → Learn · Play · Create'}
          </span>
        </button>

        {projects.map((proj) => (
          <article
            key={proj.id}
            id={`project-card-${proj.id}`}
            className="project-card"
            onClick={() => onOpenProject(proj)}
          >
            <div
              className="project-cover"
              style={{
                background: `linear-gradient(135deg, hsla(${proj.accentHue}, 58%, 42%, 0.22), hsla(${
                  (proj.accentHue + 45) % 360
                }, 52%, 34%, 0.08))`,
              }}
            >
              <span className="chip" style={{ background: 'var(--bg-surface)' }}>
                {proj.level.toUpperCase()}
              </span>

              <button
                type="button"
                className="btn-icon"
                aria-label="Delete project"
                style={{ width: 30, height: 30 }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm(t(lang, 'deleteProjectConfirm'))) {
                    onDeleteProject(proj.id);
                  }
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>

            <div className="project-body">
              <h2 className="project-title">{proj.title}</h2>
              {proj.description && (
                <p style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                  {proj.description.slice(0, 90)}
                </p>
              )}

              <div className="project-topics-row">
                {proj.topics.slice(0, 4).map((tp) => (
                  <span key={tp} className="chip">
                    {tp}
                  </span>
                ))}
                {proj.topics.length > 4 && <span className="chip">+{proj.topics.length - 4}</span>}
              </div>

              <div className="project-stats-row">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <BookMarked size={13} />
                  {proj.memory.length} {t(lang, 'itemsCount')}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Trophy size={13} />
                  {proj.quizHistory.length} {t(lang, 'quizzesCount')}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <FileSpreadsheet size={13} />
                  {proj.artifacts.length} {t(lang, 'filesCount')}
                </span>
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* New Project Topic Composer Modal */}
      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" id="modal-create-project">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: 21 }}>{t(lang, 'createProjectTitle')}</h2>
              <button
                type="button"
                className="btn-icon"
                aria-label="Close"
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="field-group">
                <label className="field-label" htmlFor="input-project-title">
                  {t(lang, 'projectTitleLabel')}
                </label>
                <input
                  id="input-project-title"
                  className="input-text"
                  placeholder={t(lang, 'projectTitlePlaceholder')}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="field-group">
                <span className="field-label">{t(lang, 'selectTopicsLabel')}</span>
                <div className="topic-grid">
                  {TOPIC_PRESETS.map((preset) => {
                    const label = lang === 'vi' ? preset.vi : preset.en;
                    const active = selectedTopics.includes(label);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        id={`topic-preset-${preset.id}`}
                        className={`topic-choice ${active ? 'selected' : ''}`}
                        onClick={() => toggleTopic(label)}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Topic Input */}
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <input
                    id="input-custom-topic"
                    className="input-text"
                    placeholder={t(lang, 'customTopicPlaceholder')}
                    value={customTopic}
                    onChange={(e) => setCustomTopic(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomTopic();
                      }
                    }}
                  />
                  <button
                    type="button"
                    id="btn-add-custom-topic"
                    className="btn btn-secondary"
                    onClick={addCustomTopic}
                  >
                    {t(lang, 'addTopicBtn')}
                  </button>
                </div>

                {selectedTopics.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    {selectedTopics.map((tp) => (
                      <span key={tp} className="chip chip-accent">
                        {tp}
                        <button
                          type="button"
                          onClick={() => toggleTopic(tp)}
                          style={{ color: 'inherit', padding: 0, display: 'inline-flex' }}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="field-group">
                <span className="field-label">{t(lang, 'levelLabel')}</span>
                <div className="flow-segmented" style={{ width: '100%' }}>
                  {(['beginner', 'intermediate', 'advanced'] as LearningLevel[]).map((lv) => (
                    <button
                      key={lv}
                      type="button"
                      id={`btn-level-${lv}`}
                      className={`flow-segment-btn ${level === lv ? 'active' : ''}`}
                      style={{ flex: 1, justifyContent: 'center' }}
                      onClick={() => setLevel(lv)}
                    >
                      {lv === 'beginner'
                        ? t(lang, 'levelBeginner')
                        : lv === 'intermediate'
                        ? t(lang, 'levelIntermediate')
                        : t(lang, 'levelAdvanced')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="input-project-desc">
                  {t(lang, 'projectDescLabel')}
                </label>
                <input
                  id="input-project-desc"
                  className="input-text"
                  placeholder={t(lang, 'projectDescPlaceholder')}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalOpen(false)}
                >
                  {t(lang, 'cancelBtn')}
                </button>
                <button type="submit" id="btn-confirm-create-project" className="btn btn-primary">
                  <Sparkles size={15} />
                  <span>{t(lang, 'launchProjectBtn')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};
