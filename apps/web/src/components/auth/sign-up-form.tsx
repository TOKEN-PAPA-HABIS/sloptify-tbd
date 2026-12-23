"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useLocale, useTranslations } from "next-intl";
import { z } from "zod";

import { FormField } from "@/components/form-field";
import { authClient } from "@/lib/auth-client";

import { AuthForm, focusFirstError } from "./auth-form";
import { PasswordField } from "./password-field";
import { useAuthRequest } from "./use-auth-request";

// Better Auth's defaults; the server checks them too.
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

export function SignUpForm() {
  const t = useTranslations("auth");
  const displayLanguage = useLocale();
  const { send, error, isRedirecting } = useAuthRequest();

  const form = useForm({
    defaultValues: { name: "", email: "", password: "" },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: z.object({
        name: z.string().trim().min(1, t("errors.nameRequired")),
        email: z.email(t("errors.emailInvalid")),
        password: z
          .string()
          .min(PASSWORD_MIN, t("errors.passwordTooShort", { min: PASSWORD_MIN }))
          .max(PASSWORD_MAX, t("errors.passwordTooLong", { max: PASSWORD_MAX })),
      }),
    },
    onSubmit: ({ value }) =>
      send(authClient.signUp.email({ ...value, name: value.name.trim(), displayLanguage })),
    onSubmitInvalid: ({ formApi }) => focusFirstError(formApi.state.fieldMeta),
  });

  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <AuthForm
          title={t("signUp.title")}
          description={t("signUp.description")}
          error={error && t(`errors.${error}`)}
          submitLabel={t("signUp.submit")}
          isSubmitting={isSubmitting || isRedirecting}
          onSubmit={form.handleSubmit}
        >
          <form.Field name="name">
            {(field) => (
              <FormField
                field={field}
                label={t("fields.name")}
                autoComplete="name"
                placeholder={t("fields.namePlaceholder")}
              />
            )}
          </form.Field>
          <form.Field name="email">
            {(field) => (
              <FormField
                field={field}
                label={t("fields.email")}
                type="email"
                autoComplete="email"
                placeholder={t("fields.emailPlaceholder")}
              />
            )}
          </form.Field>
          <form.Field name="password">
            {(field) => (
              <PasswordField
                field={field}
                autoComplete="new-password"
                hint={t("fields.passwordHint", { min: PASSWORD_MIN })}
              />
            )}
          </form.Field>
        </AuthForm>
      )}
    </form.Subscribe>
  );
}
