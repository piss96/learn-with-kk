import {
  DAILY_EDIT_LIMIT,
  DAILY_GENERATION_LIMIT,
  type DailyQuota,
  type StudioProject,
  type UserProfile,
} from '../types/app';

export const RTDB_BASE_URL = (
  import.meta.env.VITE_FIREBASE_DATABASE_URL ||
  'https://learn-with-kk-default-rtdb.asia-southeast1.firebasedatabase.app'
).replace(/\/$/, '');

const SESSION_KEY = 'kkstudio_active_user';
const LOCAL_PROJECTS_PREFIX = 'kkstudio_projects_';
const LOCAL_QUOTA_PREFIX = 'kkstudio_quota_';

const AVATAR_TONES = ['#273244', '#2c3d37', '#3f2e3c', '#3b3428', '#25334a', '#2d2d35'];

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function rtdbRequest<T>(
  path: string,
  method: 'GET' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
  body?: unknown
): Promise<T | null> {
  const res = await fetch(`${RTDB_BASE_URL}/${path}.json`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`Firebase RTDB ${method} ${path} failed (${res.status})`);
  }
  return (await res.json()) as T | null;
}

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

interface AccountRecord {
  uid: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  avatarTone?: string;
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

export async function signUpAccount(
  displayName: string,
  email: string,
  password: string,
  lang: 'en' | 'vi' = 'vi'
): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = displayName.trim() || cleanEmail.split('@')[0];
  if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
    throw new Error(
      lang === 'vi' ? 'Vui lòng nhập địa chỉ email hợp lệ.' : 'Please enter a valid email address.'
    );
  }
  if (password.length < 6) {
    throw new Error(
      lang === 'vi' ? 'Mật khẩu phải có ít nhất 6 ký tự.' : 'Password must be at least 6 characters.'
    );
  }

  const emailKey = normalizeEmailKey(cleanEmail);
  const existing = await rtdbRequest<AccountRecord>(`accounts/${emailKey}`, 'GET').catch(() => null);
  if (existing && existing.uid) {
    throw new Error(
      lang === 'vi'
        ? 'Email này đã có tài khoản. Vui lòng chuyển sang Đăng nhập.'
        : 'An account with this email already exists. Please sign in instead.'
    );
  }

  const uid = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  const salt = crypto.randomUUID();
  const passwordHash = await hashPasswordPBKDF2(password, salt);
  const avatarTone = AVATAR_TONES[Math.floor(Math.random() * AVATAR_TONES.length)];
  const createdAt = Date.now();

  const record: AccountRecord = {
    uid,
    email: cleanEmail,
    displayName: cleanName,
    avatarTone,
    salt,
    passwordHash,
    createdAt,
  };

  await rtdbRequest(`accounts/${emailKey}`, 'PUT', record);

  const profile: UserProfile = {
    uid,
    email: cleanEmail,
    displayName: cleanName,
    avatarTone,
    createdAt,
  };

  persistSessionUser(profile);
  await rtdbRequest(`users/${uid}/profile`, 'PUT', profile).catch(() => null);
  return profile;
}

export async function signInAccount(
  email: string,
  password: string,
  lang: 'en' | 'vi' = 'vi'
): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes('@')) {
    throw new Error(
      lang === 'vi' ? 'Vui lòng nhập địa chỉ email hợp lệ.' : 'Please enter a valid email address.'
    );
  }

  const emailKey = normalizeEmailKey(cleanEmail);
  const existing = await rtdbRequest<AccountRecord>(`accounts/${emailKey}`, 'GET');
  if (!existing || !existing.uid) {
    throw new Error(
      lang === 'vi'
        ? 'Không tìm thấy tài khoản với email này. Hãy tạo tài khoản miễn phí trước.'
        : 'No account found for this email. Create a free account first.'
    );
  }

  const candidateHash = await hashPasswordPBKDF2(password, existing.salt);
  if (candidateHash !== existing.passwordHash) {
    throw new Error(
      lang === 'vi' ? 'Mật khẩu chưa chính xác. Vui lòng thử lại.' : 'Incorrect password. Please try again.'
    );
  }

  const remoteProfile = await rtdbRequest<UserProfile>(`users/${existing.uid}/profile`, 'GET').catch(() => null);

  const profile: UserProfile = {
    uid: existing.uid,
    email: existing.email,
    displayName: remoteProfile?.displayName || existing.displayName,
    avatarUrl: remoteProfile?.avatarUrl ?? existing.avatarUrl,
    avatarTone: remoteProfile?.avatarTone || existing.avatarTone || '#273244',
    createdAt: existing.createdAt,
  };

  persistSessionUser(profile);
  return profile;
}

