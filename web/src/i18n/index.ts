export type Lang = 'nb' | 'en';
export const LANGS: Lang[] = ['nb', 'en'];
const DEFAULT_LANG: Lang = 'nb';

/** BCP-47 values for <html lang> and hreflang. */
export const HTML_LANG: Record<Lang, string> = { nb: 'nb-NO', en: 'en' };

/** Which language a URL is asking for. `/en/...` is English, everything else Norwegian. */
export function langFromUrl(url: URL): Lang {
  return url.pathname.split('/').filter(Boolean)[0] === 'en' ? 'en' : DEFAULT_LANG;
}

/** Prefix a root-relative path for a language. Norwegian sits at the root. */
export function path(lang: Lang, p: string): string {
  const clean = '/' + p.replace(/^\/+/, '');
  return lang === DEFAULT_LANG ? clean : `/en${clean}`;
}
