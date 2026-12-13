import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut as fbSignOut,
  type Auth,
} from 'firebase/auth';
import {
  DAILY_EDIT_LIMIT,
  DAILY_GENERATION_LIMIT,
  type AuthProviderType,
  type DailyQuota,
  type LearningProject,
  type UserProfile,
} from '../types/app';

export const DEFAULT_RTDB_URL =
  import.meta.env.VITE_FIREBASE_DATABASE_URL ||
  'https://learn-with-kk-default-rtdb.asia-southeast1.firebasedatabase.app';

export interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  projectId: string;
  appId?: string;
}

const SESSION_KEY = 'lwkk_active_user';
const FB_CONFIG_KEY = 'lwkk_firebase_web_config';
const LOCAL_PROJECTS_PREFIX = 'lwkk_projects_';
const LOCAL_QUOTA_PREFIX = 'lwkk_quota_';

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getFirebaseRuntimeConfig(): FirebaseRuntimeConfig {
  try {
    const saved = localStorage.getItem(FB_CONFIG_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.apiKey) {
        return {
          apiKey: parsed.apiKey,
          authDomain: parsed.authDomain || 'learn-with-kk.firebaseapp.com',
          databaseURL: (parsed.databaseURL || DEFAULT_RTDB_URL).replace(/\/$/, ''),
          projectId: parsed.projectId || 'learn-with-kk',
          appId: parsed.appId || '',
        };
      }
    }
  } catch {
    // ignore invalid stored config
  }
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'learn-with-kk.firebaseapp.com',
    databaseURL: DEFAULT_RTDB_URL.replace(/\/$/, ''),
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'learn-with-kk',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  };
}

export function saveFirebaseRuntimeConfig(cfg: Partial<FirebaseRuntimeConfig>): void {
  const merged = {
    ...getFirebaseRuntimeConfig(),
    ...cfg,
  };
  localStorage.setItem(FB_CONFIG_KEY, JSON.stringify(merged));
}

