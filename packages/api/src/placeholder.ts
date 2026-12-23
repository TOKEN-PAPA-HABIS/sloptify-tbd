import { ORPCError } from "@orpc/server";
import type { Session } from "@visora/auth";
import type { Database } from "@visora/db";
import { z } from "zod";

import { type AgentRunProgress, brandKitTools } from "./contracts/agent-run";
import type { BrandFonts, MediaKind, Palette } from "./contracts/brand";
import {
  type BrandKit,
  type BrandKitState,
  MAX_REREADS_PER_DAY,
  missingFiles,
  missingParts,
} from "./contracts/brand-kit";
import type { MediaFile } from "./contracts/media";
import { findBrand } from "./routers/brand";

// Fake onboarding data, so screens can be built before uploads (#20) and the agent (#28) exist.
// Nothing here is saved. Those issues replace the procedures that use this file, then delete it.

export const placeholderSchema = z.enum([
  "no_brand",
  "files_missing",
  "files_ready",
  "reading",
  "ready",
  "font_missing",
  "logo_missing",
  "no_rereads",
  "paused",
  "failed",
  "approved",
]);
type Placeholder = z.infer<typeof placeholderSchema>;

type PlaceholderContext = { db: Database; session: Session; placeholder?: string };

async function chosen(context: PlaceholderContext): Promise<Placeholder> {
  if (!context.placeholder) return (await findBrand(context)) ? "files_missing" : "no_brand";
  const parsed = placeholderSchema.safeParse(context.placeholder);
  if (parsed.success) return parsed.data;
  throw new ORPCError("BAD_REQUEST", {
    message: `Unknown placeholder "${context.placeholder}". Use one of: ${placeholderSchema.options.join(", ")}`,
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

function pastPosts(count: number): MediaFile[] {
  const colors = ["#2B1B12", "#6B4226", "#E8833A"];
  return Array.from({ length: count }, (_, index) => ({
    id: uuid(10 + index),
    kind: "past_post",
    mime: "image/jpeg",
    width: 1080,
    height: 1350,
    sizeBytes: 812_400,
    url: svg(
      1080,
      1350,
      `<rect width="1080" height="1350" fill="${colors[index % colors.length]}"/><text x="80" y="700" font-family="serif" font-size="140" fill="#F5E6CC">Kopi ${index + 1}</text>`,
    ),
    createdAt: now(),
  }));
}

export async function files(context: PlaceholderContext, kind: MediaKind): Promise<MediaFile[]> {
  const state = await chosen(context);
  if (state === "no_brand") return [];
  if (kind === "logo") return [uploadedLogo()];
  if (kind === "past_post") return pastPosts(state === "files_missing" ? 1 : 8);
  if (kind === "logo_variant" && !["files_missing", "files_ready"].includes(state)) {
    return [logoForDark()];
  }
  return [];
}

export function uploadedFile(uploadId: string): MediaFile {
  const [kind, id] = uploadId.split(":");
  const file = kind === "past_post" ? pastPosts(1)[0]! : uploadedLogo();
  return { ...file, kind: kind as MediaKind, id: id! };
}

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
    logoDark: logoForDark(),
    logoLight: uploadedLogo(),
    missing: [],
    approvedAt: null,
    ...parts,
  };
  return { ...kit, missing: missingParts(kit) };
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

export async function brandKitState(context: PlaceholderContext): Promise<BrandKitState> {
  const state = await chosen(context);
  const review = (kit: BrandKit, rereadsLeft = MAX_REREADS_PER_DAY): BrandKitState => ({
    state: "review",
    pastPostCount: 8,
    brandKit: kit,
    approvalId: uuid(300),
    rereadsLeft,
  });

  switch (state) {
    case "no_brand":
      return { state: "profile" };
    case "files_missing":
    case "files_ready": {
      const pastPostCount = state === "files_missing" ? 1 : 8;
      return {
        state: "upload",
        pastPostCount,
        missing: missingFiles({ hasLogo: true, pastPostCount }),
      };
    }
    case "reading":
      return {
        state: "reading",
        pastPostCount: 8,
        run: run("running"),
        stage: "extract_palette",
        found: { logoDark: logoForDark(), logoLight: uploadedLogo(), colors: null },
      };
    case "ready":
      return review(brandKit());
    case "font_missing":
      return review(brandKit({ fonts: { heading: null, body: "plus-jakarta-sans" } }));
    case "logo_missing":
      return review(brandKit({ logoDark: null }));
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
