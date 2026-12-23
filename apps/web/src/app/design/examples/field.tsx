import { Field, FieldDescription, FieldError, FieldLabel } from "@visora/ui/components/field";
import { Input } from "@visora/ui/components/input";

export default function FieldExample() {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field>
        <FieldLabel htmlFor="field-hint">With a hint</FieldLabel>
        <Input id="field-hint" placeholder="Placeholder" aria-describedby="field-hint-text" />
        <FieldDescription id="field-hint-text">Help text</FieldDescription>
      </Field>
      <Field data-invalid>
        <FieldLabel htmlFor="field-error">With an error</FieldLabel>
        <Input
          id="field-error"
          defaultValue="kopisenja@gmail"
          aria-invalid
          aria-describedby="field-error-text"
        />
        <FieldError id="field-error-text">What is wrong and how to fix it</FieldError>
      </Field>
      <Field data-disabled>
        <FieldLabel htmlFor="field-disabled">Disabled</FieldLabel>
        <Input id="field-disabled" placeholder="Placeholder" disabled />
      </Field>
    </div>
  );
}
