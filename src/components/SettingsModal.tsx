import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Upload, X } from 'lucide-react';
import { t } from '../i18n/strings';
import {
  DAILY_EDIT_LIMIT,
  DAILY_GENERATION_LIMIT,
  type DailyQuota,
  type Language,
  type ThemeMode,
  type UserProfile,
} from '../types/app';

interface SettingsModalProps {
  open: boolean;
  user: UserProfile | null;
  quota: DailyQuota;
  theme: ThemeMode;
  lang: Language;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeLang: (lang: Language) => void;
  onSaveProfile: (updated: UserProfile) => Promise<void>;
  onClose: () => void;
}

async function compressAvatarFile(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const minSide = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - minSide) / 2;
  const sy = (bitmap.height - minSide) / 2;
  ctx.drawImage(bitmap, sx, sy, minSide, minSide, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function SettingsModal({
  open,
  user,
  quota,
  theme,
  lang,
  onChangeTheme,
  onChangeLang,
  onSaveProfile,
  onClose,
}: SettingsModalProps) {
  const copy = t(lang);
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(user?.avatarUrl);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open || !user) return null;

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      setAvatarUrl(dataUrl);
    } catch {
      setNotice(
        lang === 'vi' ? 'Không thể đọc tệp hình ảnh đó.' : 'Could not read that image file.'
      );
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      await onSaveProfile({
        ...user,
        displayName: displayName.trim() || user.displayName,
        avatarUrl,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="settings-modal-overlay" className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="settings-modal-title">
      <div className="glass-panel-strong modal-card">
        <div className="modal-head">
          <div>
            <h2 id="settings-modal-title">{copy.settingsTitle}</h2>
            <p className="modal-sub">{user.email}</p>
          </div>
          <button
            id="settings-modal-close-btn"
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {notice && <div className="alert-banner error">{notice}</div>}

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field-group">
            <span className="field-label">{copy.profilePhotoLabel}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="avatar-btn" style={{ width: 52, height: 52, cursor: 'default' }}>
                {avatarUrl ? (
                  <img src={avatarUrl} alt={displayName} className="avatar-img" />
                ) : (
                  <span
                    className="avatar-initials"
                    style={{ background: user.avatarTone || '#273244' }}
                  >
                    {(displayName || user.displayName).slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <input
                ref={fileRef}
                id="settings-avatar-file-input"
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                style={{ display: 'none' }}
              />
              <button
                id="settings-upload-avatar-btn"
                type="button"
                className="btn btn-sm"
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={14} />
                <span>{copy.uploadAvatarBtn}</span>
              </button>
              {avatarUrl && (
                <button
                  id="settings-reset-avatar-btn"
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setAvatarUrl(undefined)}
                >
                  {copy.removeAvatarBtn}
                </button>
              )}
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="settings-displayname-input" className="field-label">
              {copy.displayNameLabel}
            </label>
            <input
              id="settings-displayname-input"
              type="text"
              className="glass-input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field-group">
              <label htmlFor="settings-lang-select" className="field-label">
                {copy.languageLabel}
              </label>
              <select
                id="settings-lang-select"
                className="glass-select"
                value={lang}
                onChange={(e) => onChangeLang(e.target.value as Language)}
              >
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="settings-theme-select" className="field-label">
                {copy.themeLabel}
              </label>
              <select
                id="settings-theme-select"
                className="glass-select"
                value={theme}
                onChange={(e) => onChangeTheme(e.target.value as ThemeMode)}
              >
                <option value="dark">{copy.darkMode}</option>
                <option value="light">{copy.lightMode}</option>
              </select>
            </div>
          </div>

          <div className="alert-banner" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div className="quota-mini-row">
              <span>{copy.genRemaining}</span>
              <span className="quota-mini-val">
                {Math.max(0, DAILY_GENERATION_LIMIT - quota.generationsUsed)} / {DAILY_GENERATION_LIMIT}
              </span>
            </div>
            <div className="quota-mini-row">
              <span>{copy.editRemaining}</span>
              <span className="quota-mini-val">
                {Math.max(0, DAILY_EDIT_LIMIT - quota.editsUsed)} / {DAILY_EDIT_LIMIT}
              </span>
            </div>
          </div>

          <button id="settings-save-btn" type="submit" className="btn btn-primary" disabled={saving}>
            {copy.saveSettingsBtn}
          </button>
        </form>
      </div>
    </div>
  );
}
