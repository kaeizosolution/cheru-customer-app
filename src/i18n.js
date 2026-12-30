import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as RNLocalize from 'react-native-localize';
import AsyncStorage from '@react-native-async-storage/async-storage';

// One file per active ec_language.iso_code
import en from './locales/en.json';
import ca from './locales/ca.json';
import fr from './locales/fr.json';
import es from './locales/es.json';
import de from './locales/de.json';
import it from './locales/it.json';
import nl from './locales/nl.json';
import pt from './locales/pt.json';
import ru from './locales/ru.json';
import tr from './locales/tr.json';
import hi from './locales/hi.json';
import id from './locales/id.json';
import zh from './locales/zh.json';
import ja from './locales/ja.json';
import ko from './locales/ko.json';

const resources = {
  en: { translation: en },
  ca: { translation: ca },
  fr: { translation: fr },
  es: { translation: es },
  de: { translation: de },
  it: { translation: it },
  nl: { translation: nl },
  pt: { translation: pt },
  ru: { translation: ru },
  tr: { translation: tr },
  hi: { translation: hi },
  id: { translation: id },
  zh: { translation: zh },
  ja: { translation: ja },
  ko: { translation: ko },
};

// Device language if we have it, otherwise English
const getDeviceLanguage = () => {
  const code = String(RNLocalize.getLocales()?.[0]?.languageCode || 'en').toLowerCase();
  return resources[code] ? code : 'en';
};

const LANG_STORAGE_KEY = 'app_language';

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: getDeviceLanguage(),
    fallbackLng: 'en',
    // Keys are plain English sentences ("Loading...", "Network error. Please try again")
    keySeparator: false,
    nsSeparator: false,
    interpolation: {
      escapeValue: false,
    },
  });

// Restore saved language selection (if any)
(async () => {
  try {
    const saved = await AsyncStorage.getItem(LANG_STORAGE_KEY);
    const lang = String(saved || '').trim();
    if (lang) {
      await i18n.changeLanguage(lang);
    }
  } catch (e) {}
})();

export default i18n;
