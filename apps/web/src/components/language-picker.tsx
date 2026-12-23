"use client";

import { Button } from "@visora/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@visora/ui/components/dropdown-menu";
import { cn } from "@visora/ui/lib/utils";
import { ChevronDownIcon, GlobeIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";

import { localeNames, locales, saveLocale, type Locale } from "@/i18n/locale";

export function LanguagePicker({ className }: { className?: string }) {
  const t = useTranslations("language");
  const locale = useLocale();
  const router = useRouter();

  function changeLocale(next: Locale) {
    saveLocale(next);
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            className={cn("h-7 pr-1.5 pl-2 font-normal text-muted-foreground", className)}
          />
        }
      >
        <GlobeIcon />
        <span className="sr-only">{t("label")}:</span>
        {localeNames[locale]}
        <ChevronDownIcon className="text-subtle-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={locale} onValueChange={changeLocale}>
          {locales.map((option) => (
            <DropdownMenuRadioItem key={option} value={option} closeOnClick>
              {localeNames[option]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
