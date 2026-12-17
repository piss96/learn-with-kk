export type ThemeMode = 'dark' | 'light';
export type Language = 'en' | 'vi';
export type ActiveSection = 'home' | 'lesson' | 'fun' | 'homework' | 'office';
export type OfficeFormat = 'pptx' | 'docx' | 'xlsx' | 'poster';

export const DAILY_GENERATION_LIMIT = 15;
export const DAILY_EDIT_LIMIT = 15;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  avatarTone?: string;
  createdAt: number;
}

export interface DailyQuota {
  date: string;
  generationsUsed: number;
  editsUsed: number;
}

/* --------------------------------------------------------------------------
   PowerPoint / Canva Canvas Studio Models
   -------------------------------------------------------------------------- */

export type SlideThemeId =
  | 'obsidian'
  | 'editorial'
  | 'ocean'
  | 'botanical'
  | 'slate'
  | 'terracotta'
  | 'midnight'
  | 'minimal'
  | 'paper'
  | 'sand';

export type SlideLayout =
  | 'hero'
  | 'visual_hero'
  | 'visual_split'
  | 'split'
  | 'cards'
  | 'metrics'
  | 'timeline'
  | 'comparison'
  | 'content'
  | 'freeform';

export type SlideElementKind =
  | 'heading'
  | 'text'
  | 'bullets'
  | 'badge'
  | 'card'
  | 'metric'
  | 'shape'
  | 'image'
  | 'progress';

export interface CustomSlideDesign {
  bg: string;
  bgSecondary?: string;
  surface?: string;
  text?: string;
  muted?: string;
  accent: string;
  isDark?: boolean;
  font?: 'sans' | 'serif' | 'mono';
  styleLabel?: string;
}

export interface SlideElement {
  id: string;
  kind: SlideElementKind;
  x: number; // % of slide width (0..100)
  y: number; // % of slide height (0..100)
  w: number; // % of slide width
  h: number; // % of slide height
  zIndex?: number;
  text?: string;
  label?: string;
  value?: string;
  bullets?: string[];
  imageUrl?: string;
  imagePrompt?: string;
  imageFit?: 'cover' | 'contain';
  shapeType?: 'rect' | 'rounded' | 'circle' | 'line';
  bgColor?: string;
  borderColor?: string;
  textColor?: string;
  accentColor?: string;
  fontSize?: number;
  fontFamily?: 'sans' | 'serif' | 'mono';
  fontWeight?: 'normal' | 'bold';
  italic?: boolean;
  underline?: boolean;
  align?: 'left' | 'center' | 'right';
  borderRadius?: number;
  opacity?: number;
}

export interface SlideData {
  id: string;
  title: string;
  subtitle: string;
  bullets: string[];
  theme: SlideThemeId;
  layout?: SlideLayout;
  eyebrow?: string;
  notes?: string;
  bgColor?: string;
  accentColor?: string;
  customDesign?: CustomSlideDesign;
  imagePrompt?: string;
  elements?: SlideElement[];
}

/* --------------------------------------------------------------------------
   Poster Studio Models (9:16, 1:1, 16:9 Direct Export + Changeable Images/Text)
   -------------------------------------------------------------------------- */

export type PosterAspectRatio = '9:16' | '1:1' | '16:9';

export type PosterThemeId =
  | 'editorial_dark'
  | 'neon_pulse'
  | 'ivory_gallery'
  | 'botanical_fresh'
  | 'sunset_terracotta'
  | 'ocean_cinema'
  | 'swiss_bold'
  | 'midnight_gold';

export type PosterLayoutId = 'hero_bleed' | 'editorial_split' | 'framed_showcase' | 'bold_type';

export type PosterElementKind = 'image' | 'heading' | 'text' | 'badge' | 'cta' | 'card' | 'shape';

export interface PosterElement {
  id: string;
  kind: PosterElementKind;
  x: number; // % (0..100)
  y: number; // % (0..100)
  w: number; // %
  h: number; // %
  zIndex?: number;
  text?: string;
  label?: string;
  imageUrl?: string;
  imagePrompt?: string;
  imageFit?: 'cover' | 'contain';
  shapeType?: 'rect' | 'rounded' | 'circle' | 'line';
  bgColor?: string;
  borderColor?: string;
  textColor?: string;
  accentColor?: string;
  fontSize?: number;
  fontFamily?: 'sans' | 'serif' | 'mono';
  fontWeight?: 'normal' | 'bold';
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  borderRadius?: number;
  opacity?: number;
}

