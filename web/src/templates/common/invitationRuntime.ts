import { getUiStrings, type UiStringDictionary, type UiStringKey } from '@invitehub/shared';

export function isNonEmpty(val: unknown): boolean {
  return val !== null && val !== undefined && String(val).trim() !== '';
}

export function safeHref(url: unknown): string {
  if (!url) return '#';
  const t = String(url).trim();
  if (t.startsWith('/') && !t.startsWith('//')) return t;
  return /^(https?:|mailto:|tel:)/i.test(t) ? t : '#';
}

export function unicodeInitial(name: unknown, fallback = 'A'): string {
  const chars = Array.from(String(name || '').trim());
  return (chars[0] || fallback).toLocaleUpperCase();
}

export function splitStoryParagraphs(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((s) => String(s ?? '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw.split(/\r?\n\s*\r?\n/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export function getNormalizedLanguage(lang: unknown): 'en' | 'hi' | 'pa' {
  return lang === 'hi' || lang === 'pa' ? lang : 'en';
}

export function createTranslator(lang?: string | null, brandName = 'InviteHub', couple = 'the Couple') {
  const dict: UiStringDictionary = getUiStrings(getNormalizedLanguage(lang), brandName, couple);
  return (key: UiStringKey, fallback?: string): string => dict[key] || fallback || '';
}

/** Resolve ISO date or local YYYY-MM-DD[THH:mm[:ss]] against configured timezone without heavy runtime deps. */
export function resolveZonedTimestamp(raw: unknown, timezone = 'Asia/Kolkata'): number {
  if (!isNonEmpty(raw)) return NaN;
  const str = String(raw).trim();
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    return new Date(str).getTime();
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(str);
  if (!match) return new Date(str).getTime();
  const [, y, mo, d, hh = '17', mm = '00', ss = '00'] = match;
  const utcGuess = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(hh), Number(mm), Number(ss));
  const zone = isNonEmpty(timezone) ? String(timezone).trim() : 'Asia/Kolkata';
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = Object.fromEntries(dtf.formatToParts(new Date(utcGuess)).map((p) => [p.type, p.value]));
    const asUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour === '24' ? 0 : parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );
    return utcGuess - (asUtc - utcGuess);
  } catch {
    return utcGuess;
  }
}

function parseYmdParts(rawDate: unknown): [number, number, number] | null {
  if (!isNonEmpty(rawDate)) return null;
  const str = String(rawDate).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (match) {
    return [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return null;
  return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
}

export function deriveYearFromDate(isoDateStr: unknown): string {
  const parts = parseYmdParts(isoDateStr);
  return parts ? String(parts[0]) : '';
}

export function formatFriendlyDate(isoDateStr: unknown, lang: 'en' | 'hi' | 'pa' = 'en'): string {
  if (!isNonEmpty(isoDateStr)) return '';
  const p = parseYmdParts(isoDateStr);
  if (!p) return String(isoDateStr);
  const locale = lang === 'hi' ? 'hi-IN' : lang === 'pa' ? 'pa-IN' : 'en-GB';
  // Use UTC noon + explicit timeZone: 'UTC' so calendar dates never shift by +/- 1 day in any client timezone
  return new Date(Date.UTC(p[0], p[1] - 1, p[2], 12, 0, 0)).toLocaleDateString(locale, {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortBadgeDate(isoDateStr: unknown): string {
  if (!isNonEmpty(isoDateStr)) return '';
  const p = parseYmdParts(isoDateStr);
  if (!p) return String(isoDateStr);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2], 12, 0, 0))
    .toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' })
    .toUpperCase();
}

export function formatFriendlyTime(time24: unknown): string {
  if (!isNonEmpty(time24)) return '';
  const str = String(time24).trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const dt = new Date(str);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    }
  }
  const m = /^(\d{1,2}):(\d{2})/.exec(str);
  if (!m) return str;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (Number.isNaN(h) || Number.isNaN(min)) return str;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(min).padStart(2, '0')} ${suffix}`;
}

export function formatEventTimeRange(ev: {
  start_time?: unknown;
  startTime?: unknown;
  end_time?: unknown;
  endTime?: unknown;
  time_note?: unknown;
  timeNote?: unknown;
}): string {
  const s = formatFriendlyTime(ev.start_time ?? ev.startTime);
  const e = formatFriendlyTime(ev.end_time ?? ev.endTime);
  const note = String(ev.time_note ?? ev.timeNote ?? '').trim();
  if (s && e) return `${s} – ${e}`;
  if (s && note.toLowerCase() === 'onwards') return `${s} onwards`;
  return s || note || '';
}

export type ResolvedVideoMode =
  | { mode: 'embed'; embedUrl: string }
  | { mode: 'native'; url: string }
  | { mode: 'mock' }
  | { mode: 'external'; url: string }
  | { mode: 'none' };

export function resolveVideoPlayback(
  vid: { video_source?: string; video_url?: string | null; video_file_url?: string | null } | null | undefined,
  previewMode: boolean
): ResolvedVideoMode {
  if (!vid) return { mode: 'none' };
  const uploadedUrl = isNonEmpty(vid.video_file_url) ? safeHref(vid.video_file_url) : '#';
  if (vid.video_source === 'upload' && uploadedUrl !== '#') {
    return { mode: 'native', url: uploadedUrl };
  }
  const rawUrl = isNonEmpty(vid.video_url) ? String(vid.video_url).trim() : '';
  if (rawUrl) {
    const yt = rawUrl.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,20})/);
    if (yt) {
      return { mode: 'embed', embedUrl: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0&autoplay=0` };
    }
    const vm = rawUrl.match(/vimeo\.com\/(?:video\/)?(\d{4,15})/);
    if (vm) {
      return { mode: 'embed', embedUrl: `https://player.vimeo.com/video/${vm[1]}?dnt=1&autoplay=0` };
    }
    const ig = rawUrl.match(/instagram\.com\/(?:p|reel|tv)\/([a-zA-Z0-9_-]+)/i);
    if (ig) {
      const kindMatch = rawUrl.match(/instagram\.com\/(p|reel|tv)\//i);
      const kind = kindMatch ? kindMatch[1].toLowerCase() : 'reel';
      return { mode: 'embed', embedUrl: `https://www.instagram.com/${kind}/${ig[1]}/embed` };
    }
    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(rawUrl) && safeHref(rawUrl) !== '#') {
      return { mode: 'native', url: safeHref(rawUrl) };
    }
  }
  if (previewMode) return { mode: 'mock' };
  const fallbackHref = safeHref(vid.video_url || vid.video_file_url);
  return fallbackHref !== '#' ? { mode: 'external', url: fallbackHref } : { mode: 'none' };
}

