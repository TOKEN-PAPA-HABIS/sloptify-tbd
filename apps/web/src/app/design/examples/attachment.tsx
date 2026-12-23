import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@visora/ui/components/attachment";
import { Spinner } from "@visora/ui/components/spinner";
import { CircleAlertIcon, ImageIcon, XIcon } from "lucide-react";

const files = [
  ["done", ImageIcon, "1.2 MB"],
  ["uploading", Spinner, "Uploading"],
  ["error", CircleAlertIcon, "Larger than 10 MB"],
] as const;

export default function AttachmentExample() {
  return (
    <div className="flex flex-wrap gap-3">
      {files.map(([state, Icon, description]) => (
        <Attachment key={state} state={state} className="w-60">
          <AttachmentMedia>
            <Icon />
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>iced-coffee.jpg</AttachmentTitle>
            <AttachmentDescription>{description}</AttachmentDescription>
          </AttachmentContent>
          <AttachmentActions>
            <AttachmentAction aria-label="Remove iced-coffee.jpg">
              <XIcon />
            </AttachmentAction>
          </AttachmentActions>
        </Attachment>
      ))}
    </div>
  );
}
