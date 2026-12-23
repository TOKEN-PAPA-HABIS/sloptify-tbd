"use client";

import { cn } from "@visora/ui/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** The link from sign-in to sign-up and back. */
export function AuthSwitch({ className }: { className?: string }) {
  const isSignUp = usePathname() === "/sign-up";
  const t = useTranslations(isSignUp ? "auth.signUp" : "auth.signIn");

  return (
    <p className={cn("text-subtle-foreground", className)}>
      {t("switchPrompt")}{" "}
      <Link
        href={isSignUp ? "/sign-in" : "/sign-up"}
        className="rounded-sm font-medium text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t("switchLink")}
      </Link>
    </p>
  );
}
