"use client";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@visora/ui/components/alert";
import { Avatar, AvatarFallback } from "@visora/ui/components/avatar";
import { Badge, BadgeDot } from "@visora/ui/components/badge";
import { Button } from "@visora/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@visora/ui/components/card";
import { Checkbox } from "@visora/ui/components/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@visora/ui/components/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@visora/ui/components/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@visora/ui/components/empty";
import { Field, FieldDescription, FieldError, FieldLabel } from "@visora/ui/components/field";
import { Input } from "@visora/ui/components/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@visora/ui/components/input-group";
import { Progress } from "@visora/ui/components/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@visora/ui/components/select";
import { Skeleton } from "@visora/ui/components/skeleton";
import { Switch } from "@visora/ui/components/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@visora/ui/components/tabs";
import { Textarea } from "@visora/ui/components/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@visora/ui/components/tooltip";
import {
  CircleAlertIcon,
  CircleCheckIcon,
  FolderIcon,
  InfoIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";

import { AgentIcon } from "@/components/agent-icon";
import { Logo } from "@/components/logo";
import { ModeToggle } from "@/components/mode-toggle";

const colors = [
  ["bg-background", "bg-card", "bg-popover", "bg-muted", "bg-emphasis", "bg-border-strong"],
  [
    "bg-primary",
    "bg-primary-hover",
    "bg-primary-pressed",
    "bg-primary-accent",
    "bg-primary-subtle",
    "bg-primary-subtle-border",
  ],
  ["bg-success", "bg-success-border", "bg-success-foreground", "bg-success-solid"],
  ["bg-warning", "bg-warning-border", "bg-warning-foreground", "bg-warning-solid"],
  ["bg-danger", "bg-danger-border", "bg-danger-foreground", "bg-danger-solid"],
  ["bg-info", "bg-info-border", "bg-info-foreground", "bg-info-solid"],
  ["bg-gate", "bg-gate-border", "bg-agent", "bg-agent-border", "bg-agent-gradient"],
];

const type = [
  ["text-2xl font-semibold", "32/40", "Display on public pages"],
  ["text-xl font-semibold", "24/32", "Title of a large empty screen"],
  ["text-lg font-semibold", "20/28", "Page title"],
  ["text-base font-semibold", "15/24", "Section title"],
  ["text-sm font-semibold", "13/22", "Card and dialog title"],
  ["text-sm", "13/22", "Opening paragraph"],
  ["text-xs font-semibold", "11/16", "Panel section title"],
  ["text-xs", "11/16", "Body text, the default"],
  ["text-xs font-medium", "11/16", "Labels, tabs and buttons"],
  ["text-2xs", "10/14", "Supporting text and badges"],
  ["text-3xs", "9/12", "Captions and field hints"],
  ["font-mono text-xs", "11/16", "Agent log"],
];

const buttonVariants = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "agent",
] as const;
const tones = ["default", "brand", "success", "warning", "danger", "info", "agent"] as const;
const banners = [
  ["info", InfoIcon],
  ["success", CircleCheckIcon],
  ["warning", TriangleAlertIcon],
  ["danger", CircleAlertIcon],
  ["default", AgentIcon],
] as const;
const formats = { feed: "Instagram feed", story: "Instagram story" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t pt-5">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

export function DesignGallery() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-8 px-6 py-8">
      <header className="flex items-center justify-between">
        <Logo />
        <ModeToggle />
      </header>

      <Section title="Colours">
        {colors.map((row) => (
          <Row key={row[0]}>
            {row.map((name) => (
              <div key={name} className="flex w-32 flex-col gap-1">
                <div className={`h-10 rounded-lg border ${name}`} />
                <code className="font-mono text-3xs text-muted-foreground">{name.slice(3)}</code>
              </div>
            ))}
          </Row>
        ))}
        <div className="flex flex-col">
          <span>text-foreground: main text</span>
          <span className="text-muted-foreground">text-muted-foreground: supporting text</span>
          <span className="text-subtle-foreground">text-subtle-foreground: placeholders</span>
          <span className="text-link">text-link: links</span>
        </div>
      </Section>

      <Section title="Type">
        {type.map(([className, size, use]) => (
          <div key={className} className="flex items-baseline gap-4">
            <code className="w-44 shrink-0 font-mono text-3xs text-muted-foreground">
              {className} · {size}
            </code>
            <span className={className}>{use}</span>
          </div>
        ))}
      </Section>

      <Section title="Buttons">
        {buttonVariants.map((variant) => (
          <Row key={variant}>
            <Button variant={variant} size="sm">
              Small
            </Button>
            <Button variant={variant}>Default</Button>
            <Button variant={variant}>
              {variant === "agent" ? <AgentIcon /> : <PlusIcon />}
              With icon
            </Button>
            <Button variant={variant} disabled>
              Disabled
            </Button>
            <Button variant={variant} loading>
              Loading
            </Button>
            <Button variant={variant} size="icon-sm" aria-label="Edit">
              <PencilIcon />
            </Button>
            <Button variant={variant} size="icon" aria-label="Edit">
              <PencilIcon />
            </Button>
          </Row>
        ))}
      </Section>

      <Section title="Fields">
        <div className="grid grid-cols-3 gap-4">
          <Field>
            <FieldLabel htmlFor="g-text">Text</FieldLabel>
            <Input id="g-text" placeholder="Placeholder" />
            <FieldDescription>Help text</FieldDescription>
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="g-error">Error</FieldLabel>
            <Input id="g-error" defaultValue="kopisenja@gmail" aria-invalid />
            <FieldError>What is wrong and how to fix it</FieldError>
          </Field>
          <Field data-disabled>
            <FieldLabel htmlFor="g-disabled">Disabled</FieldLabel>
            <Input id="g-disabled" placeholder="Placeholder" disabled />
          </Field>
          <Field>
            <FieldLabel htmlFor="g-search">With icon</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput id="g-search" placeholder="Search" />
            </InputGroup>
          </Field>
          <Field>
            <FieldLabel htmlFor="g-select">Select</FieldLabel>
            <Select items={formats} defaultValue="feed">
              <SelectTrigger id="g-select">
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
          </Field>
          <Field>
            <FieldLabel htmlFor="g-area">Long text</FieldLabel>
            <Textarea id="g-area" placeholder="Placeholder" />
          </Field>
        </div>
        <Row>
          <Checkbox aria-label="Checked" defaultChecked />
          <Checkbox aria-label="Unchecked" />
          <Switch aria-label="On" defaultChecked />
          <Switch aria-label="Off" />
        </Row>
      </Section>

      <Section title="Badges and progress">
        <Row>
          {tones.map((tone) => (
            <Badge key={tone} variant={tone}>
              <BadgeDot />
              {tone}
            </Badge>
          ))}
          <Avatar size="sm">
            <AvatarFallback>KS</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarFallback>KS</AvatarFallback>
          </Avatar>
        </Row>
        <div className="flex w-50 flex-col gap-3">
          <Progress value={60} aria-label="Default" />
          <Progress value={60} aria-label="Success" variant="success" />
          <Progress value={60} aria-label="Danger" variant="danger" />
          <Skeleton className="h-8" />
        </div>
      </Section>

      <Section title="Banners">
        {banners.map(([variant, Icon]) => (
          <Alert key={variant} variant={variant} className="max-w-140">
            <Icon />
            <AlertTitle>Banner title</AlertTitle>
            <AlertDescription>What happened and what the user can do.</AlertDescription>
            <AlertAction>
              <Button variant="outline" size="sm">
                Try again
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label="Close">
                <XIcon />
              </Button>
            </AlertAction>
          </Alert>
        ))}
      </Section>

      <Section title="Floating">
        <Row>
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>Dialog</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Dialog title</DialogTitle>
                <DialogDescription>A short line about what will happen.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                <Button variant="destructive">Delete</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>Menu</DropdownMenuTrigger>
            <DropdownMenuContent className="w-52">
              <DropdownMenuItem>
                <PencilIcon />
                Edit text
                <DropdownMenuShortcut>⌘E</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <TrashIcon />
                Delete asset
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" />}>Tooltip</TooltipTrigger>
            <TooltipContent>Tooltip text</TooltipContent>
          </Tooltip>
          {(["success", "error", "info", "warning", "loading"] as const).map((kind) => (
            <Button
              key={kind}
              variant="outline"
              onClick={() =>
                toast[kind]("Toast title", {
                  description: "A short note.",
                  action: { label: "Undo", onClick: () => {} },
                })
              }
            >
              Toast: {kind}
            </Button>
          ))}
        </Row>
      </Section>

      <Section title="Containers">
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Card title</CardTitle>
              <CardDescription>Cards use a border, never a shadow.</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="design">
                <TabsList>
                  <TabsTrigger value="design">Design</TabsTrigger>
                  <TabsTrigger value="layers">Layers</TabsTrigger>
                </TabsList>
                <TabsContent value="design">Design panel</TabsContent>
                <TabsContent value="layers">Layers panel</TabsContent>
              </Tabs>
            </CardContent>
          </Card>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderIcon />
              </EmptyMedia>
              <EmptyTitle>Nothing here yet</EmptyTitle>
              <EmptyDescription>Say what will appear here and how to start.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button>Main action</Button>
            </EmptyContent>
          </Empty>
        </div>
      </Section>
    </main>
  );
}
