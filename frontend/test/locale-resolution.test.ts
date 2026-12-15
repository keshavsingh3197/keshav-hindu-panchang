// Run with: npm test   (node --test, Node 22.6+ type stripping — no extra dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  baseLanguage,
  buildLanguageCookie,
  cookieDomainFor,
  detectBrowserLanguage,
  intlLocaleFor,
  parseLanguage,
  readCookie,
  resolveLanguage,
} from '../src/app/core/services/locale-resolution.ts';
import { localizePanchangTerm } from '../src/app/core/services/panchang-terms.ts';
import { convertDisplayString, formatMinutesAsClock, localizeTimeText } from '../src/app/features/daily-panchang/panchang-clock.util.ts';

const POLICY = { defaultLocale: 'hi', enabledLocales: ['hi', 'en'], forceLocale: false, allowVisitorLanguageSwitch: true };

test('cookie beats legacy, browser and site default', () => {
  const r = resolveLanguage({ policy: POLICY, cookie: 'en', legacy: 'hi', legacyVisitorSet: true, navigatorLanguages: ['hi-IN'] });
  assert.deepEqual(r, { language: 'en', source: 'cookie' });
});

test('explicit legacy choice beats browser when there is no cookie', () => {
  const r = resolveLanguage({ policy: POLICY, legacy: 'en', legacyVisitorSet: true, navigatorLanguages: ['hi-IN'] });
  assert.deepEqual(r, { language: 'en', source: 'legacy' });
});

test('legacy key written automatically by old builds (no visitorSet flag) does not hide the browser language', () => {
  const r = resolveLanguage({ policy: POLICY, legacy: 'hi', legacyVisitorSet: false, navigatorLanguages: ['en-GB', 'en'] });
  assert.deepEqual(r, { language: 'en', source: 'browser' });
});

test('browser language beats the site default when the visitor never chose', () => {
  assert.equal(resolveLanguage({ policy: POLICY, navigatorLanguages: ['en-US'] }).language, 'en');
  assert.equal(resolveLanguage({ policy: { ...POLICY, defaultLocale: 'en' }, navigatorLanguages: ['hi-IN'] }).language, 'hi');
});

test('first supported entry of navigator.languages wins; navigator.language is the fallback', () => {
  assert.equal(resolveLanguage({ policy: POLICY, navigatorLanguages: ['fr-FR', 'de', 'en-IN', 'hi'] }).language, 'en');
  assert.equal(resolveLanguage({ policy: { ...POLICY, defaultLocale: 'en' }, navigatorLanguages: [], navigatorLanguage: 'hi-IN' }).language, 'hi');
});

test('works before the server policy has loaded', () => {
  assert.equal(resolveLanguage({ policy: null, navigatorLanguages: ['en-US'] }).language, 'en');
  assert.deepEqual(resolveLanguage({ policy: null, navigatorLanguages: ['fr'] }), { language: 'en', source: 'default' });
});

test('site default, then en, when nothing else matches', () => {
  assert.deepEqual(resolveLanguage({ policy: POLICY, navigatorLanguages: ['fr-FR'] }), { language: 'hi', source: 'default' });
  assert.deepEqual(resolveLanguage({ policy: { ...POLICY, defaultLocale: 'xx' }, navigatorLanguages: ['fr-FR'] }), { language: 'en', source: 'default' });
});

test('invalid cookie / legacy values are ignored', () => {
  for (const bad of ['HI', 'en-US', 'fr', ' hi', '', 'null', 'hi;']) {
    const r = resolveLanguage({ policy: POLICY, cookie: bad, legacy: bad, legacyVisitorSet: true, navigatorLanguages: ['en'] });
    assert.deepEqual(r, { language: 'en', source: 'browser' }, `value ${JSON.stringify(bad)}`);
  }
});

test('forceLocale overrides cookie, legacy and browser', () => {
  const r = resolveLanguage({
    policy: { ...POLICY, defaultLocale: 'en', forceLocale: true },
    cookie: 'hi', legacy: 'hi', legacyVisitorSet: true, navigatorLanguages: ['hi-IN'],
  });
  assert.deepEqual(r, { language: 'en', source: 'forced' });
});

