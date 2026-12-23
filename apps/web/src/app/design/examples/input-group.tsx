import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@visora/ui/components/input-group";
import { SearchIcon, XIcon } from "lucide-react";

export default function InputGroupExample() {
  return (
    <InputGroup className="w-80 max-w-full">
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput aria-label="Search campaigns" placeholder="Search campaigns" />
      <InputGroupAddon align="inline-end">
        <InputGroupButton size="icon-xs" aria-label="Clear">
          <XIcon />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
