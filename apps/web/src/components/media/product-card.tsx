"use client";

import type { Product } from "@visora/api/contracts/product";
import { Alert, AlertDescription, AlertTitle } from "@visora/ui/components/alert";
import { Button } from "@visora/ui/components/button";
import { Card, CardContent, CardFooter } from "@visora/ui/components/card";
import { CircleAlertIcon, ImagePlusIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { PhotoCheckBadge } from "./photo-check-badge";

export function ProductCard({
  product,
  onEdit,
  onReplacePhoto,
  onRemove,
}: {
  product: Product;
  onEdit: (product: Product) => void;
  onReplacePhoto: (product: Product) => void;
  onRemove: (product: Product) => void;
}) {
  const t = useTranslations("products");
  const format = useFormatter();

  const { check } = product.photo;
  const formattedPrice =
    product.priceIdr != null
      ? format.number(product.priceIdr, {
          style: "currency",
          currency: "IDR",
          maximumFractionDigits: 0,
        })
      : null;

  return (
    <Card className="gap-0 py-0">
      <div className="relative aspect-[4/3] w-full overflow-hidden border-b bg-muted">
        <img src={product.photo.url} alt={product.name} className="size-full object-contain p-2" />
        <div className="absolute top-2.5 right-2.5">
          <PhotoCheckBadge status={check.status} />
        </div>
      </div>

      <CardContent className="flex flex-1 flex-col gap-3 p-3.5">
        <div className="flex flex-col gap-0.5">
          <h2 className="truncate text-sm font-semibold text-foreground">{product.name}</h2>
          <p
            className={
              formattedPrice
                ? "text-xs font-medium text-foreground"
                : "text-xs text-subtle-foreground"
            }
          >
            {formattedPrice ?? t("noPrice")}
          </p>
        </div>

        {check.status === "checking" && (
          <p className="text-2xs text-muted-foreground">{t("checkingHint")}</p>
        )}

        {check.status === "rejected" && (
          <Alert variant="danger" className="p-2.5">
            <CircleAlertIcon />
            <AlertTitle className="text-danger-foreground">{t("rejected.title")}</AlertTitle>
            <AlertDescription className="flex flex-col gap-2">
              <ul className="list-disc space-y-1 pl-3.5 text-2xs text-foreground">
                {check.problems.map((problem) => (
                  <li key={problem}>{t(`problems.${problem}`)}</li>
                ))}
              </ul>
              <p className="text-2xs text-muted-foreground">{t("rejected.excludedNote")}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-fit border-danger-border"
                onClick={() => onReplacePhoto(product)}
              >
                <ImagePlusIcon />
                {t("rejected.replaceAction")}
              </Button>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>

      <CardFooter className="justify-end gap-1.5 border-t px-3.5 py-2.5">
        <Button type="button" variant="outline" size="sm" onClick={() => onEdit(product)}>
          <PencilIcon />
          {t("actions.edit")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-danger-foreground hover:text-danger-foreground"
          onClick={() => onRemove(product)}
        >
          <Trash2Icon />
          {t("actions.remove")}
        </Button>
      </CardFooter>
    </Card>
  );
}
