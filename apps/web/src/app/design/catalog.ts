export type CatalogEntry = {
  /** The file in `examples/`, and the component's file in `packages/ui` unless `from` is set. */
  name: string;
  title: string;
  /** When to use it. */
  use: string;
  /** Name and node id on the Figma page "Komponen". */
  figma?: { name: string; node: string };
  /** Import path of a component that lives in `apps/web`. */
  from?: string;
};

export const catalog: { title: string; entries: CatalogEntry[] }[] = [
  {
    title: "Actions",
    entries: [
      {
        name: "button",
        title: "Button",
        use: "One default button per view: the action the user came for. Use outline for the others, sm in panels and toolbars, and agent only for what the agent will do.",
        figma: { name: "Tombol, Tombol Ikon", node: "34:186" },
      },
      {
        name: "dropdown-menu",
        title: "Dropdown menu",
        use: "Actions on one item that do not fit beside it. Put the destructive one last.",
        figma: { name: "Menu, Item Menu", node: "35:352" },
      },
      {
        name: "tooltip",
        title: "Tooltip",
        use: "Names an icon button. The button still needs its own aria-label.",
      },
    ],
  },
  {
    title: "Fields",
    entries: [
      {
        name: "form-field",
        title: "Form field",
        use: "Every text field in a form. It connects the label, hint and error to TanStack Form.",
        figma: { name: "Input", node: "34:271" },
        from: "@/components/form-field",
      },
      {
        name: "field",
        title: "Field",
        use: "The label, hint and error around any control. Use it when Form field does not fit, for example around a select.",
        figma: { name: "Input", node: "34:271" },
      },
      {
        name: "input",
        title: "Input",
        use: "The bare text control. In a form, use Form field.",
        figma: { name: "Input", node: "34:271" },
      },
      {
        name: "input-group",
        title: "Input group",
        use: "An input with an icon or a button inside it.",
      },
      {
        name: "textarea",
        title: "Textarea",
        use: "Text longer than one line, such as a revision note. It grows with the text.",
      },
      {
        name: "select",
        title: "Select",
        use: "One choice from a short, fixed list.",
      },
      {
        name: "checkbox",
        title: "Checkbox",
        use: "Several choices, or one that applies when the form is submitted.",
        figma: { name: "Checkbox", node: "34:313" },
      },
      {
        name: "switch",
        title: "Switch",
        use: "A setting that applies at once.",
        figma: { name: "Toggle", node: "34:308" },
      },
      {
        name: "label",
        title: "Label",
        use: "A label outside a Field, for example beside a small input in the editor panel.",
      },
    ],
  },
  {
    title: "Feedback",
    entries: [
      {
        name: "alert",
        title: "Alert",
        use: "A message that stays on the page until it is solved or closed.",
        figma: { name: "Banner", node: "35:179" },
      },
      {
        name: "sonner",
        title: "Toast",
        use: "The result of an action. It disappears, so never put there what the user must read. Import toast from sonner.",
        figma: { name: "Toast", node: "35:79" },
      },
      {
        name: "badge",
        title: "Badge",
        use: "The status of one item. The text says the status; the colour only repeats it.",
        figma: { name: "Badge", node: "34:293" },
      },
      {
        name: "progress",
        title: "Progress",
        use: "Work with a known amount left.",
        figma: { name: "Progres", node: "35:332" },
      },
      {
        name: "spinner",
        title: "Spinner",
        use: "Work with an unknown amount left. A button has its own: use its loading prop.",
        figma: { name: "Icon/loader", node: "32:75" },
      },
      {
        name: "skeleton",
        title: "Skeleton",
        use: "Holds the shape of content while it loads.",
      },
      {
        name: "empty",
        title: "Empty",
        use: "A list or page with nothing in it yet. Say what will appear and offer the first step.",
        figma: { name: "Kosong", node: "35:315" },
      },
    ],
  },
  {
    title: "Structure",
    entries: [
      {
        name: "card",
        title: "Card",
        use: "One object with its own actions. Use a list or table for many equal items.",
      },
      {
        name: "tabs",
        title: "Tabs",
        use: "Views of the same thing, such as Design, Layers and Export in the right panel.",
        figma: { name: "Tab", node: "34:303" },
      },
      {
        name: "dialog",
        title: "Dialog",
        use: "A decision that must be made now, such as confirming a deletion. The button names the action.",
        figma: { name: "Dialog", node: "35:314" },
      },
      {
        name: "separator",
        title: "Separator",
        use: "A line between groups when space alone is not enough.",
      },
      {
        name: "avatar",
        title: "Avatar",
        use: "A person or a brand.",
        figma: { name: "Avatar", node: "34:318" },
      },
    ],
  },
  {
    title: "Agent chat",
    entries: [
      {
        name: "message",
        title: "Message",
        use: "One turn in the agent panel: the user with their initials, the agent with its star.",
      },
      {
        name: "bubble",
        title: "Bubble",
        use: "The text of a message. Use muted for the user. What the agent says has no bubble.",
      },
      {
        name: "marker",
        title: "Marker",
        use: "A line between messages: an agent step or a date.",
        figma: { name: "Langkah Agen", node: "35:263" },
      },
      {
        name: "attachment",
        title: "Attachment",
        use: "A file the user uploads or sends.",
      },
      {
        name: "message-scroller",
        title: "Message scroller",
        use: "The scroll area of a chat. It keeps the latest turn in view, and its button appears when the user scrolls away.",
      },
    ],
  },
];
