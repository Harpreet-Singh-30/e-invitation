import api from '../lib/api';
import { registerThemeInCatalog } from '../templates/registry';
import { loadTemplateGalleryChunk } from './preloadRoutes';

export interface PublicThemesResponse {
  themes: any[];
  supportWhatsappNumber?: string;
}

export interface CachedPublicThemesSnapshot {
  payload: PublicThemesResponse;
  isStale: boolean;
}

const STORAGE_KEY = 'ih_public_themes_v2';
const FRESH_TTL_MS = 30_000;
const MAX_STALE_MS = 15 * 60_000;

let memoryPayload: PublicThemesResponse | null = null;
let memorySavedAt = 0;
let lastErrorAt = 0;
let inflightRequest: Promise<PublicThemesResponse> | null = null;
let galleryPrefetched = false;

function registerPayloadThemes(payload: PublicThemesResponse): void {
  if (!Array.isArray(payload?.themes)) return;
  payload.themes.forEach((t) => {
    try {
      registerThemeInCatalog(t);
    } catch {
      // Ignore individual malformed entries
    }
  });
}

function readStorageSnapshot(): { payload: PublicThemesResponse; savedAt: number } | null {
  if (typeof window === 'undefined') return null;
  for (const store of [window.localStorage, window.sessionStorage]) {
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.payload?.themes) || typeof parsed.savedAt !== 'number') {
        continue;
      }
      if (Date.now() - parsed.savedAt > MAX_STALE_MS) {
        continue;
      }
      return parsed;
    } catch {
      // Ignore storage access or parse issues
    }
  }
  return null;
}

function writeCacheSnapshot(payload: PublicThemesResponse): void {
  memoryPayload = payload;
  memorySavedAt = Date.now();
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify({ payload, savedAt: memorySavedAt });
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function getCachedPublicThemesSnapshot(): CachedPublicThemesSnapshot | null {
  const now = Date.now();
  if (memoryPayload && now - memorySavedAt <= MAX_STALE_MS) {
    registerPayloadThemes(memoryPayload);
    return {
      payload: memoryPayload,
      isStale: now - memorySavedAt > FRESH_TTL_MS,
    };
  }

  const stored = readStorageSnapshot();
  if (stored) {
    memoryPayload = stored.payload;
    memorySavedAt = stored.savedAt;
    registerPayloadThemes(stored.payload);
    return {
      payload: stored.payload,
      isStale: now - stored.savedAt > FRESH_TTL_MS,
    };
  }

  return null;
}

export function loadPublicThemes(options?: { forceRefresh?: boolean }): Promise<PublicThemesResponse> {
  const forceRefresh = Boolean(options?.forceRefresh);
  const now = Date.now();

  if (!forceRefresh && memoryPayload && now - memorySavedAt <= FRESH_TTL_MS) {
    registerPayloadThemes(memoryPayload);
    return Promise.resolve(memoryPayload);
  }

  if (inflightRequest) {
    return inflightRequest;
  }

  if (!forceRefresh && lastErrorAt && now - lastErrorAt < 8_000) {
    return Promise.reject(new Error('Recent public themes fetch failed'));
  }

  inflightRequest = api
    .get('/api/public/themes', { params: { mode: 'gallery' } })
    .then((res) => {
      if (!res.data?.themes || !Array.isArray(res.data.themes)) {
        throw new Error('Invalid themes payload');
      }
      const normalized: PublicThemesResponse = {
        themes: res.data.themes,
        supportWhatsappNumber:
          typeof res.data?.supportWhatsappNumber === 'string' && res.data.supportWhatsappNumber.trim()
            ? res.data.supportWhatsappNumber.trim()
            : undefined,
      };
      lastErrorAt = 0;
      registerPayloadThemes(normalized);
      writeCacheSnapshot(normalized);
      return normalized;
    })
    .catch((err) => {
      lastErrorAt = Date.now();
      throw err;
    })
    .finally(() => {
      inflightRequest = null;
    });

  return inflightRequest;
}

export function prefetchTemplateGalleryExperience(): void {
  if (!galleryPrefetched) {
    galleryPrefetched = true;
    void loadTemplateGalleryChunk().catch(() => {
      galleryPrefetched = false;
    });
  }
  const snap = getCachedPublicThemesSnapshot();
  if (!snap || snap.isStale) {
    void loadPublicThemes({ forceRefresh: Boolean(snap) }).catch(() => {
      // Gallery page handles API fallback if offline
    });
  }
}
