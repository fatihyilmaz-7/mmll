import { Locale, defaultLocale } from "@/i18n/config";
import trMessages from "@/messages/tr.json";
import enMessages from "@/messages/en.json";

const messages = {
  tr: trMessages,
  en: enMessages,
};

type MessagesType = typeof trMessages;

/**
 * Access translation string by dot-separated path (e.g. "common.appName").
 */
export function getTranslation(
  locale: Locale = defaultLocale,
  path: string,
  params?: Record<string, string | number>
): string {
  const currentMessages = messages[locale] || messages[defaultLocale];
  const keys = path.split(".");
  let result: any = currentMessages;

  for (const key of keys) {
    if (result && typeof result === "object" && key in result) {
      result = result[key];
    } else {
      return path; // Fallback to key path if missing
    }
  }

  if (typeof result !== "string") {
    return path;
  }

  if (params) {
    return Object.entries(params).reduce((str, [k, v]) => {
      return str.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    }, result);
  }

  return result;
}

export function useI18n(locale: Locale = defaultLocale) {
  return {
    t: (path: string, params?: Record<string, string | number>) =>
      getTranslation(locale, path, params),
    locale,
  };
}
