/**
 * Devanagari rendering of the fixed Panchang vocabulary the API returns in
 * romanised form (Tithi, Nakshatra, Yoga, Karana, Rashi, lunar month, Vara,
 * Choghadiya, Ritu, Ayana, planets, directions).
 *
 * The API computes these names in one (romanised) form only, so the Hindi UI
 * maps them client-side. Unknown words are left untouched, so new server values
 * degrade gracefully instead of disappearing.
 *
 * Pure and import-free so it can be unit-tested with `node --test`.
 */

export type TermKind = 'nakshatra' | 'month' | 'general';

/** Multi-word entries must come first in matching; the builder below sorts by length. */
const GENERAL: Record<string, string> = {
  // Paksha / tithi
  'Shukla Paksha': 'शुक्ल पक्ष',
  'Krishna Paksha': 'कृष्ण पक्ष',
  Shukla: 'शुक्ल',
  Krishna: 'कृष्ण',
  Paksha: 'पक्ष',
  Pratipada: 'प्रतिपदा',
  Prathama: 'प्रतिपदा',
  Dwitiya: 'द्वितीया',
  Tritiya: 'तृतीया',
  Chaturthi: 'चतुर्थी',
  Panchami: 'पंचमी',
  Shashthi: 'षष्ठी',
  Saptami: 'सप्तमी',
  Ashtami: 'अष्टमी',
  Navami: 'नवमी',
  Dashami: 'दशमी',
  Ekadashi: 'एकादशी',
  Dwadashi: 'द्वादशी',
  Trayodashi: 'त्रयोदशी',
  Chaturdashi: 'चतुर्दशी',
  Purnima: 'पूर्णिमा',
  Amavasya: 'अमावस्या',
  // Nakshatra
  Ashwini: 'अश्विनी',
  Bharani: 'भरणी',
  Krittika: 'कृत्तिका',
  Rohini: 'रोहिणी',
  Mrigashira: 'मृगशिरा',
  Ardra: 'आर्द्रा',
  Punarvasu: 'पुनर्वसु',
  Pushya: 'पुष्य',
  Ashlesha: 'आश्लेषा',
  'Purva Phalguni': 'पूर्वा फाल्गुनी',
  'Uttara Phalguni': 'उत्तरा फाल्गुनी',
  Hasta: 'हस्त',
  Swati: 'स्वाती',
  Vishakha: 'विशाखा',
  Anuradha: 'अनुराधा',
  Mula: 'मूल',
  'Purva Ashadha': 'पूर्वाषाढ़ा',
  'Uttara Ashadha': 'उत्तराषाढ़ा',
  Dhanishta: 'धनिष्ठा',
  Shatabhisha: 'शतभिषा',
  'Purva Bhadrapada': 'पूर्वा भाद्रपद',
  'Uttara Bhadrapada': 'उत्तरा भाद्रपद',
  Revati: 'रेवती',
  // Yoga
  Vishkambha: 'विष्कम्भ',
  Priti: 'प्रीति',
  Ayushman: 'आयुष्मान',
  Saubhagya: 'सौभाग्य',
  Shobhana: 'शोभन',
  Atiganda: 'अतिगण्ड',
  Sukarma: 'सुकर्मा',
  Dhriti: 'धृति',
  Shula: 'शूल',
  Ganda: 'गण्ड',
  Vriddhi: 'वृद्धि',
  Dhruva: 'ध्रुव',
  Vyaghata: 'व्याघात',
  Harshana: 'हर्षण',
  Vajra: 'वज्र',
  Siddhi: 'सिद्धि',
  Vyatipata: 'व्यतीपात',
  Variyan: 'वरीयान',
  Parigha: 'परिघ',
  Shiva: 'शिव',
  Siddha: 'सिद्ध',
  Sadhya: 'साध्य',
  Shubha: 'शुभ',
  Brahma: 'ब्रह्म',
  Indra: 'इन्द्र',
  Vaidhriti: 'वैधृति',
  // Karana
  Bava: 'बव',
  Balava: 'बालव',
  Kaulava: 'कौलव',
  Taitila: 'तैतिल',
  Gara: 'गर',
  Vanija: 'वणिज',
  Vishti: 'विष्टि',
  Bhadra: 'भद्रा',
  Shakuni: 'शकुनि',
  Chatushpada: 'चतुष्पद',
  Naga: 'नाग',
  Kimstughna: 'किंस्तुघ्न',
  // Rashi
  Mesha: 'मेष',
  Vrishabha: 'वृषभ',
  Mithuna: 'मिथुन',
  Karka: 'कर्क',
  Simha: 'सिंह',
  Kanya: 'कन्या',
  Tula: 'तुला',
  Vrischika: 'वृश्चिक',
  Vrishchika: 'वृश्चिक',
  Dhanu: 'धनु',
  Makara: 'मकर',
  Kumbha: 'कुम्भ',
  Meena: 'मीन',
  // Lunar months (month forms win for shared names in 'general')
  Chaitra: 'चैत्र',
  Vaishakha: 'वैशाख',
  Jyeshtha: 'ज्येष्ठ',
  Ashadha: 'आषाढ़',
  Shravana: 'श्रावण',
  Bhadrapada: 'भाद्रपद',
  Ashvina: 'आश्विन',
  Ashwin: 'आश्विन',
  Kartika: 'कार्तिक',
  Margashirsha: 'मार्गशीर्ष',
  Pausha: 'पौष',
  Magha: 'माघ',
  Phalguna: 'फाल्गुन',
  Adhika: 'अधिक',
  // Vara
  Ravivara: 'रविवार',
  Somavara: 'सोमवार',
  Mangalavara: 'मंगलवार',
  Budhavara: 'बुधवार',
  Guruvara: 'गुरुवार',
  Shukravara: 'शुक्रवार',
  Shanivara: 'शनिवार',
  Sunday: 'रविवार',
  Monday: 'सोमवार',
  Tuesday: 'मंगलवार',
  Wednesday: 'बुधवार',
  Thursday: 'गुरुवार',
  Friday: 'शुक्रवार',
  Saturday: 'शनिवार',
  // Choghadiya
  Udveg: 'उद्वेग',
  Char: 'चर',
  Labh: 'लाभ',
  Amrit: 'अमृत',
  Kaal: 'काल',
  Shubh: 'शुभ',
  Rog: 'रोग',
  Ashubh: 'अशुभ',
  // Ritu / Ayana
  Vasanta: 'वसन्त',
  Grishma: 'ग्रीष्म',
  Varsha: 'वर्षा',
  Sharad: 'शरद',
  Hemanta: 'हेमन्त',
  Shishira: 'शिशिर',
  Uttarayana: 'उत्तरायण',
  Dakshinayana: 'दक्षिणायन',
  // Grahas
  Surya: 'सूर्य',
  Chandra: 'चन्द्र',
  Mangal: 'मंगल',
  Mangala: 'मंगल',
  Budha: 'बुध',
  Guru: 'गुरु',
  Shukra: 'शुक्र',
  Shani: 'शनि',
  Rahu: 'राहु',
  Ketu: 'केतु',
  Sun: 'सूर्य',
  Moon: 'चन्द्र',
  Mars: 'मंगल',
  Mercury: 'बुध',
  Jupiter: 'गुरु',
  Venus: 'शुक्र',
  Saturn: 'शनि',
  // Directions
  North: 'उत्तर',
  South: 'दक्षिण',
  East: 'पूर्व',
  West: 'पश्चिम',
  'North-East': 'ईशान',
  'North-West': 'वायव्य',
  'South-East': 'आग्नेय',
  'South-West': 'नैऋत्य',
  Northeast: 'ईशान',
  Northwest: 'वायव्य',
  Southeast: 'आग्नेय',
  Southwest: 'नैऋत्य',
  // Timeline bands / categories
  'Rahu Kalam': 'राहु काल',
  'Rahu Kaal': 'राहु काल',
  'Gulika Kaal': 'गुलिक काल',
  'Amrit Kaal': 'अमृत काल',
  'Dur Muhurtam': 'दुर्मुहूर्त',
  'Brahma Muhurta': 'ब्रह्म मुहूर्त',
  Yamaganda: 'यमगण्ड',
  Yama: 'यम',
  Varjya: 'वर्ज्य',
  'Dur Muhurta': 'दुर्मुहूर्त',
  Gulika: 'गुलिक',
  Varjyam: 'वर्ज्यम्',
  Abhijit: 'अभिजीत',
  Vijaya: 'विजय',
  Nishita: 'निशीथ',
  Muhurta: 'मुहूर्त',
  Muhurat: 'मुहूर्त',
  Auspicious: 'शुभ',
  Inauspicious: 'अशुभ',
  Dosha: 'दोष',
  Panchak: 'पंचक',
  Tithi: 'तिथि',
  Nakshatra: 'नक्षत्र',
  Yoga: 'योग',
  Karana: 'करण',
  Pada: 'पद',
  Mrityu: 'मृत्यु',
  Agni: 'अग्नि',
  Raja: 'राज',
  Chora: 'चोर',
  Roga: 'रोग',
  // Avakahada: Gana / Nadi / Yoni
  Deva: 'देव',
  Manushya: 'मनुष्य',
  Rakshasa: 'राक्षस',
  Adi: 'आदि',
  Madhya: 'मध्य',
  Antya: 'अन्त्य',
  Ashwa: 'अश्व',
  Gaja: 'गज',
  Sarpa: 'सर्प',
  Shwana: 'श्वान',
  Marjara: 'मार्जार',
  Mushaka: 'मूषक',
  Gau: 'गौ',
  Mahisha: 'महिष',
  Vyaghra: 'व्याघ्र',
  Mriga: 'मृग',
  Vanara: 'वानर',
  Nakula: 'नकुल',
  // Anandadi yogas
  Ananda: 'आनन्द',
  Kaladanda: 'कालदण्ड',
  Dhumra: 'धूम्र',
  Prajapati: 'प्रजापति',
  Saumya: 'सौम्य',
  Dhwanksha: 'ध्वांक्ष',
  Dhwaja: 'ध्वज',
  Srivatsa: 'श्रीवत्स',
  Mudgara: 'मुद्गर',
  Chhatra: 'छत्र',
  Mitra: 'मित्र',
  Manasa: 'मानस',
  Padma: 'पद्म',
  Lumbaka: 'लुम्बक',
  Utpata: 'उत्पात',
  Kana: 'काण',
  Amrita: 'अमृत',
  Musala: 'मूसल',
  Gada: 'गद',
  Matanga: 'मातंग',
  Chara: 'चर',
  Sthira: 'स्थिर',
  Vardhamana: 'वर्धमान',
  Marana: 'मरण',
  Prabhalarishta: 'प्रबलारिष्ट',
  Caution: 'सावधानी',
  // Deities (Tithi / Nakshatra swami)
  'Ashwini Kumarau': 'अश्विनी कुमार',
  'Aja Ekapada': 'अज एकपाद',
  'Ahir Budhnya': 'अहिर्बुध्न्य',
  Gauri: 'गौरी',
  Ganesha: 'गणेश',
  Kartikeya: 'कार्तिकेय',
  Durga: 'दुर्गा',
  Vishwadeva: 'विश्वेदेव',
  Vishnu: 'विष्णु',
  Kamadeva: 'कामदेव',
  Rudra: 'रुद्र',
  Aditi: 'अदिति',
  Brihaspati: 'बृहस्पति',
  Pitras: 'पितृ',
  Bhaga: 'भग',
  Aryama: 'अर्यमा',
  Savitar: 'सविता',
  Tvashtar: 'त्वष्टा',
  Vayu: 'वायु',
  Indragni: 'इन्द्राग्नि',
  Nirriti: 'निऋति',
  Apah: 'आपः',
  Vasu: 'वसु',
  Varuna: 'वरुण',
  Pushan: 'पूषा',
  Lord: 'स्वामी',
  // Nivas / Shool / misc phrases
  'Avoid westward journey': 'पश्चिम दिशा की यात्रा टालें',
  'Avoid eastward journey': 'पूर्व दिशा की यात्रा टालें',
  'Avoid northward journey': 'उत्तर दिशा की यात्रा टालें',
  'Avoid southward journey': 'दक्षिण दिशा की यात्रा टालें',
  'Auspicious for Homa': 'होम के लिए शुभ',
  'Avoid Homa': 'होम टालें',
  'Avoid fire/construction': 'अग्नि/निर्माण कार्य टालें',
  'Caution travel': 'यात्रा में सावधानी',
  'Good Muhurta': 'शुभ मुहूर्त',
  'Panchaka Free': 'पंचक रहित',
  'Panchak Free': 'पंचक मुक्त',
  'All Day': 'दिनभर',
  Panchaka: 'पंचक',
  Mixed: 'मिश्रित',
  Best: 'सर्वोत्तम',
  Good: 'अच्छा',
  Avoid: 'टालें',
  None: 'कोई नहीं',
  Standard: 'सामान्य',
  'Shubh / Benefic': 'शुभ',
  Prithvi: 'पृथ्वी',
  Akasha: 'आकाश',
  Patala: 'पाताल',
  Smashana: 'श्मशान',
  'Gauri Sannidhi': 'गौरी सन्निधि',
  Sabha: 'सभा',
  Krida: 'क्रीड़ा',
  Kailash: 'कैलाश',
  Vrisharudha: 'वृषारूढ़',
  Bhojana: 'भोजन',
  'Nripa / Agni checks': 'नृप / अग्नि',
  Nripa: 'नृप',
  Slot: 'खंड',
  'Check Sun/Moon Yoga': 'सूर्य/चन्द्र योग जाँचें',
  'Auspicous Sun-Moon Alignment': 'शुभ सूर्य-चन्द्र स्थिति',
  'Auspicious Sun-Moon Alignment': 'शुभ सूर्य-चन्द्र स्थिति',
  Raj: 'राज',
  Moderate: 'मध्यम',
  // Indian national (Shaka) calendar months
  Vaisakha: 'वैशाख',
  Jyaishtha: 'ज्येष्ठ',
  Agrahayana: 'अग्रहायण',
  // Hora "best for" phrases
  'Iron, discipline, tough labor, justice': 'लोहा, अनुशासन, कठोर परिश्रम, न्याय',
  'Learning, mantras, finance, marriages': 'अध्ययन, मंत्र, वित्त, विवाह',
  'Debate, competition, engineering, courage': 'वाद-विवाद, प्रतियोगिता, अभियांत्रिकी, साहस',
  'Authority, government, health, leadership': 'अधिकार, शासन, स्वास्थ्य, नेतृत्व',
  'Arts, music, travel, auspicious ceremonies': 'कला, संगीत, यात्रा, शुभ समारोह',
  'Trade, writing, accounts, study': 'व्यापार, लेखन, लेखा, अध्ययन',
  'Devotion, liquids, calm journeys, home': 'भक्ति, तरल पदार्थ, शांत यात्राएँ, घर',
};

