import { FestivalItem } from '../../core/models/panchang.models';

/**
 * Client-side enrichment for festival cards: illustration, deity, region, weekday and
 * Vikram Samvat. The API only gives names, tithi and month, so these are derived from
 * well-known festival names. All illustrations are original SVGs in /festival-art.
 */

export type FestivalMotif =
  | 'diya' | 'shiva' | 'fullmoon' | 'newmoon' | 'lotus' | 'flute' | 'bow' | 'modak' | 'sun'
  | 'kite' | 'holi' | 'rakhi' | 'trishul' | 'kalash' | 'gada' | 'waves' | 'veena' | 'chakra'
  | 'book' | 'tulsi' | 'snake' | 'tree' | 'karwa' | 'om' | 'bonfire';

export type DeityKey =
  | 'shiva' | 'vishnu' | 'rama' | 'krishna' | 'devi' | 'ganesha' | 'surya' | 'hanuman'
  | 'ganga' | 'pitru' | 'guru' | 'other';

export type RegionKey = 'pan' | 'north' | 'south' | 'east' | 'west';

export type CategoryKey = 'major' | 'ekadashi' | 'pradosh' | 'lunar' | 'sankranti';

export interface Bilingual { hi: string; en: string; }

export interface FestivalView extends FestivalItem {
  /** yyyy-mm-dd, or '' when the API date is unparseable */
  dayKey: string;
  /** yyyy-mm, used for month grouping and the month filter */
  monthKey: string;
  days: number | null;
  motif: FestivalMotif;
  image: string;
  imageAlt: string;
  deity: DeityKey;
  regions: RegionKey[];
  kind: CategoryKey | 'other';
  paksha: Bilingual | null;
  weekday: Bilingual | null;
  vikramSamvat: number | null;
}

export const DEITY_LABELS: Record<DeityKey, Bilingual> = {
  shiva: { hi: 'भगवान शिव', en: 'Shiva' },
  vishnu: { hi: 'भगवान विष्णु', en: 'Vishnu' },
  rama: { hi: 'श्रीराम', en: 'Shri Rama' },
  krishna: { hi: 'श्रीकृष्ण', en: 'Shri Krishna' },
  devi: { hi: 'देवी / शक्ति', en: 'Devi / Shakti' },
  ganesha: { hi: 'श्री गणेश', en: 'Ganesha' },
  surya: { hi: 'सूर्य देव', en: 'Surya' },
  hanuman: { hi: 'हनुमान जी', en: 'Hanuman' },
  ganga: { hi: 'गंगा / पवित्र स्नान', en: 'Ganga & holy dips' },
  pitru: { hi: 'पितृ', en: 'Ancestors (Pitru)' },
  guru: { hi: 'गुरु एवं संत', en: 'Gurus & saints' },
  other: { hi: 'अन्य', en: 'Other' },
};

export const REGION_LABELS: Record<RegionKey, Bilingual> = {
  pan: { hi: 'सम्पूर्ण भारत', en: 'Pan-India' },
  north: { hi: 'उत्तर भारत', en: 'North India' },
  south: { hi: 'दक्षिण भारत', en: 'South India' },
  east: { hi: 'पूर्वी भारत', en: 'East India' },
  west: { hi: 'पश्चिम भारत', en: 'West India' },
};

export const CATEGORY_LABELS: Record<CategoryKey | 'other', Bilingual> = {
  major: { hi: 'प्रमुख पर्व', en: 'Major festival' },
  ekadashi: { hi: 'एकादशी', en: 'Ekadashi' },
  pradosh: { hi: 'प्रदोष', en: 'Pradosh' },
  lunar: { hi: 'पूर्णिमा / अमावस्या', en: 'Purnima / Amavasya' },
  sankranti: { hi: 'संक्रांति', en: 'Sankranti' },
  other: { hi: 'व्रत', en: 'Vrat' },
};

