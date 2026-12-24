"use client";

import { isDefinedError } from "@orpc/client";
import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MAX_CAMPAIGNS_PER_MONTH, goalSchema } from "@visora/api/contracts/campaign";
import { Alert, AlertTitle } from "@visora/ui/components/alert";
import { Button } from "@visora/ui/components/button";
import { FieldError } from "@visora/ui/components/field";
import { Textarea } from "@visora/ui/components/textarea";
import { CircleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { z } from "zod";

import { AgentIcon } from "@/components/agent-icon";
import { orpc } from "@/utils/orpc";

const FIELD = "goal";
const MESSAGE = "goal-message";
const examples = ["discount", "newProduct", "everyday"] as const;

/** Where the user writes a **Goal**. Starting it opens the page of the new **Campaign**. */
export function GoalBox() {
  const t = useTranslations("goalBox");
  const router = useRouter();
  const queryClient = useQueryClient();
  const brandKit = useQuery(orpc.brandKit.current.queryOptions()).data;
  const quota = useQuery(orpc.campaign.list.queryOptions()).data?.quota;

  const start = useMutation(
    orpc.campaign.start.mutationOptions({
      onSuccess: ({ campaignId }) => {
        router.push(`/campaigns/${campaignId}`);
        return queryClient.invalidateQueries({ queryKey: orpc.campaign.list.key() });
      },
    }),
  );

  const form = useForm({
    defaultValues: { goal: "" },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: z.object({
        // The box cannot hold a text that is too long, so an invalid one is too short.
        goal: z.string().refine((goal) => goalSchema.safeParse(goal).success, t("tooShort")),
      }),
    },
    // The error shows below through `start.error`.
    onSubmit: ({ value }) => start.mutateAsync(value).catch(() => {}),
    onSubmitInvalid: () => document.getElementById(FIELD)?.focus(),
  });

  // The box stays busy until the page of the new campaign opens, so it cannot start two.
  const starting = start.isPending || start.isSuccess;
  // Known before the user writes anything, so they do not write for nothing.
  const blocked = starting
    ? null
    : brandKit && brandKit.state !== "approved"
      ? "BRAND_KIT_REQUIRED"
      : quota && quota.used >= quota.limit
        ? "CAMPAIGN_LIMIT"
        : null;
  const failed = start.error && (isDefinedError(start.error) ? start.error.code : "unknown");
  const problem = blocked ?? failed;

  return (
    <form
      noValidate
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {problem && (
        <Alert variant={blocked ? "warning" : "danger"}>
          <CircleAlertIcon />
          <AlertTitle className="font-normal">
            {t(`problems.${problem}`, { limit: MAX_CAMPAIGNS_PER_MONTH })}
          </AlertTitle>
        </Alert>
      )}
      <form.Field name={FIELD}>
        {(field) => {
          const { errors } = field.state.meta;
          const invalid = errors.length > 0;
          return (
            <>
              <div className="flex items-start gap-2.5 rounded-lg border bg-card p-2 pl-3 transition-colors focus-within:border-primary-accent has-aria-invalid:border-danger-border">
                <AgentIcon className="my-1.5 text-primary-accent" />
                <Textarea
                  id={FIELD}
                  name={FIELD}
                  rows={1}
                  maxLength={goalSchema.maxLength ?? undefined}
                  aria-label={t("label")}
                  aria-invalid={invalid || undefined}
                  aria-describedby={MESSAGE}
                  placeholder={t("placeholder")}
                  className="min-h-0 border-0 bg-transparent px-0 py-0.5 text-sm"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => field.handleChange(event.target.value)}
                  onKeyDown={(event) => {
                    // Enter also confirms a word in some keyboards; that must not start a campaign.
                    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
                      return;
                    }
                    event.preventDefault();
                    if (!blocked && !starting) void form.handleSubmit();
                  }}
                />
                <Button
                  type="submit"
                  size="sm"
                  className="my-px"
                  disabled={!!blocked}
                  loading={starting}
                >
                  {t("submit")}
                </Button>
              </div>

              {invalid ? (
                <FieldError id={MESSAGE} errors={errors.slice(0, 1)} />
              ) : (
                <p id={MESSAGE} className="text-muted-foreground">
                  {brandKit?.state === "approved"
                    ? t("hintWithKit", { version: brandKit.brandKit.version })
                    : t("hint")}
                  {quota &&
                    ` ${t("quota", { left: quota.limit - quota.used, limit: quota.limit })}`}
                </p>
              )}

              {!blocked && (
                <ul aria-label={t("examplesLabel")} className="flex flex-wrap gap-2 pt-1">
                  {examples.map((example) => (
                    <li key={example} className="max-w-full">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-auto min-h-6 max-w-full py-1 text-left whitespace-normal text-muted-foreground"
                        onClick={() => {
                          field.handleChange(t(`examples.${example}`));
                          document.getElementById(FIELD)?.focus();
                        }}
                      >
                        {t(`examples.${example}`)}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          );
        }}
      </form.Field>
    </form>
  );
}
