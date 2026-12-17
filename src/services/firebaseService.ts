import {
  DAILY_EDIT_LIMIT,
  DAILY_GENERATION_LIMIT,
  type DailyQuota,
  type OfficeDocument,
  type StudioProject,
  type UserProfile,
} from '../types/app';
import {
  checkLoginThrottle,
  clearLoginFailures,
  constantTimeEqual,
  evaluatePasswordStrength,
  generateCryptoHexSalt,
  isSafeRasterDataUrl,
  recordLoginFailure,
  sanitizeControlChars,
} from '../utils/security';

export const RTDB_BASE_URL = (
  import.meta.env.VITE_FIREBASE_DATABASE_URL ||
  'https://learn-with-kk-default-rtdb.asia-southeast1.firebasedatabase.app'
).replace(/\/$/, '');

const SESSION_KEY = 'kkstudio_active_user';
const LOCAL_PROJECTS_PREFIX = 'kkstudio_projects_';
const LOCAL_QUOTA_PREFIX = 'kkstudio_quota_';
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS_V1 = 60_000;
const PBKDF2_ITERATIONS_V2 = 210_000;

const AVATAR_TONES = ['#273244', '#2c3d37', '#3f2e3c', '#3b3428', '#25334a', '#2d2d35'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
    throw new Error(`Firebase RTDB ${method} failed (${res.status})`);
  }
  return (await res.json()) as T | null;
}

function normalizeEmailKey(email: string): string {
  return email.trim().toLowerCase().replace(/[.#$[\]/]/g, '_');
}

async function hashPasswordPBKDF2(
  password: string,
  salt: string,
  iterations = PBKDF2_ITERATIONS_V2
): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(salt),
      iterations,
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
  hashVersion?: number;
  createdAt: number;
}

interface PersistedSessionEnvelope {
  profile: UserProfile;
  expiresAt: number;
}

function isValidUserProfile(val: unknown): val is UserProfile {
  if (!val || typeof val !== 'object') return false;
  const u = val as Record<string, unknown>;
  return (
    typeof u.uid === 'string' &&
    u.uid.startsWith('usr_') &&
    typeof u.email === 'string' &&
    EMAIL_RE.test(u.email) &&
    typeof u.displayName === 'string' &&
    typeof u.createdAt === 'number'
  );
}

export function getSavedSessionUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;

    // New envelope with expiration check
    if (parsed && typeof parsed === 'object' && 'profile' in parsed && 'expiresAt' in parsed) {
      const env = parsed as PersistedSessionEnvelope;
      if (typeof env.expiresAt !== 'number' || Date.now() > env.expiresAt) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      if (!isValidUserProfile(env.profile)) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return {
        ...env.profile,
        avatarUrl: isSafeRasterDataUrl(env.profile.avatarUrl, 90_000) ? env.profile.avatarUrl : undefined,
      };
    }

    // Migrate legacy raw UserProfile cleanly into timed session envelope
    if (isValidUserProfile(parsed)) {
      persistSessionUser(parsed);
      return parsed;
    }

    localStorage.removeItem(SESSION_KEY);
    return null;
  } catch {
    return null;
  }
}

function persistSessionUser(user: UserProfile | null): void {
  if (!user) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    const safeProfile: UserProfile = {
      uid: user.uid,
      email: user.email,
      displayName: sanitizeControlChars(user.displayName, 64) || user.email.split('@')[0],
      avatarUrl: isSafeRasterDataUrl(user.avatarUrl, 90_000) ? user.avatarUrl : undefined,
      avatarTone: /^#[0-9a-f]{6}$/i.test(user.avatarTone || '') ? user.avatarTone : '#273244',
      createdAt: user.createdAt,
    };
    const envelope: PersistedSessionEnvelope = {
      profile: safeProfile,
      expiresAt: Date.now() + SESSION_TTL_MS,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(envelope));
  }
}

