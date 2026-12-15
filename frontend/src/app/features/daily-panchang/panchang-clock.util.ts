export type ClockFormatMode = '12h' | '24h' | '24+' | 'vedic';
export type ClockLanguage = 'hi' | 'en';

/**
 * Localises the English time words the API and this util produce
 * ("Until 04:12 PM (+1d)", "AM/PM", "Gh/Pa", "Full Night") into Hindi.
 * English text is returned unchanged.
 */
export function localizeTimeText(text: string | null | undefined, lang: ClockLanguage = 'en'): string {
  if (!text) return '';
  if (lang !== 'hi') return text;
  let out = text;
  const until = /^\s*until\s+/i.test(out);
  if (until) out = out.replace(/^\s*until\s+/i, '');
  out = out
    .replace(/\(\+1d\)/g, '(+1 दिन)')
    .replace(/\bFull Night\b/gi, 'पूरी रात')
    .replace(/(\d{1,2}:\d{2})\s*AM\b/g, 'पूर्वाह्न $1')
    .replace(/(\d{1,2}:\d{2})\s*PM\b/g, 'अपराह्न $1')
    .replace(/(\d+) Gh (\d+) Pa/g, '$1 घटी $2 पल')
    .replace(/\b(\d+)h (\d+)m (\d+)s\b/g, '$1 घं $2 मि $3 से');
  return until ? `${out} तक` : out;
}

export function parseRangeOrEndTime(raw: string | null | undefined, sunriseMins: number): [number, number] | null {
  if (!raw) return null;
  const parts = raw.split(/\s*-\s*/);
  if (parts.length === 2) {
    const s = parseSingleTime(parts[0], sunriseMins);
    const e = parseSingleTime(parts[1], s ?? sunriseMins);
    if (s !== null && e !== null) {
      return [s, e < s ? e + 1440 : e];
    }
  }
  return null;
}

export function formatMinutesAsClock(
  minutesFromMidnight: number,
  mode: ClockFormatMode,
  sunriseMinutes: number,
  lang: ClockLanguage = 'en'
): string {
  return localizeTimeText(formatMinutesAsClockEn(minutesFromMidnight, mode, sunriseMinutes), lang);
}

