import { Input } from "@visora/ui/components/input";

export default function InputExample() {
  return (
    <div className="flex w-80 max-w-full flex-col gap-3">
      <Input aria-label="Empty" placeholder="Placeholder" />
      <Input aria-label="Filled" defaultValue="Kopi Senja" />
      <Input aria-label="Invalid" defaultValue="kopisenja@gmail" aria-invalid />
      <Input aria-label="Disabled" placeholder="Placeholder" disabled />
    </div>
  );
}