export function hasNativeFirebaseAuthConfig(): boolean {
  const cfg = getFirebaseRuntimeConfig();
  return Boolean(cfg.apiKey && cfg.apiKey.trim().length > 10);
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

function getNativeAuth(): Auth | null {
  const cfg = getFirebaseRuntimeConfig();
  if (!cfg.apiKey) return null;
  try {
    if (!cachedApp) {
      const existing = getApps();
      cachedApp = existing.length > 0 ? existing[0] : initializeApp(cfg);
    }
    if (!cachedAuth) {
      cachedAuth = getAuth(cachedApp);
    }
    return cachedAuth;
  } catch {
    return null;
  }
}

/* --------------------------------------------------------------------------
   Direct Firebase Realtime Database REST Sync (works with & without apiKey)
   -------------------------------------------------------------------------- */

async function rtdbRequest<T>(path: string, method: 'GET' | 'PUT' | 'PATCH' | 'DELETE' = 'GET', body?: unknown): Promise<T | null> {
  const baseUrl = getFirebaseRuntimeConfig().databaseURL.replace(/\/$/, '');
  let authQuery = '';
  const auth = getNativeAuth();
  if (auth?.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      if (token) authQuery = `?auth=${encodeURIComponent(token)}`;
    } catch {
      // fallback without token
    }
  }
  const res = await fetch(`${baseUrl}/${path}.json${authQuery}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`RTDB ${method} ${path} failed (${res.status})`);
  }
  return (await res.json()) as T | null;
}

/* --------------------------------------------------------------------------
   Web Crypto Password Hashing for RTDB-Backed Email Auth Fallback
   -------------------------------------------------------------------------- */

function normalizeEmailKey(email: string): string {
  return email.trim().toLowerCase().replace(/[.#$[\]/]/g, '_');
}

async function hashPasswordPBKDF2(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), { name: 'PBKDF2' }, false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(salt),
      iterations: 60000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface RtdbAccountRecord {
  uid: string;
  email: string;
  displayName: string;
  provider: AuthProviderType;
  salt: string;
  passwordHash: string;
  createdAt: number;
}

export function getSavedSessionUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function persistSessionUser(user: UserProfile | null): void {
  if (!user) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  }
}

async function syncUserProfileToRtdb(profile: UserProfile): Promise<void> {
  try {
    await rtdbRequest(`users/${profile.uid}/profile`, 'PUT', profile);
  } catch {
    // Keep offline session working even if network drops temporarily
  }
}

/* --------------------------------------------------------------------------
   Sign Up / Log In via Email, Google, or Apple
   -------------------------------------------------------------------------- */

export async function signUpWithEmail(displayName: string, email: string, password: string): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = displayName.trim() || cleanEmail.split('@')[0];
  if (!cleanEmail.includes('@')) throw new Error('Please enter a valid email address.');
  if (password.length < 6) throw new Error('Password must be at least 6 characters.');

  const nativeAuth = getNativeAuth();
  if (nativeAuth) {
    const cred = await createUserWithEmailAndPassword(nativeAuth, cleanEmail, password);
    await updateProfile(cred.user, { displayName: cleanName });
    const profile: UserProfile = {
      uid: cred.user.uid,
      email: cleanEmail,
      displayName: cleanName,
      provider: 'email',
      createdAt: Date.now(),
    };
    persistSessionUser(profile);
    await syncUserProfileToRtdb(profile);
    return profile;
  }

  // Direct Firebase RTDB Account Creation (works immediately without external OAuth key)
  const emailKey = normalizeEmailKey(cleanEmail);
  const existing = await rtdbRequest<RtdbAccountRecord>(`accounts/${emailKey}`, 'GET').catch(() => null);
  if (existing && existing.uid) {
    throw new Error('An account with this email already exists. Please log in instead.');
  }

  const uid = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  const salt = crypto.randomUUID();
  const passwordHash = await hashPasswordPBKDF2(password, salt);

  const record: RtdbAccountRecord = {
    uid,
    email: cleanEmail,
    displayName: cleanName,
    provider: 'email',
    salt,
    passwordHash,
    createdAt: Date.now(),
  };

  await rtdbRequest(`accounts/${emailKey}`, 'PUT', record);
  const profile: UserProfile = {
    uid,
    email: cleanEmail,
    displayName: cleanName,
    provider: 'email',
    createdAt: record.createdAt,
  };
  persistSessionUser(profile);
  await syncUserProfileToRtdb(profile);
  return profile;
}

export async function logInWithEmail(email: string, password: string): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes('@')) throw new Error('Please enter a valid email address.');

  const nativeAuth = getNativeAuth();
  if (nativeAuth) {
    const cred = await signInWithEmailAndPassword(nativeAuth, cleanEmail, password);
    const profile: UserProfile = {
      uid: cred.user.uid,
      email: cred.user.email || cleanEmail,
      displayName: cred.user.displayName || cleanEmail.split('@')[0],
      photoURL: cred.user.photoURL || undefined,
      provider: 'email',
      createdAt: Date.now(),
    };
    persistSessionUser(profile);
    await syncUserProfileToRtdb(profile);
    return profile;
  }

  const emailKey = normalizeEmailKey(cleanEmail);
  const existing = await rtdbRequest<RtdbAccountRecord>(`accounts/${emailKey}`, 'GET');
  if (!existing || !existing.uid) {
    throw new Error('No account found for this email. Create a free account first.');
  }
  const candidateHash = await hashPasswordPBKDF2(password, existing.salt);
  if (candidateHash !== existing.passwordHash) {
    throw new Error('Incorrect password. Please try again.');
  }

  const profile: UserProfile = {
    uid: existing.uid,
    email: existing.email,
    displayName: existing.displayName,
    provider: existing.provider || 'email',
    createdAt: existing.createdAt,
  };
  persistSessionUser(profile);
  return profile;
}

export async function signInWithOAuthProvider(
  providerType: 'google' | 'apple',
  fallbackProfile?: { email: string; displayName: string }
): Promise<UserProfile> {
  const nativeAuth = getNativeAuth();
  if (nativeAuth && !fallbackProfile) {
    const provider =
      providerType === 'google'
        ? new GoogleAuthProvider()
        : (() => {
            const apple = new OAuthProvider('apple.com');
            apple.addScope('email');
            apple.addScope('name');
            return apple;
          })();
    const cred = await signInWithPopup(nativeAuth, provider);
    const profile: UserProfile = {
      uid: cred.user.uid,
      email: cred.user.email || `${providerType}-user@learn-with-kk.app`,
      displayName: cred.user.displayName || (providerType === 'google' ? 'Google Learner' : 'Apple Learner'),
      photoURL: cred.user.photoURL || undefined,
      provider: providerType,
      createdAt: Date.now(),
    };
    persistSessionUser(profile);
    await syncUserProfileToRtdb(profile);
    return profile;
  }

  if (!fallbackProfile) {
    throw new Error('OAUTH_NEEDS_FIREBASE_WEB_KEY_OR_CONFIRM');
  }

  const cleanEmail = fallbackProfile.email.trim().toLowerCase();
  const emailKey = normalizeEmailKey(`${providerType}_${cleanEmail}`);
  const existing = await rtdbRequest<UserProfile>(`accounts/${emailKey}`, 'GET').catch(() => null);

  const profile: UserProfile = existing?.uid
    ? existing
    : {
        uid: `${providerType}_${emailKey.slice(0, 22)}`,
        email: cleanEmail,
        displayName: fallbackProfile.displayName.trim() || cleanEmail.split('@')[0],
        provider: providerType,
        createdAt: Date.now(),
      };

  await rtdbRequest(`accounts/${emailKey}`, 'PUT', profile).catch(() => null);
  persistSessionUser(profile);
  await syncUserProfileToRtdb(profile);
  return profile;
}

export async function signOutUser(): Promise<void> {
  const nativeAuth = getNativeAuth();
  if (nativeAuth) {
    await fbSignOut(nativeAuth).catch(() => null);
  }
  persistSessionUser(null);
}

/* --------------------------------------------------------------------------
   Projects Sync (Firebase RTDB + Offline Local Cache)
   -------------------------------------------------------------------------- */

function stripHeavyArtifactPayloadsForCloud(project: LearningProject): LearningProject {
  return {
    ...project,
    artifacts: (project.artifacts || []).map((art) => {
      if (art.imageState?.baseImageDataUrl && art.imageState.baseImageDataUrl.length > 220_000) {
        return {
          ...art,
          imageState: {
            ...art.imageState,
            baseImageDataUrl: undefined,
          },
        };
      }
      return art;
    }),
  };
}

export async function loadUserProjects(uid: string): Promise<LearningProject[]> {
  const localKey = `${LOCAL_PROJECTS_PREFIX}${uid}`;
  let localList: LearningProject[] = [];
  try {
    const raw = localStorage.getItem(localKey);
    if (raw) localList = JSON.parse(raw) as LearningProject[];
  } catch {
    localList = [];
  }

  try {
    const remoteMap = await rtdbRequest<Record<string, LearningProject>>(`users/${uid}/projects`, 'GET');
    if (remoteMap && typeof remoteMap === 'object') {
      const localById = new Map(localList.map((p) => [p.id, p]));
      const merged = Object.values(remoteMap).map((rp) => {
        const lp = localById.get(rp.id);
        return {
          ...rp,
          topics: rp.topics || [],
          messages: rp.messages || [],
          memory: rp.memory || [],
          quizHistory: rp.quizHistory || [],
          artifacts: (rp.artifacts || []).map((ra) => {
            const la = lp?.artifacts?.find((a) => a.id === ra.id);
            if (!ra.imageState?.baseImageDataUrl && la?.imageState?.baseImageDataUrl) {
              return {
                ...ra,
                imageState: {
                  ...ra.imageState!,
                  baseImageDataUrl: la.imageState.baseImageDataUrl,
                },
              };
            }
            return ra;
          }),
        };
      });
      merged.sort((a, b) => b.updatedAt - a.updatedAt);
      localStorage.setItem(localKey, JSON.stringify(merged));
      return merged;
    }
  } catch {
    // Fallback to local cache if offline
  }

  return localList.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveUserProject(uid: string, project: LearningProject): Promise<void> {
  const localKey = `${LOCAL_PROJECTS_PREFIX}${uid}`;
  try {
    const raw = localStorage.getItem(localKey);
    const list: LearningProject[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((p) => p.id === project.id);
    if (idx >= 0) list[idx] = project;
    else list.unshift(project);
    localStorage.setItem(localKey, JSON.stringify(list));
  } catch {
    // ignore localStorage quota overflow
  }

  try {
    const sanitized = stripHeavyArtifactPayloadsForCloud(project);
    await rtdbRequest(`users/${uid}/projects/${project.id}`, 'PUT', sanitized);
  } catch {
    // offline safe
  }
}

export async function deleteUserProject(uid: string, projectId: string): Promise<void> {
  const localKey = `${LOCAL_PROJECTS_PREFIX}${uid}`;
  try {
    const raw = localStorage.getItem(localKey);
    if (raw) {
      const list = (JSON.parse(raw) as LearningProject[]).filter((p) => p.id !== projectId);
      localStorage.setItem(localKey, JSON.stringify(list));
    }
  } catch {
    // ignore
  }

  try {
    await rtdbRequest(`users/${uid}/projects/${projectId}`, 'DELETE');
  } catch {
    // offline safe
  }
}

/* --------------------------------------------------------------------------
   Daily Quota Enforcement (10 Generations/day & 15 Edits/day per User)
   -------------------------------------------------------------------------- */

export async function getDailyQuota(uid: string): Promise<DailyQuota> {
  const today = getTodayKey();
  const localKey = `${LOCAL_QUOTA_PREFIX}${uid}_${today}`;
  let localQuota: DailyQuota = { date: today, generationsUsed: 0, editsUsed: 0 };

  try {
    const raw = localStorage.getItem(localKey);
    if (raw) localQuota = JSON.parse(raw) as DailyQuota;
  } catch {
    // ignore
  }

  try {
    const remote = await rtdbRequest<DailyQuota>(`users/${uid}/quotas/${today}`, 'GET');
    if (remote && typeof remote.generationsUsed === 'number') {
      const synced: DailyQuota = {
        date: today,
        generationsUsed: Math.max(localQuota.generationsUsed, remote.generationsUsed || 0),
        editsUsed: Math.max(localQuota.editsUsed, remote.editsUsed || 0),
      };
      localStorage.setItem(localKey, JSON.stringify(synced));
      return synced;
    }
  } catch {
    // offline fallback
  }

  return localQuota;
}

export async function consumeDailyQuota(
  uid: string,
  action: 'generation' | 'edit'
): Promise<{ allowed: boolean; quota: DailyQuota }> {
  const current = await getDailyQuota(uid);
  if (action === 'generation' && current.generationsUsed >= DAILY_GENERATION_LIMIT) {
    return { allowed: false, quota: current };
  }
  if (action === 'edit' && current.editsUsed >= DAILY_EDIT_LIMIT) {
    return { allowed: false, quota: current };
  }

  const updated: DailyQuota = {
    date: current.date,
    generationsUsed: current.generationsUsed + (action === 'generation' ? 1 : 0),
    editsUsed: current.editsUsed + (action === 'edit' ? 1 : 0),
  };

  const localKey = `${LOCAL_QUOTA_PREFIX}${uid}_${current.date}`;
  localStorage.setItem(localKey, JSON.stringify(updated));

  try {
    await rtdbRequest(`users/${uid}/quotas/${current.date}`, 'PUT', updated);
  } catch {
    // offline safe; synced locally and reconciled on next fetch
  }

  return { allowed: true, quota: updated };
}
