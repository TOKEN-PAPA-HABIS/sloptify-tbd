import type { Session } from "@visora/auth";
import type { Database } from "@visora/db";
import { agentRun, agentStep, approval } from "@visora/db/schema/agent";
import { brand, brandKit, media } from "@visora/db/schema/brand";
import type { Storage } from "@visora/storage";
import { and, count, desc, eq, inArray, max, ne, sql } from "drizzle-orm";
import { z } from "zod";

import type { Context } from "../context";
import {
  type AgentRunProgress,
  brandKitTools,
  measuredPaletteSchema,
  preparedLogoSchema,
} from "../contracts/agent-run";
import { type PaletteInput, withShares } from "../contracts/brand";
import {
  type BrandKit,
  MAX_REREADS_PER_DAY,
  brandKitSchema,
  brandKitStateSchema,
  createBrandKitSchema,
  missingFiles,
  missingParts,
  saveBrandKitSchema,
} from "../contracts/brand-kit";
import { pickErrors } from "../contracts/errors";
import { protectedProcedure } from "../index";
import * as placeholder from "../placeholder";
import { findBrand } from "./brand";
import { countMedia, toMediaFile } from "./media";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Kit = typeof brandKit.$inferSelect;

const startedRunSchema = z.object({ runId: z.uuid() });

/**
 * Takes the lock that every change to a brand's kits and reads holds until it is committed, so a
 * double click cannot start two reads or number two versions the same.
 */
const lockBrand = (tx: Transaction, brandId: string) =>
  tx.select({ id: brand.id }).from(brand).where(eq(brand.id, brandId)).for("update");

/** Where the brand is, from the rows alone. `brandKitStateSchema` says what each state means. */
async function findState(db: Database | Transaction, brandId: string) {
  const approved = await db.query.brandKit.findFirst({
    where: { brandId, status: "approved" },
    orderBy: { version: "desc" },
  });
  if (approved) return { state: "approved" as const, kit: approved };

  const run = await db.query.agentRun.findFirst({
    where: { brandId, kind: "brand_kit" },
    orderBy: { createdAt: "desc", id: "desc" },
    columns: { messages: false },
    with: { steps: { orderBy: { seq: "asc" } } },
  });
  switch (run?.status) {
    case "queued":
    case "running":
      return { state: "reading" as const, run };
    case "paused":
      return { state: "paused" as const, run };
    case "failed":
      return { state: "failed" as const, run };
    case "waiting_approval": {
      const pending = await db.query.approval.findFirst({
        where: { agentRunId: run.id, decision: "pending" },
        with: { brandKit: true },
      });
      if (pending?.brandKit) {
        return { state: "review" as const, run, kit: pending.brandKit, approvalId: pending.id };
      }
    }
  }
  return { state: "upload" as const };
}

async function findMissingFiles(db: Database | Transaction, brandId: string) {
  const [logos, pastPostCount] = await Promise.all([
    countMedia(db, brandId, "logo"),
    countMedia(db, brandId, "past_post"),
  ]);
  return { pastPostCount, missing: missingFiles({ hasLogo: logos > 0, pastPostCount }) };
}

/**
 * How many re-reads are left today in Jakarta. Every read that did not fail counts, except the
 * brand's very first one: that was not a re-read.
 */
async function countRereadsLeft(db: Database | Transaction, brandId: string) {
  const [reads] = await db
    .select({
      total: count(),
      today: count(
        sql`case when (${agentRun.createdAt} at time zone 'Asia/Jakarta')::date = (now() at time zone 'Asia/Jakarta')::date then 1 end`,
      ),
    })
    .from(agentRun)
    .where(
      and(
        eq(agentRun.brandId, brandId),
        eq(agentRun.kind, "brand_kit"),
        ne(agentRun.status, "failed"),
      ),
    );
  const { total, today } = reads!;
  const rereads = total === today ? today - 1 : today;
  return Math.min(MAX_REREADS_PER_DAY, Math.max(0, MAX_REREADS_PER_DAY - rereads));
}

