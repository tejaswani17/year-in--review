import type { SessionState } from '../shared/types.ts';

const DB_NAME = 'year-in-review-analyst-db';
const DB_VERSION = 1;
const STORE_NAME = 'sessions';
const SESSION_KEY = 'active-session';
const LS_FALLBACK_KEY = 'year-in-review-analyst-session-v1';

export function createEmptySession(): SessionState {
  return {
    version: 1,
    activeScreen: 'welcome',
    files: [],
    entries: [],
    privateKeywords: [],
    analysis: null,
    chatMessages: [],
    planGoals: [],
    story: null,
    isSampleLoaded: false,
    lastUpdated: new Date().toISOString(),
  };
}

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

export async function loadSession(): Promise<SessionState | null> {
  try {
    const db = await openIndexedDb();
    const record = await new Promise<SessionState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(SESSION_KEY);
      req.onsuccess = () => resolve(req.result as SessionState | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (record && typeof record === 'object' && Array.isArray(record.entries)) {
      return record;
    }
  } catch {
    // Fall back to localStorage below
  }

  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionState;
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.entries)) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export async function saveSession(state: SessionState): Promise<void> {
  const payload: SessionState = {
    ...state,
    lastUpdated: new Date().toISOString(),
  };

  try {
    const db = await openIndexedDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(payload, SESSION_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Ignore IndexedDB error and persist to localStorage
  }

  try {
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors if session is very large; IndexedDB already stored it
  }
}

export async function clearAllSessionData(): Promise<void> {
  try {
    const db = await openIndexedDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(SESSION_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Proceed to clear localStorage anyway
  }

  try {
    window.localStorage.removeItem(LS_FALLBACK_KEY);
  } catch {
    // No-op
  }
}
