import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { type AgentRunProgress, brandKitTools } from "./contracts/agent-run";
import { type BrandFonts, type MediaKind, type Palette, withShares } from "./contracts/brand";
import {
  type BrandKit,
  type BrandKitState,
  MAX_REREADS_PER_DAY,
  type createBrandKitSchema,
  missingParts,
  type saveBrandKitSchema,
} from "./contracts/brand-kit";
import type { MediaFile } from "./contracts/media";
import { campaignStates, isCampaignState } from "./placeholder-campaign";

// Fake onboarding data for a developer who chose a state, so the screens of #25 and #26 can be built
// without waiting for the agent or paying for it. Nothing here is saved. Delete it when they exist.

export const placeholderSchema = z.enum([
  "reading",
  "ready",
  "font_missing",
  "logo_missing",
  "no_rereads",
  "paused",
  "failed",
  "approved",
]);

/** `name` comes from a cookie, so it can be anything. */
function parse(name: string): z.infer<typeof placeholderSchema> {
  // A campaign needs an approved kit.
  if (isCampaignState(name)) return "approved";
  const parsed = placeholderSchema.safeParse(name);
  if (parsed.success) return parsed.data;
  throw new ORPCError("BAD_REQUEST", {
    message: `Unknown placeholder "${name}". Use one of: ${[...placeholderSchema.options, ...campaignStates].join(", ")}`,
  });
}

const now = () => new Date();
const uuid = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, "0")}`;
const svg = (width: number, height: number, body: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${body}</svg>`)}`;

function logo(id: number, kind: MediaKind, color: string): MediaFile {
  return {
    id: uuid(id),
    kind,
    mime: "image/png",
    width: 2048,
    height: 512,
    sizeBytes: 48_213,
    url: svg(
      400,
      100,
      `<circle cx="40" cy="50" r="18" fill="${color}"/><text x="76" y="66" font-family="serif" font-weight="700" font-size="48" fill="${color}">Kopi Senja</text>`,
    ),
    createdAt: now(),
  };
}

const uploadedLogo = () => logo(1, "logo", "#2B1B12");
const logoForDark = () => logo(2, "logo_variant", "#F5E6CC");

const palette: Palette = {
  mainBackground: { hex: "#2B1B12", name: "Espresso", share: 42 },
  secondaryBackground: { hex: "#6B4226", name: "Kopi", share: 21 },
  accent: { hex: "#E8833A", name: "Senja", share: 14 },
  headingOnDark: { hex: "#F5E6CC", name: "Krem", share: 15 },
  lightBackground: { hex: "#FFF8EE", name: "Susu", share: 8 },
};

export function brandKit(parts: Partial<BrandKit> = {}): BrandKit {
  const fonts: BrandFonts = { heading: "fraunces", body: "plus-jakarta-sans" };
  const kit: BrandKit = {
    id: uuid(100),
    version: 1,
    status: "proposed",
    source: "agent",
    palette,
    fonts,
    tone: {
      tone: "Hangat, santai, akrab",
      address: "kamu, bukan Anda",
      emoji: "1–2 per caption, tidak di judul",
      avoid: ["Huruf kapital semua, kecuali angka diskon"],
    },
    logoOnDark: logoForDark(),
    logoOnLight: uploadedLogo(),
    missing: [],
    approvedAt: null,
    ...parts,
  };
  return { ...kit, missing: missingParts(kit) };
}

const measured = Object.values(palette).map(({ hex, share }) => ({ hex, share: share! }));

/** What `brandKit.save` answers: the kit of the chosen state with the changes, saved nowhere. */
export function savedBrandKit(name: string, input: z.infer<typeof saveBrandKitSchema>): BrandKit {
  const current = brandKitState(name);
  const kit = "brandKit" in current ? current.brandKit : brandKit();
  return brandKit({
    ...kit,
    ...(input.palette && { palette: withShares(input.palette, measured) }),
    ...(input.fonts && { fonts: input.fonts }),
    ...(input.tone && { tone: input.tone }),
    ...(input.logoOnDarkMediaId && { logoOnDark: logoForDark() }),
    ...(input.logoOnLightMediaId && { logoOnLight: uploadedLogo() }),
    ...(current.state === "approved" && { version: kit.version + 1, source: "user" }),
  });
}

export function createdBrandKit(input: z.infer<typeof createBrandKitSchema>): BrandKit {
  return brandKit({
    palette: withShares(input.palette, []),
    fonts: input.fonts,
    tone: input.tone,
    status: "approved",
    source: "user",
    approvedAt: now(),
  });
}

type StepStatus = AgentRunProgress["steps"][number]["status"];

/** The status of each brand kit tool called so far, in order. */
const stepsByRunStatus: Record<AgentRunProgress["status"], StepStatus[]> = {
  queued: [],
  running: ["ok", "running"],
  paused: ["ok", "error"],
  failed: ["ok", "error"],
  waiting_approval: ["ok", "ok", "ok", "ok"],
  done: ["ok", "ok", "ok", "ok"],
};

export function run(status: AgentRunProgress["status"]): AgentRunProgress {
  return {
    id: uuid(200),
    kind: "brand_kit",
    status,
    error: status === "paused" ? "provider_quota" : status === "failed" ? "unexpected" : null,
    steps: stepsByRunStatus[status].map((stepStatus, index) => ({
      seq: index + 1,
      tool: brandKitTools[index]!,
      status: stepStatus,
      durationMs: stepStatus === "running" ? null : 1_400,
      createdAt: now(),
    })),
    createdAt: now(),
  };
}

export function brandKitState(name: string): BrandKitState {
  const review = (kit: BrandKit, rereadsLeft = MAX_REREADS_PER_DAY): BrandKitState => ({
    state: "review",
    pastPostCount: 8,
    brandKit: kit,
    approvalId: uuid(300),
    rereadsLeft,
  });

  switch (parse(name)) {
    case "reading":
      return {
        state: "reading",
        pastPostCount: 8,
        run: run("running"),
        stage: "extract_palette",
        found: { logoOnDark: logoForDark(), logoOnLight: uploadedLogo(), colors: null },
      };
    case "ready":
      return review(brandKit());
    case "font_missing":
      return review(brandKit({ fonts: { heading: null, body: "plus-jakarta-sans" } }));
    case "logo_missing":
      return review(brandKit({ logoOnDark: null }));
    case "no_rereads":
      return review(brandKit({ version: 4 }), 0);
    case "paused":
      return { state: "paused", run: run("paused") };
    case "failed":
      return { state: "failed", run: run("failed") };
    case "approved":
      return {
        state: "approved",
        pastPostCount: 8,
        brandKit: brandKit({ status: "approved", approvedAt: now() }),
      };
  }
}
