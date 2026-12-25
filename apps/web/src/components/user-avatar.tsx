import { Avatar, AvatarFallback } from "@visora/ui/components/avatar";

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

/** The initials of the signed-in user. */
export function UserAvatar({ name }: { name: string }) {
  return (
    <Avatar size="sm">
      <AvatarFallback>{initials(name)}</AvatarFallback>
    </Avatar>
  );
}
