"use client";

import { Alert, AlertTitle } from "@visora/ui/components/alert";
import { Button } from "@visora/ui/components/button";
import { FieldGroup } from "@visora/ui/components/field";
import { CircleAlertIcon } from "lucide-react";

/** The frame both auth pages share: title, error banner, fields and the main button. */
export function AuthForm({
  title,
  description,
  error,
  submitLabel,
  isSubmitting,
  onSubmit,
  children,
}: {
  title: string;
  description: string;
  error: string | null;
  submitLabel: string;
  isSubmitting: boolean;
  onSubmit: () => void;
  children: React.ReactNode;
}) {
  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="flex flex-col gap-1.5">
        <h1 className="text-lg font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <FieldGroup>
        {error && (
          <Alert variant="danger">
            <CircleAlertIcon />
            <AlertTitle className="font-normal text-danger-foreground">{error}</AlertTitle>
          </Alert>
        )}
        {children}
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </FieldGroup>
    </form>
  );
}

/** Moves focus to the first field with an error, for keyboard and screen reader users. */
export function focusFirstError(fieldMeta: Record<string, { errors: unknown[] } | undefined>) {
  const name = Object.keys(fieldMeta).find((key) => fieldMeta[key]?.errors.length);
  if (name) document.getElementById(name)?.focus();
}
