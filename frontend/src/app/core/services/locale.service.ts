import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { catchError, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  LANG_COOKIE,
  LEGACY_STORAGE_KEY,
  LEGACY_VISITOR_SET_KEY,
  LanguageCode,
  ResolutionPolicy,
  buildLanguageCookie,
  intlLocaleFor,
  parseLanguage,
  readCookie,
  resolveLanguage,
} from './locale-resolution';
import { UI_STRINGS } from './locale.strings';
import { TermKind, localizePanchangTerm } from './panchang-terms';

export type { LanguageCode } from './locale-resolution';

export const SUPPORTED_LANGUAGES: { code: LanguageCode; label: string; shortLabel: string }[] = [
  { code: 'hi', label: 'हिन्दी', shortLabel: 'हिं' },
  { code: 'en', label: 'English', shortLabel: 'EN' },
];

export interface LocalizationPolicy {
  siteKey: string;
  defaultLocale: LanguageCode;
  enabledLocales: string[];
  allowVisitorLanguageSwitch: boolean;
  showLanguagePicker: boolean;
  forceLocale: boolean;
  controlledBy: string;
  overrideCentralLocalization: boolean;
}

export interface SiteLocalizationConfigDto {
  id?: string;
  overrideCentralLocalization: boolean;
  defaultLocale: LanguageCode;
  enabledLocales: string[];
  allowVisitorLanguageSwitch: boolean;
  showLanguagePicker: boolean;
  forceLocale: boolean;
}

export interface SiteLocalizationAdminState {
  centralAdminPolicy: LocalizationPolicy;
  localSettings: SiteLocalizationConfigDto;
  effectivePolicy: LocalizationPolicy;
}

interface BundleResponse {
  locale: LanguageCode;
  version: string;
  policy: LocalizationPolicy;
  entries: Record<string, string>;
  source: string;
}

function safeStorageGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    /* storage disabled (private mode / blocked) — the cookie still carries the choice */
  }
}

@Injectable({ providedIn: 'root' })
export class LocaleService {
  private http = inject(HttpClient);
  private document = inject(DOCUMENT);
  private loaded = false;
  private policyLoaded = false;
  /** Locale of the bundle currently held in `entries` (null = none loaded yet). */
  private entriesLocale: LanguageCode | null = null;

  readonly policy = signal<LocalizationPolicy>({
    siteKey: 'panchang',
    defaultLocale: 'hi',
    enabledLocales: ['hi', 'en'],
    allowVisitorLanguageSwitch: true,
    showLanguagePicker: true,
    forceLocale: false,
    controlledBy: 'admin',
    overrideCentralLocalization: false,
  });

  /**
   * Resolved synchronously before the server policy loads:
   * ks_lang cookie → legacy explicit choice → browser/OS languages → site default ('hi').
   */
  readonly language = signal<LanguageCode>(this.resolve(null));
  readonly entries = signal<Record<string, string>>({});

  /** 'hi-IN' | 'en-IN' — use for every Intl date / number format. */
  readonly intlLocale = computed(() => intlLocaleFor(this.language()));

  readonly showPicker = computed(() => {
    const p = this.policy();
    return p.showLanguagePicker && !p.forceLocale && p.enabledLocales.length > 1;
  });

  readonly canSwitch = computed(() => {
    const p = this.policy();
    return p.allowVisitorLanguageSwitch && !p.forceLocale;
  });

  readonly availableLanguages = computed(() => {
    const enabled = new Set(this.policy().enabledLocales.map(x => x.toLowerCase()));
    return SUPPORTED_LANGUAGES.filter(l => enabled.has(l.code));
  });

  constructor() {
    effect(() => {
      const lang = this.language();
      const root = this.document?.documentElement;
      if (root) root.lang = lang;
    });
    this.init();
  }

  init(): void {
    if (this.loaded) return;
    this.loaded = true;
    this.migrateLegacyChoice();
    this.fetchBundle(this.language());
  }

  /** Switch language. `visitorChoice` = picked in the header picker (persisted to ks_lang cookie + localStorage). */
  set(code: LanguageCode, visitorChoice = true): void {
    const normalized = parseLanguage(code);
    if (!normalized) return;
    if (visitorChoice) {
      if (!this.canSwitch()) return;
      this.persistChoice(normalized);
    }
    this.switchTo(normalized);
  }

  /** Active-language text: server bundle (same locale only) → built-in pair → fallback → key. */
  t(key: string, fallback?: string): string {
    const lang = this.language();
    const bundle = this.entries();
    if (this.entriesLocale === lang) {
      const fromBundle = bundle[key];
      if (fromBundle) return fromBundle;
    }
    const pair = UI_STRINGS[key];
    if (pair) return lang === 'hi' ? pair[0] : pair[1];
    return fallback || key;
  }

  /** Translate, then replace `{name}` placeholders. */
  tf(key: string, params: Record<string, string | number | null | undefined>): string {
    return this.t(key).replace(/\{(\w+)\}/g, (_m, name: string) => {
      const v = params[name];
      return v === null || v === undefined ? '' : String(v);
    });
  }

