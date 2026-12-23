import { Input } from "@visora/ui/components/input";
import { Label } from "@visora/ui/components/label";

export default function LabelExample() {
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="label-size">Size</Label>
      <Input id="label-size" defaultValue="24" className="w-16" />
    </div>
  );
}
