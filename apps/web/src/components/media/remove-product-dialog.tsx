"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Product } from "@visora/api/contracts/product";
import { Alert, AlertTitle } from "@visora/ui/components/alert";
import { Button } from "@visora/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@visora/ui/components/dialog";
import { CircleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

import { toProductServerError } from "./upload-product-photo";

export function RemoveProductDialog({
  product,
  onOpenChange,
}: {
  product: Product | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("products");
  const queryClient = useQueryClient();

  const remove = useMutation(
    orpc.product.remove.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.product.list.key() });
        toast.success(t("toast.removed"));
        onOpenChange(false);
      },
    }),
  );

  const errorCode = remove.error ? toProductServerError(remove.error) : null;

  return (
    <Dialog
      open={product !== null}
      onOpenChange={(open) => {
        if (remove.isPending) return;
        if (!open) remove.reset();
        onOpenChange(open);
      }}
    >
      <DialogContent closeLabel={t("dialog.close")}>
        <DialogHeader>
          <DialogTitle>{t("remove.title")}</DialogTitle>
          <DialogDescription>
            {product ? t("remove.description", { name: product.name }) : ""}
          </DialogDescription>
        </DialogHeader>

        {errorCode && (
          <Alert variant="danger">
            <CircleAlertIcon />
            <AlertTitle className="font-normal text-danger-foreground">
              {t(`errors.${errorCode}`)}
            </AlertTitle>
          </Alert>
        )}

        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={remove.isPending} />}>
            {t("remove.cancel")}
          </DialogClose>
          <Button
            variant="destructive"
            loading={remove.isPending}
            onClick={() => {
              if (!product) return;
              remove.mutate({ productId: product.id });
            }}
          >
            {t("remove.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
