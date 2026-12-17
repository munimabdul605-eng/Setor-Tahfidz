import {
  createSampleSeedData,
  DEFAULT_REFERENSI_SURAT,
  DEFAULT_SETTINGS,
} from '../data/surahData';
import { AppSettings, ReferensiSurat, Santri, Setoran } from '../types';

const STORAGE_KEYS = {
  SANTRI: 'setortahfiz_santri_v1',
  SETORAN: 'setortahfiz_setoran_v1',
  SURAT: 'setortahfiz_referensi_surat_v1',
  SETTINGS: 'setortahfiz_settings_v1',
  SEED_INITIALIZED: 'setortahfiz_seed_initialized_v1',
};

const IDB_NAME = 'SetorTahfizDB';
const IDB_STORE = 'kv_store';

function openIDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve(null);
      return;
    }
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openIDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openIDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors if localStorage is full; IndexedDB mirror still runs
  }
  void idbSet(key, value);
}

export interface DatabaseState {
  santri: Santri[];
  setoran: Setoran[];
  referensiSurat: ReferensiSurat[];
  settings: AppSettings;
}

export async function initializeDatabase(): Promise<DatabaseState> {
  const alreadySeeded = window.localStorage.getItem(STORAGE_KEYS.SEED_INITIALIZED) === 'true';

  if (alreadySeeded) {
    let santri = readLocal<Santri[]>(STORAGE_KEYS.SANTRI, []);
    let setoran = readLocal<Setoran[]>(STORAGE_KEYS.SETORAN, []);
    let surat = readLocal<ReferensiSurat[]>(STORAGE_KEYS.SURAT, DEFAULT_REFERENSI_SURAT);
    let settings = readLocal<AppSettings>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);

    if (santri.length === 0) {
      const idbSantri = await idbGet<Santri[]>(STORAGE_KEYS.SANTRI);
      if (idbSantri && idbSantri.length > 0) santri = idbSantri;
    }
    if (setoran.length === 0) {
      const idbSetoran = await idbGet<Setoran[]>(STORAGE_KEYS.SETORAN);
      if (idbSetoran && idbSetoran.length > 0) setoran = idbSetoran;
    }
    if (surat.length === 0) surat = DEFAULT_REFERENSI_SURAT;

    return {
      santri,
      setoran,
      referensiSurat: surat,
      settings: { ...DEFAULT_SETTINGS, ...settings },
    };
  }

  // First run: gunakan data bawaan 100% lokal tanpa panggilan jaringan
  const sample = createSampleSeedData();
  const seedSantri: Santri[] = sample.santri;
  const seedSetoran: Setoran[] = sample.setoran;
  const seedSurat: ReferensiSurat[] = [...DEFAULT_REFERENSI_SURAT];

  const initialSettings = { ...DEFAULT_SETTINGS };

  writeLocal(STORAGE_KEYS.SANTRI, seedSantri);
  writeLocal(STORAGE_KEYS.SETORAN, seedSetoran);
  writeLocal(STORAGE_KEYS.SURAT, seedSurat);
  writeLocal(STORAGE_KEYS.SETTINGS, initialSettings);
  window.localStorage.setItem(STORAGE_KEYS.SEED_INITIALIZED, 'true');

  return {
    santri: seedSantri,
    setoran: seedSetoran,
    referensiSurat: seedSurat,
    settings: initialSettings,
  };
}

export function saveSantriList(santri: Santri[]): void {
  writeLocal(STORAGE_KEYS.SANTRI, santri);
}

export function saveSetoranList(setoran: Setoran[]): void {
  writeLocal(STORAGE_KEYS.SETORAN, setoran);
}

export function saveReferensiSuratList(surat: ReferensiSurat[]): void {
  writeLocal(STORAGE_KEYS.SURAT, surat);
}

export function saveAppSettings(settings: AppSettings): void {
  writeLocal(STORAGE_KEYS.SETTINGS, settings);
}
