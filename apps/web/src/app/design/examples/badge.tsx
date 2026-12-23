import { Badge, BadgeDot } from "@visora/ui/components/badge";

const variants = ["default", "brand", "success", "warning", "danger", "info", "agent"] as const;

export default function BadgeExample() {
  return (
    <div className="flex flex-wrap gap-3">
      {variants.map((variant) => (
        <Badge key={variant} variant={variant}>
          <BadgeDot />
          {variant}
        </Badge>
      ))}
      <Badge>No dot</Badge>
    </div>
  );
}
