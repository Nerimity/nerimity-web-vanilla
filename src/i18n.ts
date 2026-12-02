import { i18n, type Messages } from "@lingui/core";

import { getLocalItem, setLocalItem } from "./utils/localStorage";

const DEFAULT_LOCALE = "en-US";

// TODO: actually make this the nerimity version();
const nerimityVersion = Math.random().toString();

export interface Language {
  name: string;
  flag: string;
  id: string;
}
export async function fetchLanguages(): Promise<Language[] | null> {
  try {
    const res = await fetch(`/locales/languages.json?v=${nerimityVersion}`);
    if (!res.ok) return null;
    return (await res.json()) as Language[];
  } catch {
    return null;
  }
}

async function fetchMessages(locale: string): Promise<Messages | null> {
  try {
    const res = await fetch(`/locales/${locale}.json?v=${nerimityVersion}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { messages: Messages };
    return data.messages;
  } catch {
    return null;
  }
}

export async function activateLocale(): Promise<string> {
  const customLang = getLocalItem("language");
  const candidates = [
    ...(customLang ? [customLang] : []),
    ...navigator.languages,
    navigator.language.split("-")[0] ?? DEFAULT_LOCALE,
    DEFAULT_LOCALE,
  ];

  for (const locale of new Set(candidates)) {
    const messages = await fetchMessages(locale);
    if (messages) {
      setLocalItem("language", locale);
      i18n.load(locale, messages);
      i18n.activate(locale);
      return locale;
    }
  }
  throw new Error("No locale could be loaded");
}
