import { Avatar, AvatarFallback } from "@visora/ui/components/avatar";
import { Button } from "@visora/ui/components/button";
import { cn } from "@visora/ui/lib/utils";
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  FolderIcon,
  HouseIcon,
  ImageIcon,
  PaletteIcon,
  SearchIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { AgentIcon } from "@/components/agent-icon";

const DEMO_BRAND = "Toko Kopi Senja";

/**
 * A still picture of the empty Home, drawn with the real components at 60 % so it follows the
 * tokens and the language. Hidden from screen readers and the keyboard.
 */
export function AppPreview() {
  const t = useTranslations("appPreview");

  const nav = [
    { icon: HouseIcon, label: t("home"), active: true },
    { icon: FolderIcon, label: t("campaigns") },
    { icon: PaletteIcon, label: t("brandKit") },
    { icon: CalendarIcon, label: t("calendar") },
    { icon: ImageIcon, label: t("media") },
  ];

  return (
    <div
      aria-hidden
      inert
      className="relative h-full overflow-hidden rounded-l-xl border border-r-0 border-white/18 bg-background text-foreground shadow-[0_24px_60px_rgb(0_0_0/50%)] select-none"
    >
      <div className="absolute top-0 left-0 flex h-[calc(100%/0.6)] w-360 origin-top-left scale-60">
        <div className="w-60 shrink-0 border-r bg-card">
          <div className="flex h-11 items-center gap-2 px-3">
            <Avatar size="sm">
              <AvatarFallback>KS</AvatarFallback>
            </Avatar>
            <span className="font-medium">{DEMO_BRAND}</span>
            <ChevronDownIcon className="size-3.5" />
            <SearchIcon className="mr-1 ml-auto size-3.5" />
          </div>
          <ul className="flex flex-col gap-px px-2 pt-1">
            {nav.map(({ icon: Icon, label, active }) => (
              <li
                key={label}
                className={cn(
                  "flex h-8 items-center gap-2 rounded-md px-2",
                  active && "bg-muted font-medium",
                )}
              >
                <Icon className="size-3.5" />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-1 flex-col">
          <div className="flex h-11 shrink-0 items-center gap-1.5 border-b bg-card px-6">
            <span className="text-subtle-foreground">{DEMO_BRAND}</span>
            <ChevronRightIcon className="size-2.5 text-subtle-foreground" />
            <span className="font-medium">{t("home")}</span>
          </div>

          <div className="flex w-210 flex-col gap-9 px-8 py-7">
            <div className="flex flex-col gap-2">
              <div className="flex h-11 items-center gap-2.5 rounded-lg border bg-card pr-1.5 pl-3 text-sm">
                <AgentIcon className="size-3.5 text-primary-accent" />
                <span className="flex-1 truncate text-subtle-foreground">{t("prompt")}</span>
                <Button size="sm">{t("plan")}</Button>
              </div>
              <p className="text-subtle-foreground">{t("hint")}</p>
            </div>

            <div>
              <p className="flex gap-1.5 pb-2 text-sm font-semibold">
                {t("setup")}
                <span className="text-subtle-foreground">{t("setupProgress")}</span>
              </p>
              <ul className="divide-y rounded-lg border bg-card">
                <li className="flex h-13 items-center gap-3 px-3.5 text-subtle-foreground">
                  <CircleCheckIcon className="size-3.5 text-success-solid" />
                  <div>
                    <p className="font-medium">{t("brandKitDone")}</p>
                    <p>{t("brandKitDoneText")}</p>
                  </div>
                </li>
                <li className="flex h-13 items-center gap-3 px-3.5">
                  <CircleDashedIcon className="size-3.5 text-subtle-foreground" />
                  <div>
                    <p className="font-medium">{t("firstCampaign")}</p>
                    <p className="text-subtle-foreground">{t("firstCampaignText")}</p>
                  </div>
                </li>
              </ul>
            </div>

            <div>
              <p className="pb-2 text-sm font-semibold">{t("campaigns")}</p>
              <div className="flex h-8 items-center gap-4 border-b px-1 text-2xs text-subtle-foreground">
                <span className="flex-1">{t("name")}</span>
                <span className="w-38">{t("status")}</span>
                <span className="w-40">{t("stage")}</span>
                <span className="w-11 text-right">{t("assets")}</span>
              </div>
              <div className="flex flex-col items-center gap-1 py-7">
                <p className="font-medium">{t("empty")}</p>
                <p className="text-subtle-foreground">{t("emptyText")}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
