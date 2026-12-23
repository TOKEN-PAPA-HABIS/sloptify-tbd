"use client";

import { revalidateLogic, useForm } from "@tanstack/react-form";
import { Button } from "@visora/ui/components/button";
import { z } from "zod";

import { FormField } from "@/components/form-field";

export default function FormFieldExample() {
  const form = useForm({
    defaultValues: { goal: "" },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: z.object({
        goal: z.string().min(10, "Describe the goal in 10 characters or more"),
      }),
    },
  });

  return (
    <form
      noValidate
      className="flex w-80 max-w-full flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="goal">
        {(field) => (
          <FormField field={field} label="Campaign goal" hint="Submit it empty to see the error." />
        )}
      </form.Field>
      <Button type="submit">Submit</Button>
    </form>
  );
}
