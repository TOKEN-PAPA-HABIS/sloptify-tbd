import { ORPCError } from "@orpc/server";
import type { Session } from "@visora/auth";
import { z } from "zod";

import type { Context } from "../context";
import type { Palette, PaletteInput, PaletteRole } from "../contracts/brand";
import {
  brandKitSchema,
  brandKitStateSchema,
  createBrandKitSchema,
  missingFiles,
  saveBrandKitSchema,
} from "../contracts/brand-kit";
import { pickErrors } from "../contracts/errors";
import { protectedProcedure } from "../index";
import * as placeholder from "../placeholder";
import { findBrand } from "./brand";
import { countMedia } from "./media";

const startedRunSchema = z.object({ runId: z.uuid() });

/** Adds the measured `share` back where the colour did not change. */
function toPalette(input: PaletteInput, previous?: Palette): Palette {
  const color = (role: PaletteRole) => {
    const { hex, name } = input[role];
    const share = previous?.[role].hex === hex ? previous[role].share : null;
    return { hex, name, share };
  };
  return {
    mainBackground: color("mainBackground"),
    secondaryBackground: color("secondaryBackground"),
    accent: color("accent"),
    headingOnDark: color("headingOnDark"),
    lightBackground: color("lightBackground"),
  };
}

/** Real up to the uploads. The states after that are placeholder data until #28. */
async function currentState(
  context: Context & { session: Session },
): Promise<z.infer<typeof brandKitStateSchema>> {
  if (context.placeholder) return placeholder.brandKitState(context.placeholder);

  const owner = await findBrand(context);
  if (!owner) return { state: "profile" };
  const [logos, pastPostCount] = await Promise.all([
    countMedia(context.db, owner.id, "logo"),
    countMedia(context.db, owner.id, "past_post"),
  ]);
  return {
    state: "upload",
    pastPostCount,
    missing: missingFiles({ hasLogo: logos > 0, pastPostCount }),
  };
}

/** Placeholder data until #26 (`createManually`) and #28 (the rest). */
export const brandKitRouter = {
  /** What the brand kit page shows. Poll it while `state` is "reading". */
  current: protectedProcedure
    .output(brandKitStateSchema)
    .handler(({ context }) => currentState(context)),

  /** Starts an **Agent run** that proposes a **Brand kit**. Also retries after a failed run. */
  startReading: protectedProcedure
    .errors(pickErrors("BRAND_REQUIRED", "FILES_MISSING", "READ_ACTIVE", "BRAND_KIT_APPROVED"))
    .output(startedRunSchema)
    .handler(async ({ context, errors }) => {
      const current = await currentState(context);
      switch (current.state) {
        case "profile":
          throw errors.BRAND_REQUIRED();
        case "reading":
        case "paused":
        case "review":
          throw errors.READ_ACTIVE();
        case "approved":
          throw errors.BRAND_KIT_APPROVED();
        case "upload":
          if (current.missing.length > 0) {
            throw errors.FILES_MISSING({ data: { missing: current.missing } });
          }
      }
      // A failed run can start again with placeholder data; real files have to wait for #28.
      if (current.state === "upload") throw new ORPCError("NOT_IMPLEMENTED");
      return { runId: placeholder.run("queued").id };
    }),

  /** "Baca ulang": rejects the proposal, with the user's changes, and starts a new **Agent run**. */
  reread: protectedProcedure
    .errors(pickErrors("NO_PROPOSAL", "REREAD_LIMIT"))
    .output(startedRunSchema)
    .handler(async ({ context, errors }) => {
      const current = await currentState(context);
      if (current.state !== "review") throw errors.NO_PROPOSAL();
      if (current.rereadsLeft === 0) throw errors.REREAD_LIMIT();
      return { runId: placeholder.run("queued").id };
    }),

  /**
   * Saves changes on the proposed version. On an approved version it creates the next one, already
   * approved, so send all changes in one call there.
   */
  save: protectedProcedure
    .errors(pickErrors("BRAND_KIT_NOT_CURRENT", "BRAND_KIT_INCOMPLETE", "MEDIA_NOT_FOUND"))
    .input(saveBrandKitSchema)
    .output(brandKitSchema)
    .handler(async ({ input, context, errors }) => {
      const current = await currentState(context);
      if (!("brandKit" in current) || current.brandKit.id !== input.brandKitId) {
        throw errors.BRAND_KIT_NOT_CURRENT();
      }
      const kit = current.brandKit;
      const saved = placeholder.brandKit({
        ...kit,
        ...(input.palette && { palette: toPalette(input.palette, kit.palette) }),
        ...(input.fonts && { fonts: input.fonts }),
        ...(input.tone && { tone: input.tone }),
        ...(input.logoOnDarkMediaId && { logoOnDark: placeholder.brandKit().logoOnDark }),
        ...(input.logoOnLightMediaId && { logoOnLight: placeholder.brandKit().logoOnLight }),
      });
      if (current.state === "review") return saved;
      if (saved.missing.length > 0) {
        throw errors.BRAND_KIT_INCOMPLETE({ data: { missing: saved.missing } });
      }
      return { ...saved, version: kit.version + 1, source: "user" };
    }),

  /** "Isi manual": creates an approved version without the agent, and rejects a waiting proposal. */
  createManually: protectedProcedure
    .errors(pickErrors("BRAND_REQUIRED", "MEDIA_NOT_FOUND"))
    .input(createBrandKitSchema)
    .output(brandKitSchema)
    .handler(async ({ input, context, errors }) => {
      const { state } = await currentState(context);
      if (state === "profile") throw errors.BRAND_REQUIRED();
      return placeholder.brandKit({
        palette: toPalette(input.palette),
        fonts: input.fonts,
        tone: input.tone,
        status: "approved",
        source: "user",
        approvedAt: new Date(),
      });
    }),
};
