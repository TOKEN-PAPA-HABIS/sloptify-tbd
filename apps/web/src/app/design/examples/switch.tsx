import { Field, FieldLabel } from "@visora/ui/components/field";
import { Switch } from "@visora/ui/components/switch";

export default function SwitchExample() {
  return (
    <div className="flex flex-col gap-3">
      <Field orientation="horizontal">
        <Switch id="switch-on" defaultChecked />
        <FieldLabel htmlFor="switch-on">On</FieldLabel>
      </Field>
      <Field orientation="horizontal">
        <Switch id="switch-off" />
        <FieldLabel htmlFor="switch-off">Off</FieldLabel>
      </Field>
      <Field orientation="horizontal" data-disabled>
        <Switch id="switch-disabled" disabled />
        <FieldLabel htmlFor="switch-disabled">Disabled</FieldLabel>
      </Field>
    </div>
  );
}
