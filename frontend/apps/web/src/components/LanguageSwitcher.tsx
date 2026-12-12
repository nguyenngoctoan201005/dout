"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { useTransition } from "react";
import { cn } from "@ecommerce/lib/utils";
import { uiStyles as s } from "./ui/ui.styles";

export default function LanguageSwitcher({ dark = false }: { dark?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("Lang");
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const switchTo = (next: string) => {
    startTransition(() => {
      router.replace(pathname, { locale: next });
    });
  };

  return (
    <div
      className={cn(
        s.langWrap,
        dark
          ? "rounded-full bg-white/10 p-0.5 ring-1 ring-white/15"
          : "rounded-full bg-slate-100 p-0.5 ring-1 ring-slate-200/80"
      )}
      title={t("switchLabel")}
    >
      {(["vi", "en"] as const).map((loc) => (
        <button
          key={loc}
          type="button"
          onClick={() => switchTo(loc)}
          disabled={isPending || locale === loc}
          className={cn(
            s.langBtnBase,
            locale === loc
              ? dark
                ? "bg-white text-navy shadow-xs"
                : s.langBtnActive
              : dark
                ? "text-slate-300 hover:text-white"
                : s.langBtnIdle
          )}
        >
          {t(loc)}
        </button>
      ))}
    </div>
  );
}
