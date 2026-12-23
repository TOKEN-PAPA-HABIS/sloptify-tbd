import type { Messages } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";

import { defaultLocale, isLocale, LOCALE_COOKIE, type Locale } from "./locale";

// Typed with the Indonesian messages, so a key missing from another language fails check-types.
const loadMessages: Record<Locale, () => Promise<{ default: Messages }>> = {
  id: () => import("../messages/id.json"),
  en: () => import("../messages/en.json"),
};

export default getRequestConfig(async () => {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved) ? saved : defaultLocale;

  return {
    locale,
    timeZone: "Asia/Jakarta",
    messages: (await loadMessages[locale]()).default,
  };
});
