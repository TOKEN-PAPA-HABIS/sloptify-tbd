"use client";

import type { Messages } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { saveLocale, type Locale } from "@/i18n/locale";

type AuthResult = {
  data: { user: { displayLanguage?: Locale } } | null;
  error: { status: number; code?: string } | null;
};

type AuthErrorKey = keyof Messages["auth"]["errors"];

function errorKey({ status, code }: NonNullable<AuthResult["error"]>): AuthErrorKey {
  if (status === 429) return "tooManyRequests";
  if (code === "INVALID_EMAIL_OR_PASSWORD") return "invalidCredentials";
  if (code?.startsWith("USER_ALREADY_EXISTS")) return "emailTaken";
  return "unknown";
}

/**
 * Sends a sign-in or sign-up request, then opens Home in the user's display language.
 * `error` is a key under `auth.errors`.
 */
export function useAuthRequest() {
  const router = useRouter();
  const [error, setError] = useState<AuthErrorKey | null>(null);
  const [isRedirecting, startRedirect] = useTransition();

  async function send(request: Promise<AuthResult>) {
    setError(null);

    const result = await request.catch(() => ({ data: null, error: { status: 0 } }));

    if (!result.data) {
      setError(errorKey(result.error ?? { status: 0 }));
      return;
    }

    if (result.data.user.displayLanguage) {
      saveLocale(result.data.user.displayLanguage);
    }

    startRedirect(() => {
      router.replace("/home");
      router.refresh();
    });
  }

  return { send, error, isRedirecting };
}