  /** Active-language value of a bilingual API field pair, falling back to the other one if empty. */
  pick(hi: string | null | undefined, en: string | null | undefined): string {
    const h = (hi ?? '').trim();
    const e = (en ?? '').trim();
    return this.language() === 'hi' ? h || e : e || h;
  }

  /** Romanised Panchang vocabulary from the API (Tithi, Nakshatra, Rashi…) in the active language. */
  term(text: string | null | undefined, kind: TermKind = 'general'): string {
    return localizePanchangTerm(text, this.language(), kind);
  }

  formatNumber(value: number | null | undefined, options?: Intl.NumberFormatOptions): string {
    if (value === null || value === undefined || !Number.isFinite(value)) return '';
    return new Intl.NumberFormat(this.intlLocale(), options).format(value);
  }

  /** Formats a Date / ISO string / yyyy-MM-dd key in the active locale (date-only keys are local dates). */
  formatDate(
    value: Date | string | null | undefined,
    options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }
  ): string {
    if (!value) return '';
    let d: Date;
    if (value instanceof Date) d = value;
    else if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, day] = value.split('-').map(Number);
      d = new Date(y, m - 1, day);
    } else d = new Date(value);
    if (Number.isNaN(d.getTime())) return typeof value === 'string' ? value : '';
    return new Intl.DateTimeFormat(this.intlLocale(), options).format(d);
  }

  /** Month names (Jan…Dec) in the active locale. */
  monthNames(style: 'short' | 'long' = 'short'): string[] {
    const fmt = new Intl.DateTimeFormat(this.intlLocale(), { month: style });
    return Array.from({ length: 12 }, (_, i) => fmt.format(new Date(2024, i, 1)));
  }

  getSiteLocalizationAdminState() {
    return this.http.get<SiteLocalizationAdminState>(`${environment.apiUrl}/settings/localization`);
  }

  updateSiteLocalization(req: SiteLocalizationConfigDto) {
    return this.http
      .put<SiteLocalizationAdminState>(`${environment.apiUrl}/settings/localization`, req)
      .pipe(
        tap(state => {
          this.applyPolicy(state.effectivePolicy);
          const target = this.resolve(state.effectivePolicy);
          if (target !== this.language()) {
            this.switchTo(target);
          } else {
            this.entriesLocale = null;
            this.fetchBundle(target);
          }
        })
      );
  }

  private switchTo(code: LanguageCode): void {
    this.language.set(code);
    if (this.entriesLocale !== code) this.fetchBundle(code);
  }

  private fetchBundle(code: LanguageCode): void {
    this.http
      .get<BundleResponse>(`${environment.apiUrl}/i18n/bundle/${code}`)
      .pipe(catchError(() => of(null)))
      .subscribe(res => {
        if (!res) return;
        if (res.policy) this.applyPolicy(res.policy);

        // Re-resolve now that the real policy is known (forceLocale, enabled locales, site default).
        const desired = this.resolve(this.policy());
        if (desired !== this.language()) {
          this.switchTo(desired);
          return;
        }
        // Ignore stale responses for an earlier language and bundles the server answered in
        // another locale — t() then uses the built-in strings of the active language instead
        // of mixing languages.
        const served = parseLanguage(res.locale);
        if (served && served === this.language() && served === code) {
          this.entriesLocale = served;
          this.entries.set(res.entries || {});
        }
      });
  }

  private applyPolicy(policy: LocalizationPolicy): void {
    this.policyLoaded = true;
    this.policy.set(policy);
  }

  private resolve(policy: ResolutionPolicy | null): LanguageCode {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    const effectivePolicy: ResolutionPolicy = policy ?? (this.policyLoaded ? this.policy() : { defaultLocale: 'hi', enabledLocales: ['hi', 'en'] });
    return resolveLanguage({
      policy: effectivePolicy,
      cookie: readCookie(this.document?.cookie, LANG_COOKIE),
      legacy: safeStorageGet(LEGACY_STORAGE_KEY),
      legacyVisitorSet: safeStorageGet(LEGACY_VISITOR_SET_KEY) === '1',
      navigatorLanguages: nav?.languages ?? null,
      navigatorLanguage: nav?.language ?? null,
    }).language;
  }

  private writeCookie(code: LanguageCode): void {
    const loc = this.document?.location;
    try {
      if (this.document) this.document.cookie = buildLanguageCookie(code, loc?.hostname, loc?.protocol);
    } catch {
      /* cookies blocked — localStorage still keeps the choice for this site */
    }
  }

  private persistChoice(code: LanguageCode): void {
    this.writeCookie(code);
    safeStorageSet(LEGACY_STORAGE_KEY, code);
    safeStorageSet(LEGACY_VISITOR_SET_KEY, '1');
  }

  /** Carry an explicit choice made in an older build (localStorage only) over to the shared cookie. */
  private migrateLegacyChoice(): void {
    if (parseLanguage(readCookie(this.document?.cookie, LANG_COOKIE))) return;
    const legacy = parseLanguage(safeStorageGet(LEGACY_STORAGE_KEY));
    if (legacy && safeStorageGet(LEGACY_VISITOR_SET_KEY) === '1') this.writeCookie(legacy);
  }
}
