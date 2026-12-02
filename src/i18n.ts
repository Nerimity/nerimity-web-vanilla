import { i18n, type Messages } from "@lingui/core";

import { getLocalItem } from "./utils/localStorage";

const DEFAULT_LOCALE = "en-US";

async function fetchMessages(locale: string): Promise<Messages | null> {
  try {
    const res = await fetch(`/locales/${locale}.json`);
    if (!res.ok) return null;
    return (await res.json()) as Messages;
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
      i18n.load(locale, messages);
      i18n.activate(locale);
      return locale;
    }
  }
  throw new Error("No locale could be loaded");
}