function formatMinutesAsClockEn(minutesFromMidnight: number, mode: ClockFormatMode, sunriseMinutes: number): string {
  if (!Number.isFinite(minutesFromMidnight)) return '';

  if (mode === 'vedic') {
    const elapsedMins = ((minutesFromMidnight - sunriseMinutes) % 1440 + 1440) % 1440;
    const totalPalas = Math.round(elapsedMins * 2.5); // 24h = 1440 min = 60 Ghati = 3600 Pala -> 2.5 Pala / min
    const ghati = Math.floor(totalPalas / 60) % 60;
    const pala = totalPalas % 60;
    return `${String(ghati).padStart(2, '0')} Gh ${String(pala).padStart(2, '0')} Pa`;
  }

  const totalRounded = Math.round(minutesFromMidnight);
  const isNextDay = totalRounded >= 1440;
  const wrapped = ((totalRounded % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const m = wrapped % 60;

  if (mode === '24+') {
    const hPlus = isNextDay ? h24 + 24 : h24;
    return `${String(hPlus).padStart(2, '0')}:${String(m).padStart(2, '0')}${isNextDay ? '+' : ''}`;
  }

  if (mode === '24h') {
    return `${String(h24).padStart(2, '0')}:${String(m).padStart(2, '0')}${isNextDay ? ' (+1d)' : ''}`;
  }

  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}${isNextDay ? ' (+1d)' : ''}`;
}

export function formatMinutesRange(
  startMins: number,
  endMins: number,
  mode: ClockFormatMode,
  sunriseMinutes: number,
  lang: ClockLanguage = 'en'
): string {
  return `${formatMinutesAsClock(startMins, mode, sunriseMinutes, lang)} – ${formatMinutesAsClock(endMins, mode, sunriseMinutes, lang)}`;
}

export function convertDisplayString(
  raw: string | null | undefined,
  mode: ClockFormatMode,
  sunriseMinutes: number,
  lang: ClockLanguage = 'en'
): string {
  return localizeTimeText(convertDisplayStringEn(raw, mode, sunriseMinutes), lang);
}

function convertDisplayStringEn(raw: string | null | undefined, mode: ClockFormatMode, sunriseMinutes: number): string {
  if (!raw) return '';
  if (mode === '12h') return raw;

  const trimmed = raw.trim();
  const range = parseRangeOrEndTime(trimmed, sunriseMinutes);
  if (range) {
    return formatMinutesRange(range[0], range[1], mode, sunriseMinutes);
  }

  const single = parseSingleTime(trimmed, sunriseMinutes);
  if (single !== null) {
    const prefix = trimmed.toLowerCase().startsWith('until ') ? 'Until ' : '';
    return `${prefix}${formatMinutesAsClock(single, mode, sunriseMinutes)}`;
  }
  return trimmed;
}

function parseSingleTime(raw: string, refMins: number): number | null {
  const clean = raw.trim();
  const m = clean.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return null;
  let h = Number(m[1]);
  const mins = Number(m[2]);
  const ampm = m[3]?.toUpperCase();
  if (ampm === 'PM' && h < 12) h += 12;
  if (ampm === 'AM' && h === 12) h = 0;

  let val = h * 60 + mins;
  if (clean.includes('+1d') || val < refMins - 180) {
    if (clean.includes('+1d')) val += 1440;
  }
  return val;
}

/**
 * Current wall-clock time at the Panchang location, expressed in the Panchang-day frame
 * (minutes from the selected date's midnight; values past 1440 belong to the night after).
 * Returns null when "now" is outside the selected sunrise-to-sunrise day.
 */
export function locationNowMinutes(
  dateKey: string,
  utcOffsetHours: number,
  dayStartMinutes: number,
  dayEndMinutes: number,
  nowMs: number = Date.now()
): number | null {
  if (!dateKey || !Number.isFinite(utcOffsetHours)) return null;
  const local = new Date(nowMs + utcOffsetHours * 3_600_000);
  const localKey = local.toISOString().slice(0, 10);
  const mins = local.getUTCHours() * 60 + local.getUTCMinutes() + local.getUTCSeconds() / 60;
  if (localKey === dateKey) {
    return mins >= dayStartMinutes && mins <= dayEndMinutes ? mins : null;
  }
  const next = new Date(`${dateKey}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  if (localKey === next.toISOString().slice(0, 10) && mins + 1440 <= dayEndMinutes) {
    return mins + 1440;
  }
  return null;
}

/** Parses a "08:23 AM - 09:41 AM" style range into the sunrise-to-sunrise frame. */
export function rangeInDayFrame(raw: string | null | undefined, sunriseMinutes: number): [number, number] | null {
  const r = parseRangeOrEndTime(raw, sunriseMinutes);
  if (!r) return null;
  // Windows that end before sunrise (e.g. Brahma Muhurta) belong to the end of the Panchang day;
  // a window that straddles sunrise stays on this morning.
  return r[1] <= sunriseMinutes + 1 ? [r[0] + 1440, r[1] + 1440] : r;
}

const TITHI_NAMES = [
  'pratipada', 'dwitiya', 'tritiya', 'chaturthi', 'panchami', 'shashthi', 'saptami',
  'ashtami', 'navami', 'dashami', 'ekadashi', 'dwadashi', 'trayodashi', 'chaturdashi'
];
const TITHI_ALIASES: Record<string, number> = {
  prathama: 0, pratipad: 0, padyami: 0, dvitiya: 1, dwithiya: 1, triteeya: 2, chaturti: 3,
  shashti: 5, sashti: 5, shasthi: 5, dasami: 9, ekadasi: 10, dvadashi: 11, dwadasi: 11, trayodasi: 12, chaturdasi: 13
};

/**
 * Approximate Moon–Sun elongation (0–360°) for a Tithi name such as "Shukla Panchami",
 * advanced by the fraction of that Tithi already elapsed. Null when the name is unknown.
 */
export function tithiElongationDeg(tithi: string, paksha: string, percentElapsed = 50): number | null {
  const t = (tithi || '').toLowerCase();
  const frac = Math.min(1, Math.max(0, (percentElapsed || 0) / 100));
  if (t.includes('purnima') || t.includes('poornima')) return (14 + frac) * 12;
  if (t.includes('amavasya') || t.includes('amavasai')) return (29 + frac) * 12 % 360;
  let idx = TITHI_NAMES.findIndex(n => t.includes(n));
  if (idx < 0) {
    const alias = Object.keys(TITHI_ALIASES).find(a => t.includes(a));
    idx = alias ? TITHI_ALIASES[alias] : -1;
  }
  if (idx < 0) return null;
  const krishna = t.includes('krishna') || (!t.includes('shukla') && (paksha || '').toLowerCase().includes('krishna'));
  return ((krishna ? 15 : 0) + idx + frac) * 12;
}
