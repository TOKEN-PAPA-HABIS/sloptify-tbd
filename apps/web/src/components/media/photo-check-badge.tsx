"use client";

import type { Product } from "@visora/api/contracts/product";
import { Badge, BadgeDot } from "@visora/ui/components/badge";
import { Spinner } from "@visora/ui/components/spinner";
import { useTranslations } from "next-intl";

const variants = {
  checking: "info",
  passed: "success",
  rejected: "danger",
} as const satisfies Record<Product["photo"]["check"]["status"], string>;

export function PhotoCheckBadge({ status }: { status: Product["photo"]["check"]["status"] }) {
  const t = useTranslations("products.status");

  return (
    <Badge variant={variants[status]}>
      {status === "checking" ? <Spinner aria-hidden /> : <BadgeDot />}
      {t(status)}
    </Badge>
  );
}
