import type { RecentSavedJob } from '../types';

const DB_NAME = 'passportprint-pro-jobs-db';
const STORE_NAME = 'recent_jobs';
const DB_VERSION = 1;
const MAX_RECENT_JOBS = 8;

let memoryFallbackJobs: RecentSavedJob[] = [];

function openJobsDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listRecentJobs(): Promise<RecentSavedJob[]> {
  const db = await openJobsDb();
  if (!db) {
    return [...memoryFallbackJobs].sort((a, b) => b.savedAt - a.savedAt);
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as RecentSavedJob[]) ?? [];
        rows.sort((a, b) => b.savedAt - a.savedAt);
        resolve(rows);
      };
      req.onerror = () => resolve([...memoryFallbackJobs]);
    } catch {
      resolve([...memoryFallbackJobs]);
    }
  });
}

export async function saveRecentJob(job: RecentSavedJob): Promise<RecentSavedJob[]> {
  const existing = await listRecentJobs();
  const deduped = [job, ...existing.filter((j) => j.id !== job.id)].slice(0, MAX_RECENT_JOBS);
  memoryFallbackJobs = deduped;

  const db = await openJobsDb();
  if (!db) return deduped;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const item of deduped) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  return deduped;
}

export async function deleteRecentJob(id: string): Promise<RecentSavedJob[]> {
  const existing = await listRecentJobs();
  const next = existing.filter((j) => j.id !== id);
  memoryFallbackJobs = next;

  const db = await openJobsDb();
  if (!db) return next;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  return next;
}