function escapeIcsText(val: string): string {
  return String(val || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function buildEventIcsContent(input: {
  id?: string;
  eventName: string;
  eventDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  timezone?: string | null;
  defaultTimezone?: string | null;
  description?: string | null;
  venueName?: string | null;
  venueAddress?: string | null;
  venueAreaPublic?: string | null;
  addressLocked?: boolean;
  coupleLine?: string;
  prodId: string;
}): string | null {
  const dateRaw = isNonEmpty(input.eventDate) ? String(input.eventDate).split('T')[0] : '';
  const cleanDate = dateRaw.replace(/-/g, '');
  if (!/^\d{8}$/.test(cleanDate)) return null;

  const sp = String(input.startTime || '18:00').replace(/[^\d:]/g, '').split(':');
  const sh = String(Math.min(23, Math.max(0, Number(sp[0]) || 18))).padStart(2, '0');
  const sm = String(Math.min(59, Math.max(0, Number(sp[1]) || 0))).padStart(2, '0');
  const startHHMM = `${sh}${sm}00`;

  let endDate = cleanDate;
  let endHHMM = '220000';
  if (isNonEmpty(input.endTime) && /\d{1,2}:\d{2}/.test(String(input.endTime))) {
    const ep = String(input.endTime).replace(/[^\d:]/g, '').split(':');
    const eh = String(Math.min(23, Math.max(0, Number(ep[0]) || 21))).padStart(2, '0');
    const em = String(Math.min(59, Math.max(0, Number(ep[1]) || 0))).padStart(2, '0');
    endHHMM = `${eh}${em}00`;
  } else {
    const startHourNum = Number(sh);
    const endHourNum = startHourNum + 3;
    if (endHourNum >= 24) {
      const dObj = new Date(Number(cleanDate.slice(0, 4)), Number(cleanDate.slice(4, 6)) - 1, Number(cleanDate.slice(6, 8)) + 1);
      endDate = `${dObj.getFullYear()}${String(dObj.getMonth() + 1).padStart(2, '0')}${String(dObj.getDate()).padStart(2, '0')}`;
      endHHMM = `${String(endHourNum % 24).padStart(2, '0')}${sm}00`;
    } else {
      endHHMM = `${String(endHourNum).padStart(2, '0')}${sm}00`;
    }
  }

  const rawTz = isNonEmpty(input.timezone)
    ? String(input.timezone).trim()
    : isNonEmpty(input.defaultTimezone)
    ? String(input.defaultTimezone).trim()
    : 'Asia/Kolkata';
  const tz = rawTz.replace(/[^A-Za-z0-9_/+.-]/g, '');

  const addrPart = input.addressLocked ? input.venueAreaPublic || '' : input.venueAddress || input.venueAreaPublic || '';
  const loc = [input.venueName, addrPart].filter(isNonEmpty).join(', ');
  const summary = [input.eventName, input.coupleLine].filter(isNonEmpty).join(' — ');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${input.prodId}`,
    'BEGIN:VEVENT',
    `UID:${input.id || `${cleanDate}-${startHHMM}`}@invitehub`,
    tz ? `DTSTART;TZID=${tz}:${cleanDate}T${startHHMM}` : `DTSTART:${cleanDate}T${startHHMM}`,
    tz ? `DTEND;TZID=${tz}:${endDate}T${endHHMM}` : `DTEND:${endDate}T${endHHMM}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(input.description || '')}`,
    `LOCATION:${escapeIcsText(loc)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadEventIcsFile(input: Parameters<typeof buildEventIcsContent>[0]): void {
  const ics = buildEventIcsContent(input);
  if (!ics) return;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(input.eventName || 'event').toLowerCase().replace(/\s+/g, '-')}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Resolve CSS `object-position` from `customFieldsJson.image_positions` by checking
 * ordered candidate keys (`id`-scoped key, original index key, fallback URL, etc.).
 */
export function resolveImagePosition(
  imagePositions: Record<string, string> | null | undefined,
  candidates: Array<string | null | undefined>,
  fallback = '50% 25%'
): string {
  if (!imagePositions || typeof imagePositions !== 'object') return fallback;
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const k = candidate.trim();
      if (k && typeof imagePositions[k] === 'string' && imagePositions[k].trim()) {
        return imagePositions[k].trim();
      }
    }
  }
  return fallback;
}

/** Convenience wrapper resolving CSS `object-position` directly from a template `data` prop. */
export function resolveTemplateImagePosition(
  customFieldsJson: Record<string, any> | null | undefined,
  candidates: Array<string | null | undefined>,
  fallback = '50% 25%'
): string {
  const map =
    customFieldsJson?.image_positions && typeof customFieldsJson.image_positions === 'object'
      ? (customFieldsJson.image_positions as Record<string, string>)
      : undefined;
  return resolveImagePosition(map, candidates, fallback);
}


