/** Language keys used by the shared Infoteca components. */
export const LOCALES = {
  en: { intl: 'en-US', prefix: '' },
  es: { intl: 'es-ES', prefix: '/es' },
  pt: { intl: 'pt-BR', prefix: '/pt' },
  fr: { intl: 'fr-FR', prefix: '/fr' },
} as const;

export type Lang = keyof typeof LOCALES;

export function resolveLanguage(value: string | undefined): Lang {
  return value && Object.hasOwn(LOCALES, value) ? value as Lang : 'en';
}

export function localizedPath(base: string, lang: Lang, slug: string): string {
  return base.replace(/\/$/, '') + LOCALES[lang].prefix + '/' + slug.replace(/^\/+|\/+$/g, '') + '/';
}
