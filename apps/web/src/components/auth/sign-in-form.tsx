"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { FormField } from "@/components/form-field";
import { authClient } from "@/lib/auth-client";

import { AuthForm, focusFirstError } from "./auth-form";
import { PasswordField } from "./password-field";
import { useAuthRequest } from "./use-auth-request";

export function SignInForm() {
  const t = useTranslations("auth");
  const { send, error, isRedirecting } = useAuthRequest();

  const form = useForm({
    defaultValues: { email: "", password: "" },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: z.object({
        email: z.email(t("errors.emailInvalid")),
        password: z.string().min(1, t("errors.passwordRequired")),
      }),
    },
    onSubmit: ({ value }) => send(authClient.signIn.email(value)),
    onSubmitInvalid: ({ formApi }) => focusFirstError(formApi.state.fieldMeta),
  });

  return (
    <form.Subscribe selector={(state) => state.isSubmitting}>
      {(isSubmitting) => (
        <AuthForm
          title={t("signIn.title")}
          description={t("signIn.description")}
          error={error && t(`errors.${error}`)}
          submitLabel={t("signIn.submit")}
          isSubmitting={isSubmitting || isRedirecting}
          onSubmit={form.handleSubmit}
        >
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
            {(field) => <PasswordField field={field} autoComplete="current-password" />}
          </form.Field>
        </AuthForm>
      )}
    </form.Subscribe>
  );
}
