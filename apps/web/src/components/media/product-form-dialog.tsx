"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MAX_PRODUCT_PHOTOS } from "@visora/api/contracts/media";
import { MAX_PRICE_IDR, type Product } from "@visora/api/contracts/product";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@visora/ui/components/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@visora/ui/components/input-group";
import { CameraIcon, CheckIcon, CircleAlertIcon, ImagePlusIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { focusFirstError } from "@/components/auth/auth-form";
import { FormField } from "@/components/form-field";
import { orpc } from "@/utils/orpc";

import {
  PRODUCT_PHOTO_ACCEPT,
  type ProductFileError,
  type ProductServerError,
  parsePriceIdr,
  toProductServerError,
  uploadProductPhoto,
  validateProductPhotoFile,
} from "./upload-product-photo";

const PHOTO_TRIGGER_ID = "product-photo-trigger";
const tipKeys = ["eyeLevel", "goodLight", "wholeProduct", "noHand", "clearPlastic"] as const;

type PhotoError = ProductFileError | "PHOTO_REQUIRED";

export function ProductFormDialog({
  open,
  product,
  focusPhoto = false,
  onOpenChange,
}: {
  open: boolean;
  /** When set, edits this product instead of creating a new one. */
  product: Product | null;
  /** Highlights the photo replacement flow when opened from a rejected photo. */
  focusPhoto?: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("products");
  const format = useFormatter();
  const queryClient = useQueryClient();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<PhotoError | null>(null);
  const [serverError, setServerError] = useState<ProductServerError | null>(null);

  const isEditing = product !== null;

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const save = useMutation({
    mutationFn: async ({ name, priceIdr }: { name: string; priceIdr: number | null }) => {
      let photoMediaId: string | undefined;
      if (selectedFile) {
        photoMediaId = await uploadProductPhoto(selectedFile);
      }

      if (product) {
        return orpc.product.update.call({
          productId: product.id,
          name,
          priceIdr,
          ...(photoMediaId ? { photoMediaId } : {}),
        });
      }

      if (!photoMediaId) {
        throw new Error("Photo is required");
      }

      return orpc.product.create.call({ name, priceIdr, photoMediaId });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: orpc.product.list.key() });
      toast.success(t(isEditing ? "toast.updated" : "toast.created"));
      onOpenChange(false);
    },
    onError: (error) => {
      setServerError(toProductServerError(error));
    },
  });

  const form = useForm({
    defaultValues: {
      name: product?.name ?? "",
      price: product?.priceIdr != null ? String(product.priceIdr) : "",
    },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: z.object({
        name: z
          .string()
          .trim()
          .min(1, t("form.errors.nameRequired"))
          .max(80, t("form.errors.nameTooLong", { max: 80 })),
        price: z.string().superRefine((raw, ctx) => {
          const parsed = parsePriceIdr(raw);
          if (parsed.ok) return;
          ctx.addIssue({
            code: "custom",
            message:
              parsed.reason === "tooHigh"
                ? t("form.errors.priceTooHigh", {
                    max: format.number(MAX_PRICE_IDR, {
                      style: "currency",
                      currency: "IDR",
                      maximumFractionDigits: 0,
                    }),
                  })
                : t("form.errors.priceInvalid"),
          });
        }),
      }),
    },
    onSubmit: async ({ value }) => {
      if (!isEditing && !selectedFile) {
        setPhotoError("PHOTO_REQUIRED");
        document.getElementById(PHOTO_TRIGGER_ID)?.focus();
        return;
      }
      if (photoError) {
        document.getElementById(PHOTO_TRIGGER_ID)?.focus();
        return;
      }

      const parsedPrice = parsePriceIdr(value.price);
      if (!parsedPrice.ok) return;

      setServerError(null);
      await save
        .mutateAsync({
          name: value.name.trim(),
          priceIdr: parsedPrice.value,
        })
        .catch(() => {});
    },
    onSubmitInvalid: ({ formApi }) => {
      if (!isEditing && !selectedFile) {
        setPhotoError("PHOTO_REQUIRED");
      }
      focusFirstError(formApi.state.fieldMeta);
    },
  });

  // Reset form state whenever the dialog opens for a different product.
  useEffect(() => {
    if (!open) return;
    form.reset({
      name: product?.name ?? "",
      price: product?.priceIdr != null ? String(product.priceIdr) : "",
    });
    setSelectedFile(null);
    setPhotoError(null);
    setServerError(null);
    save.reset();
    if (fileInputRef.current) fileInputRef.current.value = "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product?.id]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validateProductPhotoFile(file);
    if (validationError) {
      setSelectedFile(null);
      setPhotoError(validationError);
      setServerError(null);
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setPhotoError(null);
    setServerError(null);
  }

  const displayedPhotoUrl = previewUrl ?? product?.photo.url ?? null;
  const photoMessageId = "product-photo-message";

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (save.isPending) return;
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        closeLabel={t("dialog.close")}
        className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-120"
      >
        <DialogHeader>
          <DialogTitle>
            {focusPhoto
              ? t("form.replaceTitle")
              : isEditing
                ? t("form.editTitle")
                : t("form.createTitle")}
          </DialogTitle>
          <DialogDescription>
            {focusPhoto
              ? t("form.replaceDescription")
              : isEditing
                ? t("form.editDescription")
                : t("form.createDescription")}
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          {serverError && (
            <Alert variant="danger">
              <CircleAlertIcon />
              <AlertTitle className="font-normal text-danger-foreground">
                {t(`errors.${serverError}`, { max: MAX_PRODUCT_PHOTOS })}
              </AlertTitle>
            </Alert>
          )}

          {/* Photo guidance shown before upload */}
          <div className="flex flex-col gap-1.5 rounded-lg border bg-muted p-3">
            <div className="flex items-center gap-1.5 font-medium text-foreground">
              <CameraIcon className="size-3.5 text-muted-foreground" aria-hidden />
              <span>{t("tips.title")}</span>
            </div>
            <ul className="flex flex-col gap-1 text-2xs text-muted-foreground">
              {tipKeys.map((key) => (
                <li key={key} className="flex items-start gap-1.5">
                  <CheckIcon
                    className="mt-0.5 size-3 shrink-0 text-success-foreground"
                    aria-hidden
                  />
                  <span>{t(`tips.${key}`)}</span>
                </li>
              ))}
            </ul>
          </div>

          <FieldGroup>
            <Field data-invalid={photoError ? true : undefined}>
              <FieldLabel htmlFor={PHOTO_TRIGGER_ID}>{t("form.photoLabel")}</FieldLabel>
              <input
                ref={fileInputRef}
                type="file"
                accept={PRODUCT_PHOTO_ACCEPT}
                onChange={handleFileChange}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
              />
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
                  {displayedPhotoUrl ? (
                    <img
                      src={displayedPhotoUrl}
                      alt={selectedFile?.name ?? product?.name ?? t("form.photoPreviewAlt")}
                      className="size-full object-contain"
                    />
                  ) : (
                    <ImagePlusIcon className="size-5 text-subtle-foreground" aria-hidden />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Button
                    id={PHOTO_TRIGGER_ID}
                    type="button"
                    variant="outline"
                    autoFocus={focusPhoto}
                    aria-invalid={photoError ? true : undefined}
                    aria-describedby={photoMessageId}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlusIcon />
                    {selectedFile || isEditing ? t("form.changePhoto") : t("form.choosePhoto")}
                  </Button>
                  {selectedFile && (
                    <p className="truncate text-2xs text-muted-foreground">{selectedFile.name}</p>
                  )}
                </div>
              </div>
              {photoError ? (
                <FieldError
                  id={photoMessageId}
                  errors={[
                    {
                      message:
                        photoError === "PHOTO_REQUIRED"
                          ? t("form.errors.photoRequired")
                          : t(`errors.${photoError}`),
                    },
                  ]}
                />
              ) : (
                <FieldDescription id={photoMessageId}>{t("form.photoHint")}</FieldDescription>
              )}
            </Field>

            <form.Field name="name">
              {(field) => (
                <FormField
                  field={field}
                  label={t("form.nameLabel")}
                  placeholder={t("form.namePlaceholder")}
                  maxLength={80}
                  autoFocus={!focusPhoto}
                />
              )}
            </form.Field>

            <form.Field name="price">
              {(field) => {
                const { errors } = field.state.meta;
                const invalid = errors.length > 0;
                const messageId = `${field.name}-message`;
                return (
                  <Field data-invalid={invalid || undefined}>
                    <FieldLabel htmlFor={field.name}>{t("form.priceLabel")}</FieldLabel>
                    <InputGroup>
                      <InputGroupAddon align="inline-start">Rp</InputGroupAddon>
                      <InputGroupInput
                        id={field.name}
                        name={field.name}
                        inputMode="numeric"
                        placeholder={t("form.pricePlaceholder")}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(event) => field.handleChange(event.target.value)}
                        aria-invalid={invalid || undefined}
                        aria-describedby={messageId}
                      />
                    </InputGroup>
                    {invalid ? (
                      <FieldError id={messageId} errors={errors.slice(0, 1)} />
                    ) : (
                      <FieldDescription id={messageId}>{t("form.priceHint")}</FieldDescription>
                    )}
                  </Field>
                );
              }}
            </form.Field>
          </FieldGroup>

          <DialogFooter>
            <DialogClose
              render={<Button type="button" variant="outline" disabled={save.isPending} />}
            >
              {t("form.cancel")}
            </DialogClose>
            <Button type="submit" loading={save.isPending}>
              {isEditing ? t("form.saveEdit") : t("form.saveCreate")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
