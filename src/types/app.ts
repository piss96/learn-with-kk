export type ThemeMode = 'dark' | 'light';
export type Language = 'en' | 'vi';
export type ActiveSection = 'home' | 'lesson' | 'fun' | 'homework' | 'office';
export type OfficeFormat = 'pptx' | 'docx' | 'xlsx';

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

export interface SlideData {
  id: string;
  title: string;
  subtitle: string;
  bullets: string[];
  theme: 'obsidian' | 'paper' | 'slate' | 'sand';
}

export interface WordDocData {
  html: string;
}

export interface SheetData {
  sheetName: string;
  rows: string[][];
}

export interface OfficeDocument {
  id: string;
  title: string;
  format: OfficeFormat;
  source: 'generated' | 'uploaded' | 'blank';
  prompt: string;
  slides?: SlideData[];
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
