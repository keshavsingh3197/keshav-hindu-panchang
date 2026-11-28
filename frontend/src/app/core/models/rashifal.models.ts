export interface PlanetaryTransit {
  key: string;
  nameEn: string;
  nameHi: string;
  shortEn: string;
  shortHi: string;
  rashiIndex: number;
  rashiNameEn: string;
  rashiNameHi: string;
  degreeInSign: number;
  longitudeDeg: number;
  isRetrograde: boolean;
  nature: string;
  colorHex: string;
}

export interface RashiHousePlanet {
  planetKey: string;
  shortEn: string;
  shortHi: string;
  nameEn: string;
  nameHi: string;
  houseNumber: number;
  rashiIndex: number;
  degreeInSign: number;
  effectTone: 'positive' | 'mixed' | 'caution' | string;
  effectSummaryHi: string;
  effectSummaryEn: string;
  colorHex: string;
}

export interface RashiLifeMetric {
  key: 'love' | 'career' | 'wealth' | 'health' | 'family' | 'marriage' | string;
  labelHi: string;
  labelEn: string;
  icon: string;
  scorePercent: number;
  stars: number;
  summaryHi: string;
  summaryEn: string;
  colorHex: string;
}

export interface RashiTimeframe {
  key: 'daily' | 'weekly' | 'love' | 'monthly' | 'yearly' | string;
  labelHi: string;
  labelEn: string;
  titleHi: string;
  titleEn: string;
  overviewHi: string;
  overviewEn: string;
  adviceHi: string;
  adviceEn: string;
  highlightScore: number;
}

export interface RashiForecast {
  key: string;
  order: number;
  symbol: string;
  hindiName: string;
  englishName: string;
  rulerHi: string;
  rulerEn: string;
  elementHi: string;
  elementEn: string;
  elementColorHex: string;
  syllablesHi: string[];
  syllablesEn: string[];
  gocharHouseFromMoon: number;
  houseLabelHi: string;
  houseLabelEn: string;
  isShubhChandrabalam: boolean;
  favorabilityScore: number;
  statusBadgeHi: string;
  statusBadgeEn: string;
  statusTone: 'shubh' | 'balanced' | 'caution' | string;
  luckyColorHi: string;
  luckyColorEn: string;
  luckyColorHex: string;
  luckyNumber: number;
  luckyDayHi: string;
  luckyDayEn: string;
  luckyGemHi: string;
  luckyGemEn: string;
  bestTimeWindow: string;
  cautionWindow: string;
  compatibleKeys: string[];
  mantra: string;
  mantraMeaningEn: string;
  remedyHi: string;
  remedyEn: string;
  doHi: string;
  doEn: string;
  avoidHi: string;
  avoidEn: string;
  metrics: RashiLifeMetric[];
  timeframes: Record<string, RashiTimeframe>;
  housePlanets: RashiHousePlanet[];
}

export interface RashifalDashboard {
  dateKey: string;
  formattedDate: string;
  location: string;
  tithi: string;
  nakshatra: string;
  yoga: string;
  karana: string;
  vaara: string;
  sunSign: string;
  moonSign: string;
  sunSignIndex: number;
  moonSignIndex: number;
  abhijitMuhurat: string;
  rahuKaal: string;
  brahmaMuhurat: string;
  ayanamsaName: string;
  planets: PlanetaryTransit[];
  rashis: RashiForecast[];
}

export interface NameResolutionResult {
  queryName: string;
  isResolved: boolean;
  matchedToken: string;
  syllableHi: string;
  syllableEn: string;
  rashiIndex: number;
  rashiKey: string;
  hindiName: string;
  englishName: string;
  symbol: string;
  rulerHi: string;
  rulerEn: string;
  nakshatraHi: string;
  nakshatraEn: string;
  pada: number;
  nakshatraLordHi: string;
  nakshatraLordEn: string;
  gana: string;
  nadi: string;
  yoni: string;
  varna: string;
  confidence: string;
  explanationHi: string;
  explanationEn: string;
}

export interface BirthRashiResolution {
  birthDate: string;
  birthTime: string;
  moonRashiIndex: number;
  moonRashiKey: string;
  moonRashiHi: string;
  moonRashiEn: string;
  moonSymbol: string;
  nakshatraHi: string;
  nakshatraEn: string;
  pada: number;
  sunRashiIndex: number;
  sunRashiHi: string;
  sunRashiEn: string;
  methodNote: string;
}
