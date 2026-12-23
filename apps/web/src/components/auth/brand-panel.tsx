import { CircleCheckIcon, PaletteIcon, ShieldCheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { LanguagePicker } from "@/components/language-picker";
import { Logo } from "@/components/logo";

import { AppPreview } from "./app-preview";

/** Dark in both themes, like the design. */
export function BrandPanel() {
  const t = useTranslations("brandPanel");

  const features = [
    { icon: PaletteIcon, title: t("learnTitle"), text: t("learnText") },
    { icon: ShieldCheckIcon, title: t("decideTitle"), text: t("decideText") },
    { icon: CircleCheckIcon, title: t("checkTitle"), text: t("checkText") },
  ];

  return (
    <aside className="dark flex flex-col overflow-hidden bg-brand-gradient px-6 pt-6 pb-7 text-white lg:h-svh lg:px-14 lg:pt-12 lg:pb-14">
      <div className="flex items-center justify-between">
        <Logo variant="mono" className="lg:h-5.5" />
        <LanguagePicker className="lg:hidden" />
      </div>

      <div className="mt-12 -mr-14 max-h-125 min-h-0 flex-1 max-lg:hidden">
        <AppPreview />
      </div>

      <div className="mt-6 shrink-0 lg:mt-auto lg:pt-10">
        <p className="text-xl font-semibold lg:text-2xl">
          {t("headline")}
          <span className="block text-white/60">{t("headlineEnd")}</span>
        </p>
        <ul className="mt-7 grid grid-cols-3 gap-6 max-lg:hidden">
          {features.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex flex-col items-start gap-2">
              <span className="grid size-7 place-items-center rounded-lg border border-white/16 bg-white/10">
                <Icon className="size-3.5" />
              </span>
              <p className="font-medium">{title}</p>
              <p className="text-white/62">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
