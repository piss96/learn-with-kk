export type Language = 'en' | 'vi';
export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export type AuthProviderType = 'email' | 'google' | 'apple';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  provider: AuthProviderType;
  createdAt: number;
}

export interface DailyQuota {
  date: string; // YYYY-MM-DD
  generationsUsed: number;
  editsUsed: number;
}

export const DAILY_GENERATION_LIMIT = 10;
export const DAILY_EDIT_LIMIT = 15;

export type ProjectSection = 'learn' | 'play' | 'create';

export type LearningLevel = 'beginner' | 'intermediate' | 'advanced';

export interface MemoryItem {
  id: string;
  term: string;
  definition: string;
  category: 'concept' | 'fact' | 'formula' | 'vocabulary' | 'example';
  topic: string;
  pinned?: boolean;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  extractedMemoryIds?: string[];
  engineUsed?: string;
  createdAt: number;
}

export type QuizQuestionType = 'abcd' | 'listening' | 'writing' | 'true_false' | 'matching';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  topic: string;
  prompt: string;
  audioText?: string; // For listening questions
  options?: string[]; // For ABCD or True/False
  correctAnswer: string;
  acceptableKeywords?: string[]; // For writing questions
  matchingPairs?: Array<{ left: string; right: string }>; // For matching
  explanation: string;
}

export interface QuizSessionResult {
  id: string;
  score: number;
  total: number;
  types: QuizQuestionType[];
  completedAt: number;
}

export type ArtifactFormat = 'pptx' | 'docx' | 'xlsx' | 'gdocs' | 'image';

export interface SlideItem {
  id: string;
  title: string;
  subtitle?: string;
  bullets: string[];
  notes?: string;
  accent?: string;
}

export interface DocSectionItem {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  callout?: string;
}

export interface SheetData {
  sheetName: string;
  headers: string[];
  rows: string[][];
}

export interface ImageStudioState {
  style: 'infographic' | 'mindmap' | 'diagram' | 'poster' | 'photo_edit';
  title: string;
  subtitle: string;
  nodes: Array<{ label: string; detail: string }>;
  palette: 'citrus' | 'amber' | 'sage' | 'alabaster';
  aspectRatio: '16:9' | '1:1' | '4:3';
  baseImageDataUrl?: string; // Uploaded or generated base image
  filters: {
    brightness: number;
    contrast: number;
    saturate: number;
    invert: number;
  };
  captionBadge?: string;
}

export interface CreatedArtifact {
  id: string;
  title: string;
  format: ArtifactFormat;
  mode: 'generated' | 'edited';
  prompt: string;
  slides?: SlideItem[];
  docSections?: DocSectionItem[];
  sheet?: SheetData;
  imageState?: ImageStudioState;
  themePalette?: 'obsidian' | 'paper' | 'sage' | 'amber';
  editCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface LearningProject {
  id: string;
  ownerUid: string;
  title: string;
  description: string;
  topics: string[];
  level: LearningLevel;
  accentHue: number;
  messages: ChatMessage[];
  memory: MemoryItem[];
  quizHistory: QuizSessionResult[];
  artifacts: CreatedArtifact[];
  createdAt: number;
  updatedAt: number;
}

export type LocalAIEngineId =
  | 'instant-local'
  | 'chrome-nano'
  | 'webllm-smollm2-360m'
  | 'webllm-llama32-1b'
  | 'webllm-qwen25-1.5b'
  | 'transformers-qwen25-0.5b';

export interface LocalAIModelOption {
  id: LocalAIEngineId;
  name: string;
  runtime: 'Built-in Local' | 'Chrome On-Device' | 'WebGPU (WebLLM)' | 'WASM / CPU (Transformers.js)';
  sizeLabel: string;
  bilingualScore: string;
  modelRepoId?: string;
  requiresWebGPU?: boolean;
}
