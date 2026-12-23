import { Checkbox } from "@visora/ui/components/checkbox";
import { Field, FieldLabel } from "@visora/ui/components/field";

export default function CheckboxExample() {
  return (
    <div className="flex flex-col gap-3">
      <Field orientation="horizontal">
        <Checkbox id="checkbox-feed" defaultChecked />
        <FieldLabel htmlFor="checkbox-feed">Instagram feed</FieldLabel>
      </Field>
      <Field orientation="horizontal">
        <Checkbox id="checkbox-story" />
        <FieldLabel htmlFor="checkbox-story">Instagram story</FieldLabel>
      </Field>
      <Field orientation="horizontal" data-disabled>
        <Checkbox id="checkbox-disabled" disabled />
        <FieldLabel htmlFor="checkbox-disabled">Disabled</FieldLabel>
      </Field>
    </div>
  );
}
