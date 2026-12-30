import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from '../i18n';
import {APIURL} from './Constants';

const LANG_KEY = 'app_language';
const LANG_ID_KEY = 'app_language_id';

// Active rows of ec_language — used when the languages API is unreachable
export const FALLBACK_LANGUAGES = [
  {language_id: 3, name: 'English', iso_code: 'en'},
  {language_id: 14, name: 'Canadian', iso_code: 'ca'},
  {language_id: 15, name: 'Chinese', iso_code: 'zh'},
  {language_id: 12, name: 'French', iso_code: 'fr'},
  {language_id: 16, name: 'German', iso_code: 'de'},
  {language_id: 20, name: 'Hindi', iso_code: 'hi'},
  {language_id: 17, name: 'Indonesian', iso_code: 'id'},
  {language_id: 21, name: 'Italian', iso_code: 'it'},
  {language_id: 18, name: 'Japanese', iso_code: 'ja'},
  {language_id: 19, name: 'Korean', iso_code: 'ko'},
  {language_id: 22, name: 'Netherlands', iso_code: 'nl'},
  {language_id: 23, name: 'Portuguese', iso_code: 'pt'},
  {language_id: 24, name: 'Russian', iso_code: 'ru'},
  {language_id: 13, name: 'Spanish', iso_code: 'es'},
  {language_id: 25, name: 'Turkish', iso_code: 'tr'},
];

const isOk = (res, json) => res.ok && json && (json.status === 1 || json.status === true || json.success === true);

const bearer = token => (String(token).toLowerCase().startsWith('bearer ') ? String(token) : `Bearer ${token}`);

export const getCurrentIso = () => String(i18n.language || 'en').split('-')[0].toLowerCase();

export const getSavedLanguageId = async () => {
  try {
    const saved = Number(await AsyncStorage.getItem(LANG_ID_KEY)) || 0;
    if (saved) {
      return saved;
    }
  } catch (e) {}
  const iso = getCurrentIso();
  return FALLBACK_LANGUAGES.find(l => l.iso_code === iso)?.language_id || 0;
};

/**
 * Active languages from ec_language (api/v1/languages), falling back to the built-in list.
 * Also returns the customer's saved preference when a token is given.
 */
export const loadLanguages = async token => {
  try {
    const res = await fetch(`${APIURL}/api/v1/languages`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        ...(token ? {Authorization: bearer(token)} : null),
      },
    });
    const json = await res.json().catch(() => null);
    const list = isOk(res, json) && Array.isArray(json?.data?.languages) ? json.data.languages : [];
    if (list.length) {
      return {languages: list, selectedId: Number(json?.data?.selected_language_id) || 0};
    }
  } catch (e) {}
  return {languages: FALLBACK_LANGUAGES, selectedId: 0};
};

/** Saves the customer's language on the server (session + ec_customer.preferred_language_id). */
export const syncLanguageToServer = async (token, languageId) => {
  const id = Number(languageId) || (await getSavedLanguageId());
  if (!id) {
    return false;
  }
  try {
    const body = new FormData();
    body.append('language_id', String(id));
    const res = await fetch(`${APIURL}/api/v1/language/set-language`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        ...(token ? {Authorization: bearer(token)} : null),
      },
      body,
    });
    const json = await res.json().catch(() => null);
    return isOk(res, json);
  } catch (e) {
    return false;
  }
};

/**
 * Switches the app language and remembers it on the device (it survives logout),
 * and on the server when the customer is logged in.
 */
export const applyLanguage = async (lang, token) => {
  const iso = String(lang?.iso_code || 'en').toLowerCase();
  const id = Number(lang?.language_id) || 0;
  await i18n.changeLanguage(iso);
  try {
    await AsyncStorage.setItem(LANG_KEY, iso);
    if (id) {
      await AsyncStorage.setItem(LANG_ID_KEY, String(id));
    }
  } catch (e) {}
  if (token) {
    await syncLanguageToServer(token, id);
  }
};