export async function updateUserProfile(profile: UserProfile): Promise<UserProfile> {
  persistSessionUser(profile);
  try {
    await rtdbRequest(`users/${profile.uid}/profile`, 'PUT', profile);
    const emailKey = normalizeEmailKey(profile.email);
    await rtdbRequest(`accounts/${emailKey}`, 'PATCH', {
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl ?? null,
      avatarTone: profile.avatarTone || '#273244',
    });
  } catch {
    // Keep local changes even if offline temporarily
  }
  return profile;
}

export function signOutAccount(): void {
  persistSessionUser(null);
}

/* --------------------------------------------------------------------------
   Projects Sync (Firebase RTDB + Local Cache)
   -------------------------------------------------------------------------- */

function sanitizeProjectForCloud(project: StudioProject): StudioProject {
  return {
    ...project,
    documents: (project.documents || []).slice(0, 15),
    lessons: (project.lessons || []).slice(0, 25),
    funPacks: (project.funPacks || []).slice(0, 15),
    homework: (project.homework || []).slice(0, 25).map((hw) => {
      if (hw.imageDataUrl && hw.imageDataUrl.length > 180_000) {
        return { ...hw, imageDataUrl: undefined };
      }
      return hw;
    }),
  };
}

export async function loadUserProjects(uid: string): Promise<StudioProject[]> {
  const localKey = `${LOCAL_PROJECTS_PREFIX}${uid}`;
  let localList: StudioProject[] = [];
  try {
    const raw = localStorage.getItem(localKey);
    if (raw) localList = JSON.parse(raw) as StudioProject[];
  } catch {
    localList = [];
  }

  try {
    const remoteMap = await rtdbRequest<Record<string, StudioProject>>(`users/${uid}/projects`, 'GET');
    if (remoteMap && typeof remoteMap === 'object') {
      const localById = new Map(localList.map((p) => [p.id, p]));
      const merged = Object.values(remoteMap).map((rp) => {
        const lp = localById.get(rp.id);
        return {
          ...rp,
          documents: rp.documents || [],
          lessons: rp.lessons || [],
          funPacks: rp.funPacks || [],
          homework: (rp.homework || []).map((rh) => {
            const lh = lp?.homework?.find((h) => h.id === rh.id);
            if (!rh.imageDataUrl && lh?.imageDataUrl) {
              return { ...rh, imageDataUrl: lh.imageDataUrl };
            }
            return rh;
          }),
        };
      });
      merged.sort((a, b) => b.updatedAt - a.updatedAt);
      localStorage.setItem(localKey, JSON.stringify(merged));
      return merged;
    }
  } catch {
    // offline fallback
  }

  return localList
    .map((lp) => ({
      ...lp,
      documents: lp.documents || [],
      homework: lp.homework || [],
      lessons: lp.lessons || [],
      funPacks: lp.funPacks || [],
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveUserProject(uid: string, project: StudioProject): Promise<void> {
  const localKey = `${LOCAL_PROJECTS_PREFIX}${uid}`;
  try {
    const raw = localStorage.getItem(localKey);
    const list: StudioProject[] = raw ? JSON.parse(raw) : [];
    const idx = list.findIndex((p) => p.id === project.id);
    if (idx >= 0) list[idx] = project;
    else list.unshift(project);
    localStorage.setItem(localKey, JSON.stringify(list));
  } catch {
    // localStorage full
  }

  try {
    await rtdbRequest(`users/${uid}/projects/${project.id}`, 'PUT', sanitizeProjectForCloud(project));
  } catch {
    // offline safe
  }
}

export async function deleteUserProject(uid: string, projectId: string): Promise<void> {
  const localKey = `${LOCAL_PROJECTS_PREFIX}${uid}`;
  try {
    const raw = localStorage.getItem(localKey);
    if (raw) {
      const list = (JSON.parse(raw) as StudioProject[]).filter((p) => p.id !== projectId);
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
   Daily Quota Enforcement (15 AI Generations/day & 15 AI Edits/day)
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
    // offline safe
  }

  return { allowed: true, quota: updated };
}

/* --------------------------------------------------------------------------
   Transparent User Data Collection (Prompts & Task Metadata in RTDB)
   -------------------------------------------------------------------------- */

export async function logCollectedAiUsage(
  uid: string,
  payload: {
    task: 'office_generate' | 'office_edit' | 'homework_solve' | 'lesson_ask' | 'fun_generate';
    format?: string;
    promptPreview: string;
    hasImage?: boolean;
    lang: string;
  }
): Promise<void> {
  const eventId = `ev_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
  try {
    await rtdbRequest(`collected_data/${uid}/${eventId}`, 'PUT', {
      ...payload,
      promptPreview: payload.promptPreview.slice(0, 400),
      createdAt: Date.now(),
    });
  } catch {
    // Non-blocking
  }
}
