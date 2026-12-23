import { Marker, MarkerContent, MarkerIcon } from "@visora/ui/components/marker";
import { Spinner } from "@visora/ui/components/spinner";
import { CircleCheckIcon } from "lucide-react";

export default function MarkerExample() {
  return (
    <div className="flex w-80 max-w-full flex-col gap-3">
      <Marker>
        <MarkerIcon>
          <CircleCheckIcon />
        </MarkerIcon>
        <MarkerContent>Read the brand kit</MarkerContent>
      </Marker>
      <Marker>
        <MarkerIcon>
          <Spinner />
        </MarkerIcon>
        <MarkerContent>Drafting the plan</MarkerContent>
      </Marker>
      <Marker variant="separator">
        <MarkerContent>Today</MarkerContent>
      </Marker>
    </div>
  );
}
