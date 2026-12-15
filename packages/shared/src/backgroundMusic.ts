export interface DefaultMusicTrack {
  id: string;
  title: string;
  url: string;
}

export const DEFAULT_BACKGROUND_MUSIC_TRACKS: readonly DefaultMusicTrack[] = [
  {
    id: 'wedding-classic',
    title: 'Wedding Ensemble',
    url: '/audio/atlasaudio-wedding-645071.mp3',
  },
  {
    id: 'wedding-cinematic',
    title: 'Cinematic Wedding',
    url: '/audio/atlasaudio-wedding-cinematic-648364.mp3',
  },
  {
    id: 'wedding-happy',
    title: 'Joyful Celebration',
    url: '/audio/atlasaudio-wedding-happy-648370.mp3',
  },
  {
    id: 'wedding-romantic',
    title: 'Romantic Strings',
    url: '/audio/atlasaudio-wedding-romantic-648371.mp3',
  },
] as const;

export const LEGACY_DEFAULT_AUDIO_URLS = new Set<string>([
  '/audio/gulab-mahal-ambient.wav',
]);

/**
 * Deterministically assign one of the default background MP3 tracks per template slug
 * (falling back to Math.random when no template slug/seed is supplied).
 */
export function pickDefaultBackgroundMusic(seed?: string | null): DefaultMusicTrack {
  const cleanSeed = typeof seed === 'string' ? seed.trim().toLowerCase() : '';
  if (!cleanSeed) {
    const idx = Math.floor(Math.random() * DEFAULT_BACKGROUND_MUSIC_TRACKS.length);
    return DEFAULT_BACKGROUND_MUSIC_TRACKS[idx] || DEFAULT_BACKGROUND_MUSIC_TRACKS[0];
  }
  let hash = 2166136261;
  for (let i = 0; i < cleanSeed.length; i++) {
    hash ^= cleanSeed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const idx = (hash >>> 0) % DEFAULT_BACKGROUND_MUSIC_TRACKS.length;
  return DEFAULT_BACKGROUND_MUSIC_TRACKS[idx] || DEFAULT_BACKGROUND_MUSIC_TRACKS[0];
}

/**
 * Check whether an audio URL is a retired legacy default track (such as the old .wav asset).
 */
export function isLegacyDefaultAudioUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  return LEGACY_DEFAULT_AUDIO_URLS.has(url.trim());
}

/**
 * Replace retired legacy default audio URLs or missing defaults with a template-selected MP3,
 * while strictly preserving custom user-uploaded URLs and intentional blank (`''`) removals.
 */
export function resolveMusicUrlWithDefault(
  rawUrl: string | null | undefined,
  templateSeed?: string | null,
  options?: { fillEmpty?: boolean }
): string {
  if (typeof rawUrl === 'string') {
    const trimmed = rawUrl.trim();
    if (trimmed) {
      return isLegacyDefaultAudioUrl(trimmed)
        ? pickDefaultBackgroundMusic(templateSeed).url
        : trimmed;
    }
    if (!options?.fillEmpty) {
      return '';
    }
  }
  if (rawUrl === null && !options?.fillEmpty) {
    return '';
  }
  return pickDefaultBackgroundMusic(templateSeed).url;
}