async function startRun({ jobs }: Pick<Context, "jobs">, tx: Transaction, brandId: string) {
  const [run] = await tx
    .insert(agentRun)
    .values({ brandId, kind: "brand_kit" })
    .returning({ id: agentRun.id });
  await jobs.enqueueRun(tx, run!.id);
  return { runId: run!.id };
}

/** Rejects the proposal the seller is looking at. False when it was decided in the meantime. */
async function rejectProposal(
  tx: Transaction,
  { kit, run, approvalId }: { kit: Kit; run: { id: string }; approvalId: string },
  userId: string,
) {
  const rejected = await tx
    .update(approval)
    .set({ decision: "rejected", decidedBy: userId, decidedAt: new Date() })
    .where(and(eq(approval.id, approvalId), eq(approval.decision, "pending")))
    .returning({ id: approval.id });
  if (rejected.length === 0) return false;
  await tx.update(brandKit).set({ status: "rejected" }).where(eq(brandKit.id, kit.id));
  await tx.update(agentRun).set({ status: "done" }).where(eq(agentRun.id, run.id));
  return true;
}

async function toPalette(tx: Transaction, brandId: string, input: PaletteInput) {
  const [measured] = await tx
    .select({ output: agentStep.output })
    .from(agentStep)
    .innerJoin(agentRun, eq(agentRun.id, agentStep.runId))
    .where(
      and(
        eq(agentRun.brandId, brandId),
        eq(agentStep.tool, "extract_palette"),
        eq(agentStep.status, "ok"),
      ),
    )
    .orderBy(desc(agentStep.createdAt))
    .limit(1);
  return withShares(input, measured ? measuredPaletteSchema.parse(measured.output).colors : []);
}

/** True when every given file is a logo of this brand. */
async function areLogos(tx: Transaction, brandId: string, ids: (string | undefined)[]) {
  const wanted = [...new Set(ids.filter((id) => id !== undefined))];
  if (wanted.length === 0) return true;
  const found = await tx
    .select({ id: media.id })
    .from(media)
    .where(
      and(
        eq(media.brandId, brandId),
        inArray(media.id, wanted),
        inArray(media.kind, ["logo", "logo_variant"]),
      ),
    );
  return found.length === wanted.length;
}

async function nextVersion(tx: Transaction, brandId: string) {
  const [latest] = await tx
    .select({ version: max(brandKit.version) })
    .from(brandKit)
    .where(eq(brandKit.brandId, brandId));
  return (latest?.version ?? 0) + 1;
}

const missingIn = (kit: Pick<Kit, "logoOnDarkMediaId" | "logoOnLightMediaId" | "fonts">) =>
  missingParts({
    logoOnDark: kit.logoOnDarkMediaId,
    logoOnLight: kit.logoOnLightMediaId,
    fonts: kit.fonts,
  });

async function findLogoFiles(
  { db, storage }: { db: Database; storage: Storage },
  ids: { logoOnDarkMediaId: string | null; logoOnLightMediaId: string | null },
) {
  const file = async (id: string | null) => {
    const row = id && (await db.query.media.findFirst({ where: { id } }));
    return row ? toMediaFile(storage, row) : null;
  };
  const [logoOnDark, logoOnLight] = await Promise.all([
    file(ids.logoOnDarkMediaId),
    file(ids.logoOnLightMediaId),
  ]);
  return { logoOnDark, logoOnLight };
}

async function toBrandKit(context: Context, kit: Kit): Promise<BrandKit> {
  return { ...kit, ...(await findLogoFiles(context, kit)), missing: missingIn(kit) };
}

/** What the agent has finished so far, taken from its steps. */
async function readingProgress(
  context: Context,
  run: { steps: (AgentRunProgress["steps"][number] & { output: unknown })[] },
) {
  const output = (tool: AgentRunProgress["steps"][number]["tool"]) =>
    run.steps.findLast((step) => step.tool === tool && step.status === "ok")?.output;
  const logos = preparedLogoSchema.safeParse(output("prepare_logo")).data;
  const palette = measuredPaletteSchema.safeParse(output("extract_palette")).data;
  return {
    stage: brandKitTools.find((tool) => !output(tool)) ?? "request_approval",
    found: {
      ...(await findLogoFiles(
        context,
        logos ?? { logoOnDarkMediaId: null, logoOnLightMediaId: null },
      )),
      colors: palette?.colors ?? null,
    },
  };
}

