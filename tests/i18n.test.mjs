import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOCALES, resolveLanguage, localizedPath } from '../src/lib/i18n.ts';

test('supported and unknown language keys', () => {
  for (const lang of ['en', 'es', 'pt', 'fr']) assert.equal(resolveLanguage(lang), lang);
  for (const lang of [undefined, '', 'de', 'constructor', '__proto__']) {
    assert.equal(resolveLanguage(lang), 'en');
  }
});

test('localized changelog paths respect the GitHub Pages base and locale', () => {
  const base = '/tb-k344-c2i-clan-infoteca';
  for (const input of [base, base + '/']) {
    assert.equal(localizedPath(input, 'en', 'changelog'), base + '/changelog/');
    assert.equal(localizedPath(input, 'es', 'changelog'), base + '/es/changelog/');
    assert.equal(localizedPath(input, 'pt', 'changelog'), base + '/pt/changelog/');
    assert.equal(localizedPath(input, 'fr', 'changelog'), base + '/fr/changelog/');
  }
});

test('Portuguese date and number formatting', () => {
  const locale = LOCALES.pt.intl;
  assert.equal(new Intl.NumberFormat(locale).format(1200000), '1.200.000');
  assert.equal(new Intl.DateTimeFormat(locale, {dateStyle:'long', timeZone:'UTC'})
    .format(new Date('2026-12-27T00:00:00Z')), '27 de dezembro de 2026');
});

test('French date and number formatting', () => {
  const locale = LOCALES.fr.intl;
  assert.equal(new Intl.NumberFormat(locale).format(1200000), '1\u202f200\u202f000');
  assert.equal(new Intl.DateTimeFormat(locale, {dateStyle:'long', timeZone:'UTC'})
    .format(new Date('2026-12-27T00:00:00Z')), '27 décembre 2026');
});