const MOTIF_ALT: Record<FestivalMotif, string> = {
  diya: 'Illustration of a glowing clay diya lamp',
  shiva: 'Illustration of a Shivling with tripundra and bilva leaves',
  fullmoon: 'Illustration of a bright full moon over clouds',
  newmoon: 'Illustration of a new-moon night with floating lamps',
  lotus: 'Illustration of a pink lotus blooming on water',
  flute: 'Illustration of a bansuri flute and a peacock feather',
  bow: 'Illustration of Shri Rama\'s bow and arrow',
  modak: 'Illustration of a plate of modaks with durva grass',
  sun: 'Illustration of the sun rising over sacred waters',
  kite: 'Illustration of a colourful kite in the sky',
  holi: 'Illustration of bowls of gulal and Holi colours',
  rakhi: 'Illustration of a decorated rakhi thread',
  trishul: 'Illustration of a trishul with a red chunari',
  kalash: 'Illustration of a kalash with mango leaves and coconut',
  gada: 'Illustration of Hanuman\'s golden gada',
  waves: 'Illustration of lamps floating on the Ganga',
  veena: 'Illustration of Saraswati\'s veena with yellow flowers',
  chakra: 'Illustration of a Rath Yatra chariot wheel and flags',
  book: 'Illustration of an open scripture with a lamp',
  tulsi: 'Illustration of a tulsi plant in a decorated planter',
  snake: 'Illustration of a coiled cobra with a bowl of milk',
  tree: 'Illustration of a banyan tree tied with sacred thread',
  karwa: 'Illustration of the moon, a sieve and a karwa pot',
  om: 'Illustration of the Om symbol in a lotus mandala',
  bonfire: 'Illustration of the Holika Dahan bonfire',
};

/** Ordered keyword rules: the first match wins. Keywords match the English name, lower-cased. */
const MOTIF_RULES: [string[], FestivalMotif][] = [
  [['holika'], 'bonfire'],
  [['holi', 'dhulandi'], 'holi'],
  [['makara sankranti'], 'kite'],
  [['diwali', 'deepawali', 'dhanteras', 'naraka chaturdashi'], 'diya'],
  [['karwa', 'ahoi'], 'karwa'],
  [['raksha bandhan', 'bhai dooj'], 'rakhi'],
  [['rath yatra'], 'chakra'],
  [['tulsi'], 'tulsi'],
  [['nag panchami'], 'snake'],
  [['vat savitri', 'akshaya navami', 'amla'], 'tree'],
  [['vasant panchami', 'saraswati'], 'veena'],
  [['hanuman'], 'gada'],
  [['ganesh', 'sankashti', 'anant chaturdashi'], 'modak'],
  [['rama navami', 'vivah panchami', 'vijayadashami', 'sita navami'], 'bow'],
  [['ganga dussehra', 'mauni', 'magha snan'], 'waves'],
  [['janmashtami', 'shri krishna', 'govardhan', 'radha', 'gopashtami'], 'flute'],
  [['navratri', 'durga', 'maha navami', 'gangaur', 'teej'], 'trishul'],
  [['akshaya tritiya', 'new year', 'parashurama'], 'kalash'],
  [['gita jayanti', 'guru purnima', 'vyasa', 'valmiki', 'ravidas', 'dattatreya'], 'book'],
  [['sankranti', 'ratha saptami', 'surya', 'chhath', 'baisakhi', 'vishu'], 'sun'],
  [['shiv', 'pradosh', 'kalabhairava', 'harihar'], 'shiva'],
  [['ekadashi', 'narasimha', 'vaikuntha', 'matsya'], 'lotus'],
  [['purnima'], 'fullmoon'],
  [['amavasya', 'mahalaya', 'pitru'], 'newmoon'],
];

const DEITY_RULES: [string[], DeityKey][] = [
  [['pitru', 'mahalaya'], 'pitru'],
  [['hanuman'], 'hanuman'],
  [['ganesh', 'sankashti', 'anant chaturdashi'], 'ganesha'],
  [['parashurama', 'akshaya'], 'vishnu'],
  [['shri rama', 'rama navami', 'vivah panchami', 'vijayadashami', 'sita navami'], 'rama'],
  [['shri krishna', 'janmashtami', 'govardhan', 'radha', 'gopashtami', 'gita'], 'krishna'],
  [['shiv', 'pradosh', 'kalabhairava', 'nag panchami'], 'shiva'],
  [['navratri', 'durga', 'maha navami', 'gangaur', 'teej', 'saraswati', 'vasant', 'karwa', 'ahoi', 'vat savitri', 'diwali', 'deepawali', 'dhanteras'], 'devi'],
  [['sankranti', 'ratha saptami', 'surya', 'chhath', 'baisakhi'], 'surya'],
  [['ganga dussehra', 'mauni', 'magha', 'snan'], 'ganga'],
  [['guru purnima', 'vyasa', 'valmiki', 'ravidas', 'dattatreya'], 'guru'],
  [['ekadashi', 'vishnu', 'narasimha', 'vaikuntha', 'tulsi', 'matsya', 'rath yatra', 'parashurama', 'akshaya', 'harihar', 'amla'], 'vishnu'],
];

