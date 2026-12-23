import { Avatar, AvatarFallback } from "@visora/ui/components/avatar";

export default function AvatarExample() {
  return (
    <div className="flex items-center gap-3">
      {(["sm", "default", "lg"] as const).map((size) => (
        <Avatar key={size} size={size}>
          <AvatarFallback>KS</AvatarFallback>
        </Avatar>
      ))}
    </div>
  );
}