test('visitor choice is ignored when switching is disabled, but browser still applies', () => {
  const r = resolveLanguage({ policy: { ...POLICY, allowVisitorLanguageSwitch: false }, cookie: 'hi', navigatorLanguages: ['en'] });
  assert.deepEqual(r, { language: 'en', source: 'browser' });
});

test('a choice for a locale the site has disabled falls through', () => {
  const r = resolveLanguage({ policy: { ...POLICY, enabledLocales: ['hi'] }, cookie: 'en', navigatorLanguages: ['en'] });
  assert.deepEqual(r, { language: 'hi', source: 'default' });
});

test('helpers: parse / base language / browser detection', () => {
  assert.equal(parseLanguage('hi'), 'hi');
  assert.equal(parseLanguage('hi-IN'), null);
  assert.equal(baseLanguage('EN-gb'), 'en');
  assert.equal(baseLanguage('fr'), null);
  assert.equal(detectBrowserLanguage(null, null), null);
  assert.equal(intlLocaleFor('hi'), 'hi-IN');
  assert.equal(intlLocaleFor('en'), 'en-IN');
});

test('cookie read / write', () => {
  assert.equal(readCookie('a=1; ks_lang=en; b=2', 'ks_lang'), 'en');
  assert.equal(readCookie('xks_lang=hi', 'ks_lang'), null);
  assert.equal(readCookie('', 'ks_lang'), null);
  assert.equal(cookieDomainFor('panchang.keshavsingh.in'), '.keshavsingh.in');
  assert.equal(cookieDomainFor('keshavsingh.in'), '.keshavsingh.in');
  assert.equal(cookieDomainFor('evilkeshavsingh.in'), null);
  assert.equal(cookieDomainFor('localhost'), null);
  assert.equal(
    buildLanguageCookie('hi', 'panchang.keshavsingh.in', 'https:'),
    'ks_lang=hi; path=/; max-age=31536000; SameSite=Lax; Domain=.keshavsingh.in; Secure'
  );
  assert.equal(buildLanguageCookie('en', 'localhost', 'http:'), 'ks_lang=en; path=/; max-age=31536000; SameSite=Lax');
});

test('Panchang terms render in Devanagari for hi and stay unchanged for en', () => {
  assert.equal(localizePanchangTerm('Shukla Tritiya', 'hi'), 'शुक्ल तृतीया');
  assert.equal(localizePanchangTerm('Tula (Libra)', 'hi'), 'तुला');
  assert.equal(localizePanchangTerm('Guruvara (Thursday)', 'hi'), 'गुरुवार');
  assert.equal(localizePanchangTerm('Vishti (Bhadra)', 'hi'), 'विष्टि (भद्रा)');
  assert.equal(localizePanchangTerm('Jyeshtha', 'hi', 'nakshatra'), 'ज्येष्ठा');
  assert.equal(localizePanchangTerm('Jyeshtha', 'hi', 'month'), 'ज्येष्ठ');
  assert.equal(localizePanchangTerm('Purva Bhadrapada', 'hi', 'nakshatra'), 'पूर्वा भाद्रपद');
  assert.equal(localizePanchangTerm('Tula (Libra)', 'en'), 'Tula (Libra)');
  assert.equal(localizePanchangTerm('Unknownword', 'hi'), 'Unknownword');
});

test('time text follows the language', () => {
  assert.equal(localizeTimeText('Until 04:12 PM (+1d)', 'hi'), 'अपराह्न 04:12 (+1 दिन) तक');
  assert.equal(localizeTimeText('06:42 AM - 08:03 AM', 'hi'), 'पूर्वाह्न 06:42 - पूर्वाह्न 08:03');
  assert.equal(localizeTimeText('Until 04:12 PM', 'en'), 'Until 04:12 PM');
  assert.equal(convertDisplayString('Until 04:12 PM', '24h', 400, 'hi'), '16:12 तक');
  assert.equal(formatMinutesAsClock(1500, '12h', 400, 'hi'), 'पूर्वाह्न 01:00 (+1 दिन)');
  assert.equal(formatMinutesAsClock(400 + 60, 'vedic', 400, 'hi'), '02 घटी 30 पल');
});