/** Festivals strongly tied to particular regions; everything else is Pan-India. */
const REGION_RULES: [string[], RegionKey[]][] = [
  [['chhath'], ['east', 'north']],
  [['rath yatra'], ['east']],
  [['durga ashtami', 'maha navami'], ['pan', 'east']],
  [['gangaur'], ['west', 'north']],
  [['karwa chauth', 'hartalika', 'ahoi', 'gopashtami', 'ravidas'], ['north']],
  [['dev deepawali', 'ganga dussehra'], ['north']],
  [['vat savitri'], ['north', 'west']],
  [['ganesh chaturthi', 'anant chaturdashi'], ['pan', 'west']],
  [['vaikuntha ekadashi'], ['south']],
  [['baisakhi', 'vishu'], ['north', 'south', 'east']],
];

const WEEKDAYS: Bilingual[] = [
  { hi: 'रविवार', en: 'Sunday' },
  { hi: 'सोमवार', en: 'Monday' },
  { hi: 'मंगलवार', en: 'Tuesday' },
  { hi: 'बुधवार', en: 'Wednesday' },
  { hi: 'गुरुवार', en: 'Thursday' },
  { hi: 'शुक्रवार', en: 'Friday' },
  { hi: 'शनिवार', en: 'Saturday' },
];

export const MONTHS: Bilingual[] = [
  { hi: 'जनवरी', en: 'January' }, { hi: 'फ़रवरी', en: 'February' }, { hi: 'मार्च', en: 'March' },
  { hi: 'अप्रैल', en: 'April' }, { hi: 'मई', en: 'May' }, { hi: 'जून', en: 'June' },
  { hi: 'जुलाई', en: 'July' }, { hi: 'अगस्त', en: 'August' }, { hi: 'सितंबर', en: 'September' },
  { hi: 'अक्टूबर', en: 'October' }, { hi: 'नवंबर', en: 'November' }, { hi: 'दिसंबर', en: 'December' },
];

function matchRule<T>(rules: [string[], T][], text: string): T | null {
  for (const [keys, value] of rules) {
    if (keys.some(k => text.includes(k))) return value;
  }
  return null;
}

/** Parses the API date's yyyy-mm-dd prefix (dates are calendar days, not instants). */
export function parseDayKey(dateIso: string | null | undefined): { y: number; m: number; d: number } | null {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso ?? '');
  if (!parts) return null;
  return { y: Number(parts[1]), m: Number(parts[2]), d: Number(parts[3]) };
}

/** Whole days from `today` to the given date (negative = past), or null if unparseable. */
export function daysBetween(dateIso: string, today: Date): number | null {
  const p = parseDayKey(dateIso);
  if (!p) return null;
  const t0 = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((Date.UTC(p.y, p.m - 1, p.d) - t0) / 86400000);
}

export function categoryOf(f: FestivalItem): CategoryKey | 'other' {
  const cat = (f.category || '').toLowerCase();
  const name = (f.nameEnglish || '').toLowerCase();
  if (cat === 'sankranti') return 'sankranti';
  if (f.isMajorFestival || cat === 'major') return 'major';
  if (cat === 'ekadashi' || name.includes('ekadashi')) return 'ekadashi';
  if (cat === 'pradosh' || name.includes('pradosh')) return 'pradosh';
  if (cat === 'purnima' || cat === 'amavasya' || name.includes('purnima') || name.includes('amavasya')) return 'lunar';
  return 'other';
}

/** True when the festival belongs to the filter chip (major festivals also count as their tithi type). */
export function matchesCategory(f: FestivalView, mode: CategoryKey | 'all'): boolean {
  if (mode === 'all') return true;
  const cat = (f.category || '').toLowerCase();
  const name = (f.nameEnglish || '').toLowerCase();
  switch (mode) {
    case 'major': return !!f.isMajorFestival;
    case 'ekadashi': return cat === 'ekadashi' || name.includes('ekadashi');
    case 'pradosh': return cat === 'pradosh' || name.includes('pradosh');
    case 'lunar': return cat === 'purnima' || cat === 'amavasya' || name.includes('purnima') || name.includes('amavasya');
    case 'sankranti': return cat === 'sankranti' || name.includes('sankranti');
  }
}