async function currentState(
  context: Context & { session: Session },
): Promise<z.infer<typeof brandKitStateSchema>> {
  const { db } = context;
  const owner = await findBrand(context);
  if (!owner) return { state: "profile" };

  const [current, files] = await Promise.all([
    findState(db, owner.id),
    findMissingFiles(db, owner.id),
  ]);
  const { pastPostCount } = files;
  switch (current.state) {
    case "upload":
      return { state: "upload", ...files };
    case "reading": {
      const { run } = current;
      return { state: "reading", pastPostCount, run, ...(await readingProgress(context, run)) };
    }
    case "paused":
    case "failed":
      return current;
    case "review":
      return {
        state: "review",
        pastPostCount,
        brandKit: await toBrandKit(context, current.kit),
        approvalId: current.approvalId,
        rereadsLeft: await countRereadsLeft(db, owner.id),
      };
    case "approved":
      return {
        state: "approved",
        pastPostCount,
        brandKit: await toBrandKit(context, current.kit),
      };
  }
}

/** Real, unless a developer chose a placeholder state; that part goes with src/placeholder.ts. */
export const brandKitRouter = {
  /** What the brand kit page shows. Poll it while `state` is "reading". */
  current: protectedProcedure
    .output(brandKitStateSchema)
    .handler(({ context }) =>
      context.placeholder ? placeholder.brandKitState(context.placeholder) : currentState(context),
    ),

  /** Starts an **Agent run** that proposes a **Brand kit**. Also retries after a failed run. */
  startReading: protectedProcedure
    .errors(pickErrors("BRAND_REQUIRED", "FILES_MISSING", "READ_ACTIVE", "BRAND_KIT_APPROVED"))
    .output(startedRunSchema)
    .handler(async ({ context, errors }) => {
      if (context.placeholder) return { runId: placeholder.run("queued").id };

      const owner = await findBrand(context);
      if (!owner) throw errors.BRAND_REQUIRED();
      return context.db.transaction(async (tx) => {
        await lockBrand(tx, owner.id);
        const { state } = await findState(tx, owner.id);
        if (state === "approved") throw errors.BRAND_KIT_APPROVED();
        if (state !== "upload" && state !== "failed") throw errors.READ_ACTIVE();
        const { missing } = await findMissingFiles(tx, owner.id);
        if (missing.length > 0) throw errors.FILES_MISSING({ data: { missing } });
        return startRun(context, tx, owner.id);
      });
    }),

  /** "Baca ulang": rejects the proposal, with the user's changes, and starts a new **Agent run**. */
  reread: protectedProcedure
    .errors(pickErrors("NO_PROPOSAL", "REREAD_LIMIT", "FILES_MISSING"))
    .output(startedRunSchema)
    .handler(async ({ context, errors }) => {
      if (context.placeholder) return { runId: placeholder.run("queued").id };

      const owner = await findBrand(context);
      if (!owner) throw errors.NO_PROPOSAL();
      return context.db.transaction(async (tx) => {
        await lockBrand(tx, owner.id);
        const current = await findState(tx, owner.id);
        if (current.state !== "review") throw errors.NO_PROPOSAL();
        if ((await countRereadsLeft(tx, owner.id)) === 0) throw errors.REREAD_LIMIT();
        const { missing } = await findMissingFiles(tx, owner.id);
        if (missing.length > 0) throw errors.FILES_MISSING({ data: { missing } });
        const rejected = await rejectProposal(tx, current, context.session.user.id);
        if (!rejected) throw errors.NO_PROPOSAL();
        return startRun(context, tx, owner.id);
      });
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
      if (context.placeholder) return placeholder.savedBrandKit(context.placeholder, input);

      const owner = await findBrand(context);
      if (!owner) throw errors.BRAND_KIT_NOT_CURRENT();
      const saved = await context.db.transaction(async (tx) => {
        await lockBrand(tx, owner.id);
        const current = await findState(tx, owner.id);
        if (current.state !== "review" && current.state !== "approved") {
          throw errors.BRAND_KIT_NOT_CURRENT();
        }
        if (current.kit.id !== input.brandKitId) throw errors.BRAND_KIT_NOT_CURRENT();
        const { logoOnDarkMediaId, logoOnLightMediaId } = input;
        if (!(await areLogos(tx, owner.id, [logoOnDarkMediaId, logoOnLightMediaId]))) {
          throw errors.MEDIA_NOT_FOUND();
        }
        const { kit } = current;
        const values = {
          palette: input.palette ? await toPalette(tx, owner.id, input.palette) : kit.palette,
          fonts: input.fonts ?? kit.fonts,
          tone: input.tone ?? kit.tone,
          logoOnDarkMediaId: logoOnDarkMediaId ?? kit.logoOnDarkMediaId,
          logoOnLightMediaId: logoOnLightMediaId ?? kit.logoOnLightMediaId,
        };

        if (current.state === "review") {
          const [changed] = await tx
            .update(brandKit)
            .set(values)
            // Approved in the meantime: that version may not change any more.
            .where(and(eq(brandKit.id, kit.id), eq(brandKit.status, "proposed")))
            .returning();
          if (!changed) throw errors.BRAND_KIT_NOT_CURRENT();
          return changed;
        }

        const missing = missingIn(values);
        if (missing.length > 0) throw errors.BRAND_KIT_INCOMPLETE({ data: { missing } });
        return createApproved(tx, owner.id, values);
      });
      return toBrandKit(context, saved);
    }),

  /** "Isi manual": creates an approved version without the agent, and rejects a waiting proposal. */
  createManually: protectedProcedure
    .errors(pickErrors("BRAND_REQUIRED", "MEDIA_NOT_FOUND", "BRAND_KIT_APPROVED"))
    .input(createBrandKitSchema)
    .output(brandKitSchema)
    .handler(async ({ input, context, errors }) => {
      if (context.placeholder) return placeholder.createdBrandKit(input);

      const owner = await findBrand(context);
      if (!owner) throw errors.BRAND_REQUIRED();
      const { palette, ...values } = input;
      const created = await context.db.transaction(async (tx) => {
        await lockBrand(tx, owner.id);
        const current = await findState(tx, owner.id);
        if (current.state === "approved") throw errors.BRAND_KIT_APPROVED();
        if (!(await areLogos(tx, owner.id, [input.logoOnDarkMediaId, input.logoOnLightMediaId]))) {
          throw errors.MEDIA_NOT_FOUND();
        }
        if (current.state === "review") {
          const rejected = await rejectProposal(tx, current, context.session.user.id);
          if (!rejected) throw errors.BRAND_KIT_APPROVED();
        } else if (current.state === "reading" || current.state === "paused") {
          // The worker sees that the run has ended and saves nothing more.
          await tx.update(agentRun).set({ status: "done" }).where(eq(agentRun.id, current.run.id));
        }
        // A run that never reached its **Approval** can leave a proposal too.
        await tx
          .update(brandKit)
          .set({ status: "rejected" })
          .where(and(eq(brandKit.brandId, owner.id), eq(brandKit.status, "proposed")));
        return createApproved(tx, owner.id, {
          ...values,
          palette: await toPalette(tx, owner.id, palette),
        });
      });
      return toBrandKit(context, created);
    }),
};

async function createApproved(
  tx: Transaction,
  brandId: string,
  values: Pick<Kit, "palette" | "fonts" | "tone" | "logoOnDarkMediaId" | "logoOnLightMediaId">,
) {
  const [created] = await tx
    .insert(brandKit)
    .values({
      ...values,
      brandId,
      version: await nextVersion(tx, brandId),
      status: "approved",
      source: "user",
      approvedAt: new Date(),
    })
    .returning();
  return created!;
}
