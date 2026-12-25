"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { Alert, AlertTitle } from "@visora/ui/components/alert";
import { FieldError } from "@visora/ui/components/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@visora/ui/components/input-group";
import { CircleAlertIcon, SendIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { z } from "zod";

import { isSubmitKey } from "@/lib/is-submit-key";

import { useKeepFocus } from "./use-keep-focus";

const FIELD = "agent-message";
const MESSAGE = "agent-message-hint";

type Props = {
  label: string;
  placeholder: string;
  hint: string;
  /** What the server accepts. */
  schema: z.ZodString;
  /** The user can already write, but not send yet. */
  blocked?: boolean;
  /** Shown until the next try. The text stays, so nothing has to be written again. */
  error: string | null;
  onSend: (text: string) => Promise<unknown>;
};

/** Where the user writes to the agent. It is no free chat: each text starts one piece of work. */
export function AgentComposer({
  label,
  placeholder,
  hint,
  schema,
  blocked = false,
  error,
  onSend,
}: Props) {
  const t = useTranslations("campaign.agent.composer");
  const ref = useRef<HTMLFormElement>(null);
  useKeepFocus(ref);
  const form = useForm({
    defaultValues: { text: "" },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: z.object({
        // The box cannot hold a text that is too long, so an invalid one is too short.
        text: z
          .string()
          .refine(
            (text) => schema.safeParse(text).success,
            t("tooShort", { min: schema.minLength ?? 1 }),
          ),
      }),
    },
    onSubmit: async ({ value, formApi }) => {
      // The button is about to be off, and a disabled button loses the focus.
      document.getElementById(FIELD)?.focus();
      try {
        await onSend(value.text);
        formApi.reset();
      } catch {
        // Shows through `error`.
      }
    },
    onSubmitInvalid: () => document.getElementById(FIELD)?.focus(),
  });

  return (
    <form
      ref={ref}
      noValidate
      className="flex shrink-0 flex-col gap-1.5 border-t px-3 py-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!blocked) void form.handleSubmit();
      }}
    >
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(sending) => (
          <form.Field name="text">
            {(field) => {
              const invalid = field.state.meta.errors.length > 0;
              return (
                <>
                  {error && !sending && (
                    <Alert variant="danger">
                      <CircleAlertIcon />
                      <AlertTitle className="font-normal">{error}</AlertTitle>
                    </Alert>
                  )}
                  <InputGroup className="items-end">
                    <InputGroupTextarea
                      id={FIELD}
                      name={FIELD}
                      rows={1}
                      maxLength={schema.maxLength ?? undefined}
                      readOnly={sending}
                      aria-label={label}
                      aria-invalid={invalid || undefined}
                      aria-describedby={MESSAGE}
                      placeholder={placeholder}
                      className="max-h-32 min-h-0"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(event) => field.handleChange(event.target.value)}
                      onKeyDown={(event) => {
                        if (!isSubmitKey(event)) return;
                        event.preventDefault();
                        if (!blocked && !sending) void form.handleSubmit();
                      }}
                    />
                    <InputGroupAddon align="inline-end" className="py-1">
                      <InputGroupButton
                        type="submit"
                        size="icon-xs"
                        aria-label={t("send")}
                        disabled={blocked}
                        loading={sending}
                      >
                        {!sending && <SendIcon />}
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                  {invalid ? (
                    <FieldError id={MESSAGE} errors={field.state.meta.errors.slice(0, 1)} />
                  ) : (
                    <p id={MESSAGE} className="text-2xs text-muted-foreground">
                      {hint}
                    </p>
                  )}
                </>
              );
            }}
          </form.Field>
        )}
      </form.Subscribe>
    </form>
  );
}
