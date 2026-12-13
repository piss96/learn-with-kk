import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  Database,
  FileSpreadsheet,
  Gamepad2,
  Heart,
  Sparkles,
} from 'lucide-react';
import { t } from '../i18n/strings';
import type { ActiveSection, AiEngineStatus, Language, UserProfile } from '../types/app';
import { AiStatusBar } from './AiStatusBar';

interface HomeSectionProps {
  lang: Language;
  user: UserProfile | null;
  aiStatus: AiEngineStatus;
  onRecheckAi: () => void;
  onNavigate: (section: ActiveSection) => void;
  onOpenAuth: () => void;
}

export function HomeSection({
  lang,
  user,
  aiStatus,
  onRecheckAi,
  onNavigate,
  onOpenAuth,
}: HomeSectionProps) {
  const copy = t(lang);

  return (
    <div id="home-section" className="home-wrap">
      <section className="glass-panel-strong home-hero">
        <span className="pill-badge">
          <Sparkles size={13} />
          <span>{copy.heroBadge}</span>
        </span>

        <h1>{copy.heroTitle}</h1>
        <p className="home-hero-sub">{copy.heroSubtitle}</p>

        <div className="home-cta-row">
          <button
            id="home-cta-lesson-btn"
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('lesson')}
          >
            <BookOpen size={16} />
            <span>{copy.heroCtaLesson}</span>
            <ArrowRight size={15} />
          </button>

          <button
            id="home-cta-fun-btn"
            type="button"
            className="btn"
            onClick={() => onNavigate('fun')}
          >
            <Gamepad2 size={16} />
            <span>{copy.heroCtaFun}</span>
          </button>

          <button
            id="home-cta-homework-btn"
            type="button"
            className="btn"
            onClick={() => onNavigate('homework')}
          >
            <BookOpenCheck size={16} />
            <span>{copy.heroCtaHomework}</span>
          </button>

          <button
            id="home-cta-office-btn"
            type="button"
            className="btn"
            onClick={() => onNavigate('office')}
          >
            <FileSpreadsheet size={16} />
            <span>{copy.heroCtaOffice}</span>
          </button>

          {!user && (
            <button
              id="home-cta-auth-btn"
              type="button"
              className="btn"
              onClick={onOpenAuth}
            >
              <span>{copy.heroCtaAccount}</span>
            </button>
          )}
        </div>
      </section>

      <AiStatusBar status={aiStatus} lang={lang} onRecheck={onRecheckAi} />

      <section aria-labelledby="home-features-heading">
        <h2 id="home-features-heading" className="section-heading">
          {copy.featuresTitle}
        </h2>
        <div className="cards-grid-2">
          <article className="glass-panel feature-card">
            <div className="feature-icon-box">
              <BookOpen size={20} />
            </div>
            <h3>{copy.featureLessonTitle}</h3>
            <p>{copy.featureLessonDesc}</p>
          </article>

          <article className="glass-panel feature-card">
            <div className="feature-icon-box">
              <Gamepad2 size={20} />
            </div>
            <h3>{copy.featureFunTitle}</h3>
            <p>{copy.featureFunDesc}</p>
          </article>

          <article className="glass-panel feature-card">
            <div className="feature-icon-box">
              <BookOpenCheck size={20} />
            </div>
            <h3>{copy.featureHomeworkTitle}</h3>
            <p>{copy.featureHomeworkDesc}</p>
          </article>

          <article className="glass-panel feature-card">
            <div className="feature-icon-box">
              <FileSpreadsheet size={20} />
            </div>
            <h3>{copy.featureOfficeTitle}</h3>
            <p>{copy.featureOfficeDesc}</p>
          </article>
        </div>
      </section>

      <section aria-labelledby="home-how-heading">
        <h2 id="home-how-heading" className="section-heading">
          {copy.howTitle}
        </h2>
        <div className="cards-grid-3">
          <article className="glass-panel feature-card">
            <span className="step-num">01</span>
            <h3>{copy.howStep1Title}</h3>
            <p>{copy.howStep1Desc}</p>
          </article>

          <article className="glass-panel feature-card">
            <span className="step-num">02</span>
            <h3>{copy.howStep2Title}</h3>
            <p>{copy.howStep2Desc}</p>
          </article>

          <article className="glass-panel feature-card">
            <span className="step-num">03</span>
            <h3>{copy.howStep3Title}</h3>
            <p>{copy.howStep3Desc}</p>
          </article>
        </div>
      </section>

      <section className="why-grid" aria-label="Mission and data transparency">
        <article className="glass-panel info-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Heart size={18} />
            <h2>{copy.whyTitle}</h2>
          </div>
          <p>{copy.whyBody}</p>
        </article>

        <article className="glass-panel info-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Database size={18} />
            <h3>{copy.dataNoticeTitle}</h3>
          </div>
          <p>{copy.dataNoticeBody}</p>
        </article>
      </section>
    </div>
  );
}