export async function signUpAccount(
  displayName: string,
  email: string,
  password: string,
  lang: 'en' | 'vi' = 'vi'
): Promise<UserProfile> {
  const cleanEmail = sanitizeControlChars(email, 120).toLowerCase();
  const cleanName = sanitizeControlChars(displayName, 64) || cleanEmail.split('@')[0];

  if (!EMAIL_RE.test(cleanEmail)) {
    throw new Error(
      lang === 'vi' ? 'Vui lòng nhập địa chỉ email hợp lệ.' : 'Please enter a valid email address.'
    );
  }

  const strength = evaluatePasswordStrength(password, lang);
  if (!strength.valid) {
    throw new Error(strength.hint);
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
  const salt = generateCryptoHexSalt(16);
  const passwordHash = await hashPasswordPBKDF2(password, salt, PBKDF2_ITERATIONS_V2);
  const avatarTone = AVATAR_TONES[Math.floor(Math.random() * AVATAR_TONES.length)];
  const createdAt = Date.now();

  const record: AccountRecord = {
    uid,
    email: cleanEmail,
    displayName: cleanName,
    avatarTone,
    salt,
    passwordHash,
    hashVersion: 2,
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

  clearLoginFailures(emailKey);
  persistSessionUser(profile);
  await rtdbRequest(`users/${uid}/profile`, 'PUT', profile).catch(() => null);
  return profile;
}

export async function signInAccount(
  email: string,
  password: string,
  lang: 'en' | 'vi' = 'vi'
): Promise<UserProfile> {
  const cleanEmail = sanitizeControlChars(email, 120).toLowerCase();
  if (!EMAIL_RE.test(cleanEmail)) {
    throw new Error(
      lang === 'vi' ? 'Vui lòng nhập địa chỉ email hợp lệ.' : 'Please enter a valid email address.'
    );
  }

  const emailKey = normalizeEmailKey(cleanEmail);
  const throttle = checkLoginThrottle(emailKey);
  if (!throttle.allowed) {
    throw new Error(
      lang === 'vi'
        ? `Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau ${throttle.waitSeconds} giây.`
        : `Too many failed sign-in attempts. Please wait ${throttle.waitSeconds} seconds.`
    );
  }

  const existing = await rtdbRequest<AccountRecord>(`accounts/${emailKey}`, 'GET');
  if (!existing || !existing.uid || !existing.salt || !existing.passwordHash) {
    recordLoginFailure(emailKey);
    throw new Error(
      lang === 'vi'
        ? 'Email hoặc mật khẩu chưa chính xác. Nếu chưa có tài khoản, hãy đăng ký miễn phí.'
        : 'Invalid email or password. Need an account? Switch to Create account.'
    );
  }

  const iterations = existing.hashVersion === 2 ? PBKDF2_ITERATIONS_V2 : PBKDF2_ITERATIONS_V1;
  const candidateHash = await hashPasswordPBKDF2(password, existing.salt, iterations);
  if (!constantTimeEqual(candidateHash, existing.passwordHash)) {
    const fail = recordLoginFailure(emailKey);
    if (fail.locked) {
      throw new Error(
        lang === 'vi'
          ? `Quá nhiều lần nhập sai. Tài khoản tạm khóa ${fail.waitSeconds} giây để bảo vệ an toàn.`
          : `Too many failed attempts. Temporarily paused for ${fail.waitSeconds} seconds for security.`
      );
    }
    throw new Error(
      lang === 'vi'
        ? 'Email hoặc mật khẩu chưa chính xác. Vui lòng thử lại.'
        : 'Invalid email or password. Please try again.'
    );
  }

  clearLoginFailures(emailKey);

  // Seamlessly upgrade legacy v1 (60k rounds) account hashes to v2 (210k rounds)
  if (existing.hashVersion !== 2) {
    const newSalt = generateCryptoHexSalt(16);
    const upgradedHash = await hashPasswordPBKDF2(password, newSalt, PBKDF2_ITERATIONS_V2);
    void rtdbRequest(`accounts/${emailKey}`, 'PATCH', {
      salt: newSalt,
      passwordHash: upgradedHash,
      hashVersion: 2,
    }).catch(() => null);
  }

  const remoteProfile = await rtdbRequest<UserProfile>(`users/${existing.uid}/profile`, 'GET').catch(() => null);

  const profile: UserProfile = {
    uid: existing.uid,
    email: existing.email,
    displayName: remoteProfile?.displayName || existing.displayName,
    avatarUrl: isSafeRasterDataUrl(remoteProfile?.avatarUrl ?? existing.avatarUrl, 90_000)
      ? remoteProfile?.avatarUrl ?? existing.avatarUrl
      : undefined,
    avatarTone: remoteProfile?.avatarTone || existing.avatarTone || '#273244',
    createdAt: existing.createdAt,
  };

  persistSessionUser(profile);
  return profile;
}

export async function updateUserProfile(profile: UserProfile): Promise<UserProfile> {
  const sanitized: UserProfile = {
    ...profile,
    displayName: sanitizeControlChars(profile.displayName, 64) || profile.email.split('@')[0],
    avatarUrl: isSafeRasterDataUrl(profile.avatarUrl, 90_000) ? profile.avatarUrl : undefined,
    avatarTone: /^#[0-9a-f]{6}$/i.test(profile.avatarTone || '') ? profile.avatarTone : '#273244',
  };
  persistSessionUser(sanitized);
  try {
    await rtdbRequest(`users/${sanitized.uid}/profile`, 'PUT', sanitized);
    const emailKey = normalizeEmailKey(sanitized.email);
    await rtdbRequest(`accounts/${emailKey}`, 'PATCH', {
      displayName: sanitized.displayName,
      avatarUrl: sanitized.avatarUrl ?? null,
      avatarTone: sanitized.avatarTone || '#273244',
    });
  } catch {
    // Keep local changes even if offline temporarily
  }
  return sanitized;
}

export function signOutAccount(): void {
  persistSessionUser(null);
}

/* --------------------------------------------------------------------------
   Projects Sync (Firebase RTDB + Local Cache, Compact Media Hygiene)
   -------------------------------------------------------------------------- */

const MAX_CLOUD_IMAGE_CHARS = 120_000;

function sanitizeDocForCloud(doc: OfficeDocument): OfficeDocument {
  if (doc.format === 'pptx' && doc.slides) {
    return {
      ...doc,
      slides: doc.slides.map((sl) => ({
        ...sl,
        elements: sl.elements?.map((el) =>
          el.kind === 'image' && el.imageUrl && el.imageUrl.length > MAX_CLOUD_IMAGE_CHARS
            ? { ...el, imageUrl: undefined }
            : el
        ),
      })),
    };
  }
  if (doc.format === 'poster' && doc.poster) {
    return {
      ...doc,
      poster: {
        ...doc.poster,
        backgroundImageUrl:
          doc.poster.backgroundImageUrl && doc.poster.backgroundImageUrl.length > MAX_CLOUD_IMAGE_CHARS
            ? undefined
            : doc.poster.backgroundImageUrl,
        elements: doc.poster.elements.map((el) =>
          el.kind === 'image' && el.imageUrl && el.imageUrl.length > MAX_CLOUD_IMAGE_CHARS
            ? { ...el, imageUrl: undefined }
            : el
        ),
      },
    };
  }
  if (doc.format === 'docx' && doc.word?.blocks) {
    return {
      ...doc,
      word: {
        ...doc.word,
        blocks: doc.word.blocks.map((b) =>
          b.kind === 'image' && b.imageUrl && b.imageUrl.length > MAX_CLOUD_IMAGE_CHARS
            ? { ...b, imageUrl: undefined }
            : b
        ),
      },
    };
  }
  return doc;
}

function hydrateDocMediaFromLocal(remoteDoc: OfficeDocument, localDoc?: OfficeDocument): OfficeDocument {
  if (!localDoc) return remoteDoc;
  if (remoteDoc.format === 'pptx' && remoteDoc.slides && localDoc.slides) {
    const localSlideMap = new Map(localDoc.slides.map((s) => [s.id, s]));
    return {
      ...remoteDoc,
      slides: remoteDoc.slides.map((rs) => {
        const ls = localSlideMap.get(rs.id);
        if (!ls?.elements || !rs.elements) return rs;
        const localElMap = new Map(ls.elements.map((e) => [e.id, e]));
        return {
          ...rs,
          elements: rs.elements.map((re) => {
            if (re.kind === 'image' && !re.imageUrl) {
              const le = localElMap.get(re.id);
              if (le?.imageUrl) return { ...re, imageUrl: le.imageUrl };
            }
            return re;
          }),
        };
      }),
    };
  }
  if (remoteDoc.format === 'poster' && remoteDoc.poster && localDoc.poster) {
    const localElMap = new Map(localDoc.poster.elements.map((e) => [e.id, e]));
    return {
      ...remoteDoc,
      poster: {
        ...remoteDoc.poster,
        backgroundImageUrl: remoteDoc.poster.backgroundImageUrl || localDoc.poster.backgroundImageUrl,
        elements: remoteDoc.poster.elements.map((re) => {
          if (re.kind === 'image' && !re.imageUrl) {
            const le = localElMap.get(re.id);
            if (le?.imageUrl) return { ...re, imageUrl: le.imageUrl };
          }
          return re;
        }),
      },
    };
  }
  return remoteDoc;
}

function sanitizeProjectForCloud(project: StudioProject): StudioProject {
  return {
    ...project,
    documents: (project.documents || []).slice(0, 15).map(sanitizeDocForCloud),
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
        const localDocMap = new Map((lp?.documents || []).map((d) => [d.id, d]));
        return {
          ...rp,
          documents: (rp.documents || []).map((rd) => hydrateDocMediaFromLocal(rd, localDocMap.get(rd.id))),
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
      try {
        localStorage.setItem(localKey, JSON.stringify(merged));
      } catch {
        // localStorage full
      }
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
      promptPreview: sanitizeControlChars(payload.promptPreview, 400),
      createdAt: Date.now(),
    });
  } catch {
    // Non-blocking
  }
}