export interface PosterData {
  aspectRatio: PosterAspectRatio;
  theme: PosterThemeId;
  layout?: PosterLayoutId;
  bgColor?: string;
  bgSecondary?: string;
  accentColor?: string;
  textColor?: string;
  mutedColor?: string;
  surfaceColor?: string;
  overlayColor?: string;
  overlayOpacity?: number;
  backgroundImageUrl?: string;
  backgroundImagePrompt?: string;
  backgroundFit?: 'cover' | 'contain';
  elements: PosterElement[];
}

/* --------------------------------------------------------------------------
   Word Publication Studio Models
   -------------------------------------------------------------------------- */

export type WordThemeId = 'editorial' | 'executive' | 'academic' | 'botanical' | 'minimal';

export type WordBlockKind =
  | 'h1'
  | 'h2'
  | 'paragraph'
  | 'callout'
  | 'bullets'
  | 'numbered'
  | 'table'
  | 'quote'
  | 'image'
  | 'divider';

export interface WordBlock {
  id: string;
  kind: WordBlockKind;
  text?: string;
  label?: string;
  calloutTone?: 'accent' | 'info' | 'tip' | 'warn';
  items?: string[];
  rows?: string[][];
  imageUrl?: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  italic?: boolean;
  textColor?: string;
}

export interface WordDocData {
  html: string;
  theme?: WordThemeId;
  accentColor?: string;
  fontFamily?: 'sans' | 'serif' | 'mono';
  pageWidth?: 'standard' | 'wide';
  categoryBadge?: string;
  docTitle?: string;
  docSubtitle?: string;
  authorLine?: string;
  blocks?: WordBlock[];
}

/* --------------------------------------------------------------------------
   Excel Dashboard & Formula Studio Models
   -------------------------------------------------------------------------- */

export type SheetThemeId = 'emerald' | 'cobalt' | 'slate' | 'amber' | 'rose';
export type CellNumFormat = 'auto' | 'number' | 'currency_usd' | 'currency_vnd' | 'percent';

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  bgColor?: string;
  textColor?: string;
  numFormat?: CellNumFormat;
}

export interface SheetKpi {
  label: string;
  formula: string;
  format?: CellNumFormat;
}

export interface SheetTab {
  id: string;
  name: string;
  rows: string[][];
  styles?: Record<string, CellStyle>;
  kpis?: SheetKpi[];
  chartTitle?: string;
  chartLabelCol?: number;
  chartValueCol?: number;
}

export interface SheetData {
  sheetName: string;
  rows: string[][];
  subtitle?: string;
  theme?: SheetThemeId;
  accentColor?: string;
  styles?: Record<string, CellStyle>;
  kpis?: SheetKpi[];
  tabs?: SheetTab[];
  activeTabId?: string;
  chartTitle?: string;
  chartLabelCol?: number;
  chartValueCol?: number;
}

export interface OfficeDocument {
  id: string;
  title: string;
  format: OfficeFormat;
  source: 'generated' | 'uploaded' | 'blank';
  prompt: string;
  designPrompt?: string;
  slides?: SlideData[];
  poster?: PosterData;
  word?: WordDocData;
  sheet?: SheetData;
  aiEditCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface HomeworkEntry {
  id: string;
  question: string;
  imageDataUrl?: string;
  imageName?: string;
  answer: string;
  whyAndHow: string;
  modelLabel: string;
  createdAt: number;
}

export type LessonFocus = 'complete' | 'explain' | 'how_to' | 'improve';

export interface LessonEntry {
  id: string;
  topic: string;
  question: string;
  focus: LessonFocus;
  answer: string;
  howToDo: string;
  howToImprove: string;
  modelLabel: string;
  createdAt: number;
}

export type FunGameKind = 'jigsaw' | 'abcd' | 'memory' | 'true_false' | 'scramble';

export interface FunAbcdQuestion {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface FunMemoryPair {
  term: string;
  definition: string;
}

export interface FunTrueFalseItem {
  statement: string;
  isTrue: boolean;
  explanation: string;
}

export interface FunScrambleItem {
  word: string;
  hint: string;
}

export interface FunGamePack {
  id: string;
  topic: string;
  subtitle: string;
  posterFacts: string[];
  accentHue: number;
  abcd: FunAbcdQuestion[];
  memory: FunMemoryPair[];
  trueFalse: FunTrueFalseItem[];
  scramble: FunScrambleItem[];
  modelLabel: string;
  createdAt: number;
}

export interface StudioProject {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  activeDocId?: string;
  documents: OfficeDocument[];
  homework: HomeworkEntry[];
  lessons: LessonEntry[];
  funPacks: FunGamePack[];
}

export type AiEnginePhase = 'checking' | 'ready' | 'running' | 'error';

export interface AiEngineStatus {
  phase: AiEnginePhase;
  backend: 'cloudflare' | 'puter' | 'none';
  statusText: string;
  modelId: string;
  modelLabel: string;
}
