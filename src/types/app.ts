export type ThemeMode = 'dark' | 'light';
export type Language = 'en' | 'vi';
export type ActiveSection = 'home' | 'office' | 'homework';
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

export interface StudioProject {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  activeDocId?: string;
  documents: OfficeDocument[];
  homework: HomeworkEntry[];
}

export type AiEnginePhase = 'idle' | 'loading' | 'ready' | 'running' | 'error';

export interface AiEngineStatus {
  phase: AiEnginePhase;
  backend: 'webgpu' | 'wasm' | 'none';
  progress: number;
  statusText: string;
  modelId: string;
}
