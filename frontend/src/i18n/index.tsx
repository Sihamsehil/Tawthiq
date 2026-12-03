import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { SupportedLang } from '../lib/errors';
import { en, Translations } from './en';
import { fr } from './fr';

const STORAGE_KEY = 'certchain.lang';

const DICTIONARIES: Record<SupportedLang, Translations> = {
  en,
  fr,
};

function readInitialLang(): SupportedLang {
  if (typeof window === 'undefined') {
    return 'en';
  }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'fr' || stored === 'en') {
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted browser modes.
  }
  return 'en';
}

export interface I18nContextValue {
  lang: SupportedLang;
  setLang: (next: SupportedLang) => void;
  toggleLang: () => void;
  t: Translations;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export interface I18nProviderProps {
  children: ReactNode;
  initialLang?: SupportedLang;
}

export function I18nProvider({ children, initialLang }: I18nProviderProps) {
  const [lang, setLangState] = useState<SupportedLang>(() => initialLang ?? readInitialLang());

  useEffect(() => {
    const activeTranslations = DICTIONARIES[lang];
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = 'ltr';
      document.title = activeTranslations.common.pageTitle;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors.
    }
  }, [lang]);

  const setLang = useCallback((next: SupportedLang) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'en' ? 'fr' : 'en'));
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      toggleLang,
      t: DICTIONARIES[lang],
    }),
    [lang, setLang, toggleLang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider.');
  }
  return ctx;
}
