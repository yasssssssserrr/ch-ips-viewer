import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import de from "./de.json";
import en from "./en.json";
import fr from "./fr.json";
import it from "./it.json";

export const LANGUAGES = [
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "it", label: "Italiano" },
  { code: "en", label: "English" },
] as const;
export type LanguageCode = (typeof LANGUAGES)[number]["code"];

const STORAGE_KEY = "ch-ips-viewer.language";
const supported = (code: string | null | undefined): code is LanguageCode => LANGUAGES.some((l) => l.code === code);

function initialLanguage(): LanguageCode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (supported(stored)) return stored;
  } catch {
    // storage may be blocked; fall through to the browser language
  }
  const browser = navigator.language.slice(0, 2).toLowerCase();
  return supported(browser) ? browser : "en";
}

export function setLanguage(code: LanguageCode): void {
  void i18n.changeLanguage(code);
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // not persisted, still applied for this session
  }
}

void i18n.use(initReactI18next).init({
  resources: { de: { translation: de }, fr: { translation: fr }, it: { translation: it }, en: { translation: en } },
  lng: initialLanguage(),
  fallbackLng: "en",
  interpolation: { escapeValue: false }, // React escapes
  returnNull: false,
});

i18n.on("languageChanged", (lng) => {
  document.documentElement.lang = lng;
});
document.documentElement.lang = i18n.language;

export default i18n;
