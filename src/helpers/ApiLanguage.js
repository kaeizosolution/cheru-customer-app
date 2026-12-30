import i18n from '../i18n';
import {APIURL} from './Constants';

/**
 * Every request to our API carries an `X-Language` header with the app's
 * current language (ec_language.iso_code). The backend (Content_i18n) uses it
 * to return product names, descriptions, categories, banners, etc. translated.
 */
export const getApiLanguage = () => String(i18n.language || 'en').split('-')[0].toLowerCase();

let installed = false;

export const installApiLanguageHeader = () => {
  if (installed) {
    return;
  }
  installed = true;

  const originalFetch = global.fetch;
  global.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url;
    if (!url || !String(url).startsWith(APIURL)) {
      return originalFetch(input, init);
    }
    const headers = new Headers(init?.headers || (typeof input === 'string' ? undefined : input?.headers));
    if (!headers.has('X-Language')) {
      headers.set('X-Language', getApiLanguage());
    }
    return originalFetch(input, {...init, headers});
  };
};
