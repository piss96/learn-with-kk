import React, { useState } from 'react';
import { Check, Database, X } from 'lucide-react';
import {
  DEFAULT_RTDB_URL,
  getFirebaseRuntimeConfig,
  saveFirebaseRuntimeConfig,
} from '../services/firebaseService';
import type { Language } from '../types/app';

interface FirebaseConfigModalProps {
  lang: Language;
  onClose: () => void;
}

export const FirebaseConfigModal: React.FC<FirebaseConfigModalProps> = ({ lang, onClose }) => {
  const existing = getFirebaseRuntimeConfig();
  const [apiKey, setApiKey] = useState(existing.apiKey);
  const [authDomain, setAuthDomain] = useState(existing.authDomain);
  const [databaseURL, setDatabaseURL] = useState(existing.databaseURL || DEFAULT_RTDB_URL);
  const [projectId, setProjectId] = useState(existing.projectId || 'learn-with-kk');
  const [appId, setAppId] = useState(existing.appId || '');
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveFirebaseRuntimeConfig({
      apiKey: apiKey.trim(),
      authDomain: authDomain.trim(),
      databaseURL: databaseURL.trim(),
      projectId: projectId.trim(),
      appId: appId.trim(),
    });
    setSaved(true);
    setTimeout(() => {
      onClose();
    }, 650);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: 540 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Database size={18} style={{ color: 'var(--accent-sage)' }} />
            <h3 style={{ fontSize: 19 }}>Firebase Auth &amp; Realtime Database</h3>
          </div>
          <button type="button" className="btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
          {lang === 'vi'
            ? 'Cơ sở dữ liệu Realtime Database (asia-southeast1) đã được kết nối sẵn! Để bật cửa sổ popup OAuth gốc của Firebase cho Google & Apple, hãy dán Web API Key từ Firebase Console → Project Settings (hoặc cấu hình trong file .env).'
            : 'Your asia-southeast1 Realtime Database is already active and syncing! To enable native Firebase OAuth popup windows for Google & Apple Sign-In, paste your public Firebase Web API Key from Firebase Console → Project Settings (or set VITE_FIREBASE_API_KEY in .env).'}
        </p>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="field-group">
            <label className="field-label" htmlFor="fb-rtdb-url">
              Realtime Database URL
            </label>
            <input
              id="fb-rtdb-url"
              className="input-text"
              value={databaseURL}
              onChange={(e) => setDatabaseURL(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field-group">
              <label className="field-label" htmlFor="fb-project-id">
                Project ID
              </label>
              <input
                id="fb-project-id"
                className="input-text"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="fb-auth-domain">
                Auth Domain
              </label>
              <input
                id="fb-auth-domain"
                className="input-text"
                value={authDomain}
                onChange={(e) => setAuthDomain(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="fb-api-key">
              Firebase Web API Key (Optional for Email/RTDB, required for native Google/Apple popup)
            </label>
            <input
              id="fb-api-key"
              className="input-text"
              placeholder="AIzaSy..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="fb-app-id">
              Firebase App ID (Optional)
            </label>
            <input
              id="fb-app-id"
              className="input-text"
              placeholder="1:123456789:web:abcdef"
              value={appId}
              onChange={(e) => setAppId(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {lang === 'vi' ? 'Đóng' : 'Close'}
            </button>
            <button type="submit" id="btn-save-fb-config" className="btn btn-primary">
              <Check size={15} />
              <span>{saved ? 'Saved!' : lang === 'vi' ? 'Lưu cấu hình' : 'Save Configuration'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
