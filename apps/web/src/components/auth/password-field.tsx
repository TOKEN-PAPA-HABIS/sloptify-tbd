"use client";

import type { AnyFieldApi } from "@tanstack/react-form";
import { InputGroupButton } from "@visora/ui/components/input-group";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { FormField } from "@/components/form-field";

/** There is no password reset yet, so users must be able to check what they typed. */
export function PasswordField({
  field,
  hint,
  autoComplete,
}: {
  field: AnyFieldApi;
  hint?: string;
  autoComplete: "current-password" | "new-password";
}) {
  const t = useTranslations("auth.fields");
  const [visible, setVisible] = useState(false);

  return (
    <FormField
      field={field}
      label={t("password")}
      hint={hint}
      type={visible ? "text" : "password"}
      autoComplete={autoComplete}
      action={
        <InputGroupButton
          size="icon-xs"
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </InputGroupButton>
      }
    />
  );
}
