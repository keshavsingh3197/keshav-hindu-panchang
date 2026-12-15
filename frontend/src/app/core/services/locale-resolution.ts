/**
 * Pure, framework-free language resolution for the Panchang site.
 *
 * Kept free of Angular imports (and of any imports at all) so it can be unit-tested
 * with `node --test` (see frontend/test/locale-resolution.test.ts) without a browser.
 *
 * Contract shared by every keshavsingh.in app:
 *   1. admin policy forceLocale  → the policy's locale
 *   2. visitor's explicit choice → `ks_lang` cookie, then the legacy localStorage key
 *   3. browser / OS language     → first navigator.languages entry whose base is hi|en
 *   4. the site's default locale, then 'en'
 */

export type LanguageCode = 'hi' | 'en';

export const LANG_COOKIE = 'ks_lang';
export const LEGACY_STORAGE_KEY = 'panchang.language';
export const LEGACY_VISITOR_SET_KEY = 'panchang.language.visitorSet';
export const ONE_YEAR_SECONDS = 31_536_000;

/** Strict hi|en check — anything else (including 'hi-IN', 'HI ', '') is rejected. */
export function parseLanguage(raw: unknown): LanguageCode | null {
  return raw === 'hi' || raw === 'en' ? raw : null;
}

/** Base language of a BCP-47 tag if it is one we support ('en-GB' → 'en', 'hi-IN' → 'hi'). */
export function baseLanguage(tag: unknown): LanguageCode | null {
  if (typeof tag !== 'string') return null;
  return parseLanguage(tag.trim().toLowerCase().split('-')[0]);
}

/** Walks navigator.languages (then navigator.language) and returns the first supported base language. */
export function detectBrowserLanguage(
  languages: readonly string[] | null | undefined,
  language?: string | null
): LanguageCode | null {
  const tags = languages && languages.length ? [...languages] : [];
  if (language) tags.push(language);
  for (const tag of tags) {
    const hit = baseLanguage(tag);
    if (hit) return hit;
  }
  return null;
}

/** Reads one cookie value from a `document.cookie` string. */
export function readCookie(cookieString: string | null | undefined, name: string): string | null {
  if (!cookieString) return null;
  for (const part of cookieString.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

/** Shared parent domain only on keshavsingh.in hosts; host-only cookie everywhere else (localhost, previews). */
export function cookieDomainFor(hostname: string | null | undefined): string | null {
  const host = (hostname ?? '').toLowerCase();
  return host === 'keshavsingh.in' || host.endsWith('.keshavsingh.in') ? '.keshavsingh.in' : null;
}

/** Builds the `ks_lang` Set-Cookie string for document.cookie. */
export function buildLanguageCookie(code: LanguageCode, hostname: string | null | undefined, protocol: string | null | undefined): string {
  const parts = [`${LANG_COOKIE}=${code}`, 'path=/', `max-age=${ONE_YEAR_SECONDS}`, 'SameSite=Lax'];
  const domain = cookieDomainFor(hostname);
  if (domain) parts.push(`Domain=${domain}`);
  if (protocol === 'https:') parts.push('Secure');
  return parts.join('; ');
}

export interface ResolutionPolicy {
  defaultLocale?: string | null;
  enabledLocales?: readonly string[] | null;
  forceLocale?: boolean | null;
  allowVisitorLanguageSwitch?: boolean | null;
}

export interface ResolutionInput {
  /** Server policy, when loaded. Absent before the first bundle response. */
  policy?: ResolutionPolicy | null;
  /** Raw `ks_lang` cookie value. */
  cookie?: string | null;
  /** Raw legacy localStorage value (only an explicit choice when visitorSet is true). */
  legacy?: string | null;
  /** Legacy `panchang.language.visitorSet` flag — old builds wrote the language key on every visit. */
  legacyVisitorSet?: boolean;
  navigatorLanguages?: readonly string[] | null;
  navigatorLanguage?: string | null;
}

export type ResolutionSource = 'forced' | 'cookie' | 'legacy' | 'browser' | 'default';

export interface ResolutionResult {
  language: LanguageCode;
  source: ResolutionSource;
}

function enabledSet(policy: ResolutionPolicy | null | undefined): Set<LanguageCode> {
  const out = new Set<LanguageCode>();
  for (const raw of policy?.enabledLocales ?? []) {
    const code = baseLanguage(raw);
    if (code) out.add(code);
  }
  if (out.size === 0) {
    out.add('hi');
    out.add('en');
  }
  return out;
}

export function resolveLanguage(input: ResolutionInput): ResolutionResult {
  const policy = input.policy ?? null;
  const siteDefault = baseLanguage(policy?.defaultLocale ?? null);

  if (policy?.forceLocale && siteDefault) {
    return { language: siteDefault, source: 'forced' };
  }

  const enabled = enabledSet(policy);
  const usable = (code: LanguageCode | null): code is LanguageCode => !!code && enabled.has(code);
  const visitorMayChoose = policy?.allowVisitorLanguageSwitch !== false;

  if (visitorMayChoose) {
    const cookie = parseLanguage(input.cookie);
    if (usable(cookie)) return { language: cookie, source: 'cookie' };

    const legacy = input.legacyVisitorSet ? parseLanguage(input.legacy) : null;
    if (usable(legacy)) return { language: legacy, source: 'legacy' };
  }

  const browser = detectBrowserLanguage(input.navigatorLanguages, input.navigatorLanguage);
  if (usable(browser)) return { language: browser, source: 'browser' };

  if (usable(siteDefault)) return { language: siteDefault, source: 'default' };
  return { language: enabled.has('en') ? 'en' : 'hi', source: 'default' };
}

/** Intl locale for dates / numbers in the active language. */
export function intlLocaleFor(code: LanguageCode): 'hi-IN' | 'en-IN' {
  return code === 'hi' ? 'hi-IN' : 'en-IN';
}
