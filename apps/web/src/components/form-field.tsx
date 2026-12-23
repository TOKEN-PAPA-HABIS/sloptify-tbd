"use client";

import type { AnyFieldApi } from "@tanstack/react-form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@visora/ui/components/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@visora/ui/components/input-group";

/** A labelled text input for a TanStack Form field, with its hint or error below. */
export function FormField({
  field,
  label,
  hint,
  action,
  ...props
}: {
  field: AnyFieldApi;
  label: string;
  hint?: string;
  /** Shown inside the input, at its end. */
  action?: React.ReactNode;
} & Omit<
  React.ComponentProps<"input">,
  "id" | "name" | "value" | "defaultValue" | "onChange" | "onBlur" | "children"
>) {
  const { errors } = field.state.meta;
  const invalid = errors.length > 0;
  const messageId = `${field.name}-message`;

  return (
    <Field data-invalid={invalid || undefined}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <InputGroup>
        <InputGroupInput
          id={field.name}
          name={field.name}
          value={field.state.value}
          onBlur={field.handleBlur}
          onChange={(event) => field.handleChange(event.target.value)}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid || hint ? messageId : undefined}
          {...props}
        />
        {action && <InputGroupAddon align="inline-end">{action}</InputGroupAddon>}
      </InputGroup>
      {invalid ? (
        <FieldError id={messageId} errors={errors.slice(0, 1)} />
      ) : (
        hint && <FieldDescription id={messageId}>{hint}</FieldDescription>
      )}
    </Field>
  );
}
