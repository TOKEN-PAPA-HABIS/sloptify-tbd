import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@visora/ui/components/select";

const formats = { feed: "Instagram feed", story: "Instagram story" };

export default function SelectExample() {
  return (
    <Select items={formats} defaultValue="feed">
      <SelectTrigger aria-label="Format" className="w-52">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(formats).map(([value, label]) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