/**
 * Vikram Samvat year: it begins on Chaitra Shukla Pratipada (the Hindu New Year).
 * Uses the New Year dates present in the feed; otherwise only answers outside the
 * 21 Mar – 19 Apr window in which that day can fall.
 */
export function vikramSamvat(dayKey: string, newYearByYear: Map<number, string>): number | null {
  const p = parseDayKey(dayKey);
  if (!p) return null;
  const ny = newYearByYear.get(p.y);
  if (ny) return dayKey >= ny ? p.y + 57 : p.y + 56;
  const md = p.m * 100 + p.d;
  if (md < 321) return p.y + 56;
  if (md > 419) return p.y + 57;
  return null;
}

export function pakshaOf(tithi: string): Bilingual | null {
  const t = (tithi || '').toLowerCase();
  if (t.includes('shukla')) return { hi: 'शुक्ल पक्ष', en: 'Shukla Paksha' };
  if (t.includes('krishna')) return { hi: 'कृष्ण पक्ष', en: 'Krishna Paksha' };
  return null;
}

export function toFestivalViews(items: FestivalItem[], today: Date): FestivalView[] {
  const newYearByYear = new Map<number, string>();
  for (const f of items) {
    const name = (f.nameEnglish || '').toLowerCase();
    const p = parseDayKey(f.date);
    if (p && (name.includes('hindu new year') || name.includes('gudi padwa'))) {
      newYearByYear.set(p.y, f.date.slice(0, 10));
    }
  }

  return items
    .map(f => {
      const name = (f.nameEnglish || '').toLowerCase();
      const p = parseDayKey(f.date);
      const dayKey = p ? f.date.slice(0, 10) : '';
      const kind = categoryOf(f);
      const fallbackMotif: FestivalMotif =
        kind === 'ekadashi' ? 'lotus'
          : kind === 'pradosh' ? 'shiva'
            : kind === 'sankranti' ? 'sun'
              : (f.category || '').toLowerCase() === 'amavasya' ? 'newmoon'
                : kind === 'lunar' ? 'fullmoon' : 'om';
      const motif = matchRule(MOTIF_RULES, name) ?? fallbackMotif;
      const weekdayIdx = p ? new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay() : -1;
      return {
        ...f,
        dayKey,
        monthKey: dayKey.slice(0, 7),
        days: daysBetween(f.date, today),
        motif,
        image: `festival-art/${motif}.svg`,
        imageAlt: `${MOTIF_ALT[motif]} for ${f.nameEnglish || f.nameHindi}`,
        deity: matchRule(DEITY_RULES, name) ?? 'other',
        regions: matchRule(REGION_RULES, name) ?? ['pan'],
        kind,
        paksha: pakshaOf(f.tithi),
        weekday: weekdayIdx >= 0 ? WEEKDAYS[weekdayIdx] : null,
        vikramSamvat: vikramSamvat(dayKey, newYearByYear),
      } satisfies FestivalView;
    })
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey));
}

/** Escapes text for an iCalendar TEXT value (RFC 5545 §3.3.11). */
function icsText(value: string): string {
  return (value || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Builds a one-event all-day .ics file for the festival. */
export function buildIcs(f: FestivalView, now: Date): string | null {
  const p = parseDayKey(f.dayKey);
  if (!p) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  const start = `${p.y}${pad(p.m)}${pad(p.d)}`;
  const next = new Date(Date.UTC(p.y, p.m - 1, p.d + 1));
  const end = `${next.getUTCFullYear()}${pad(next.getUTCMonth() + 1)}${pad(next.getUTCDate())}`;
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const uid = `${(f.id || start).replace(/[^A-Za-z0-9-]/g, '')}@panchang.keshavsingh.in`;
  const description = [f.description, f.tithi && `Tithi: ${f.tithi}`, f.ritualsAndPujaVidhi && `Puja: ${f.ritualsAndPujaVidhi}`]
    .filter(Boolean).join('\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//keshavsingh.in//Hindu Panchang Festivals//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${icsText(`${f.nameHindi} (${f.nameEnglish})`)}`,
    `DESCRIPTION:${icsText(description)}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