/** Shared romanisations that differ between a Nakshatra and a lunar month. */
const NAKSHATRA_OVERRIDES: Record<string, string> = {
  Jyeshtha: 'ज्येष्ठा',
  Shravana: 'श्रवण',
  Magha: 'मघा',
  Chitra: 'चित्रा',
};
const MONTH_OVERRIDES: Record<string, string> = {
  Bhadra: 'भाद्र',
  Jyeshtha: 'ज्येष्ठ',
  Shravana: 'श्रावण',
  Magha: 'माघ',
};

/** English glosses the API appends in parentheses ("Tula (Libra)", "Guruvara (Thursday)"). */
const ENGLISH_GLOSSES = new Set(
  [
    'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius',
    'Capricorn', 'Aquarius', 'Pisces', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday',
    'Friday', 'Saturday', 'Travel / Caution', 'Dynamic / Travel', 'Profit / Start', 'Nectar / Best',
    'Loss / Avoid', 'Auspicious', 'Health Caution', 'Inauspicious', 'Spring', 'Summer', 'Monsoon',
    'Autumn', 'Pre-Winter', 'Winter',
  ].map(s => s.toLowerCase())
);

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const matcherCache = new Map<TermKind, { re: RegExp; map: Map<string, string> }>();

function matcherFor(kind: TermKind): { re: RegExp; map: Map<string, string> } {
  const cached = matcherCache.get(kind);
  if (cached) return cached;
  const overrides = kind === 'nakshatra' ? NAKSHATRA_OVERRIDES : kind === 'month' ? MONTH_OVERRIDES : {};
  const merged: Record<string, string> = { ...GENERAL, Chitra: 'चित्रा', ...overrides };
  const map = new Map(Object.entries(merged).map(([k, v]) => [k.toLowerCase(), v]));
  const keys = Object.keys(merged).sort((a, b) => b.length - a.length).map(escapeRe);
  const re = new RegExp(`(?<![A-Za-z])(${keys.join('|')})(?![A-Za-z])`, 'gi');
  const built = { re, map };
  matcherCache.set(kind, built);
  return built;
}

/**
 * Hindi: replaces known romanised Panchang terms with Devanagari and drops the
 * English parenthetical glosses. English: returns the text unchanged.
 */
export function localizePanchangTerm(text: string | null | undefined, lang: 'hi' | 'en', kind: TermKind = 'general'): string {
  if (!text) return text ?? '';
  if (lang !== 'hi') return text;
  const { re, map } = matcherFor(kind);
  let out = text.replace(/\s*\(([^()]*)\)/g, (m, inner: string) =>
    ENGLISH_GLOSSES.has(inner.trim().toLowerCase()) ? '' : m
  );
  const shool = /^Avoid (\S+) travel during (.+)$/i.exec(out.trim());
  if (shool) {
    const dir = map.get(shool[1].toLowerCase()) ?? shool[1];
    const nak = shool[2].replace(re, (m: string) => map.get(m.toLowerCase()) ?? m);
    return `${nak} नक्षत्र में ${dir} दिशा की यात्रा टालें`;
  }
  out = out.replace(re, (m: string) => map.get(m.toLowerCase()) ?? m);
  return out;
}
