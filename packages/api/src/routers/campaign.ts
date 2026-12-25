import type { Session } from "@visora/auth";
import type { Database } from "@visora/db";
import { agentRun } from "@visora/db/schema/agent";
import { product } from "@visora/db/schema/brand";
import { asset, campaign } from "@visora/db/schema/campaign";
import { formats } from "@visora/design-doc/formats";
import { and, count, eq, max, sql } from "drizzle-orm";
import { z } from "zod";

import type { Context } from "../context";
import {
  type PlanStep,
  type PlanStepResult,
  brandKitReadSchema,
  planSavedSchema,
  productsReadSchema,
} from "../contracts/agent-run";
import {
  type Campaign,
  MAX_CAMPAIGNS_PER_MONTH,
  MAX_PLAN_CHANGES,
  MAX_PLAN_ITEMS,
  type Plan,
  type PlanItem,
  campaignListSchema,
  campaignSchema,
  formatKeySchema,
  goalSchema,
  planItemInputSchema,
  planItemSchema,
  startCampaignSchema,
} from "../contracts/campaign";
import { pickErrors } from "../contracts/errors";
import { protectedProcedure } from "../index";
import * as placeholder from "../placeholder-campaign";
import { findBrand } from "./brand";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
type SignedIn = Context & { session: Session };

/** The newest run and the open **Approval** decide the state; a campaign always has a run. */
const withProgress = {
  agentRuns: {
    where: { kind: "campaign" },
    orderBy: { createdAt: "desc", id: "desc" },
    limit: 1,
    columns: { messages: false },
    with: { steps: { orderBy: { seq: "asc" } } },
  },
  planApprovals: { orderBy: { createdAt: "asc" } },
} as const;

function findCampaign({ db, session }: { db: Database; session: Session }, id: string) {
  return db.query.campaign.findFirst({
    where: { id, brand: { ownerUserId: session.user.id } },
    with: {
      ...withProgress,
      // Every run, for the steps of the earlier ones.
      agentRuns: { ...withProgress.agentRuns, limit: undefined },
      assets: {
        orderBy: { position: "asc", id: "asc" },
        with: { product: { with: { photo: true } } },
      },
    },
  });
}
type Row = NonNullable<Awaited<ReturnType<typeof findCampaign>>>;

function stateOf({ agentRuns, planApprovals }: Pick<Row, "agentRuns" | "planApprovals">) {
  const run = agentRuns[0]!;
  const latest = planApprovals.at(-1);
  if (latest?.decision === "approved") return { state: "plan_approved" as const, run };
  switch (run.status) {
    case "paused":
    case "failed":
      return { state: run.status, run };
    case "waiting_approval":
      if (latest?.decision === "pending") {
        return { state: "plan_review" as const, run, approvalId: latest.id };
      }
  }
  return { state: "planning" as const, run };
}

async function toItem(context: Context, row: Row["assets"][number]): Promise<PlanItem> {
  const { id, title, formatKey, copy, caption, publishAt } = row;
  return {
    id,
    title,
    format: formatKeySchema.parse(formatKey),
    copy,
    caption,
    publishAt,
    product: row.product && {
      id: row.product.id,
      name: row.product.name,
      priceIdr: row.product.priceIdr,
      photoUrl: await context.storage.signDownload(row.product.photo.storageKey),
    },
  };
}

const toPeriod = ({ periodStart: start, periodEnd: end }: Pick<Row, "periodStart" | "periodEnd">) =>
  start && end ? { start, end } : null;

async function toPlan(context: Context, row: Row): Promise<Plan | null> {
  if (!row.name || !row.plan) return null;
  return {
    name: row.name,
    period: toPeriod(row),
    summary: row.plan,
    items: await Promise.all(row.assets.map((item) => toItem(context, item))),
  };
}

type StepRow = Row["agentRuns"][number]["steps"][number];

function resultOf({ tool, status, output }: StepRow): PlanStepResult | null {
  if (status !== "ok") return null;
  switch (tool) {
    case "get_brand_kit": {
      const { data } = brandKitReadSchema.safeParse(output);
      return data ? { type: "brand_kit", version: data.version } : null;
    }
    case "get_products": {
      const { data } = productsReadSchema.safeParse(output);
      return data ? { type: "products", count: data.products.length } : null;
    }
    case "plan_campaign": {
      const { data } = planSavedSchema.safeParse(output);
      return data ? { type: "plan", itemCount: data.itemCount, reply: data.reply } : null;
    }
  }
  return null;
}

function toSteps([newest, ...earlier]: Row["agentRuns"]): PlanStep[] {
  const seen = earlier.reverse().flatMap(({ steps }) => {
    const shown = steps.findLastIndex(
      ({ tool, status }) => tool === "request_approval" && status === "ok",
    );
    return steps.slice(0, shown + 1);
  });
  return [...seen, ...newest!.steps].map((step) => ({ ...step, result: resultOf(step) }));
}

async function toCampaign(context: Context, row: Row): Promise<Campaign> {
  const { id, goal, contentLanguage, createdAt } = row;
  const plan = await toPlan(context, row);
  const current = stateOf(row);
  const changeRequests = row.planApprovals
    .filter((request) => request.decision === "rejected")
    .map(({ note, decidedAt }) => ({ note: note ?? "", createdAt: decidedAt! }));
  const base = {
    id,
    goal,
    contentLanguage,
    createdAt,
    changeRequests,
    run: current.run,
    steps: toSteps(row.agentRuns),
    changesLeft: Math.max(0, MAX_PLAN_CHANGES - row.replanCount),
    plan,
  };

  if (current.state === "plan_review" || current.state === "plan_approved") {
    if (!plan) throw new Error(`Campaign ${id} has an approval but no plan`);
    if (current.state === "plan_approved") return { ...base, state: current.state, plan };
    return { ...base, state: current.state, approvalId: current.approvalId, plan };
  }
  return { ...base, state: current.state };
}

/**
 * The campaigns that count this month (Jakarta): those with a **Plan**, and those whose first one is
 * still being made. A campaign that never got a plan costs the user nothing.
 */
async function countCampaigns(db: Database | Transaction, brandId: string) {
  const [counted] = await db
    .select({ used: count() })
    .from(campaign)
    .where(
      and(
        eq(campaign.brandId, brandId),
        sql`date_trunc('month', ${campaign.createdAt} at time zone 'Asia/Jakarta') = date_trunc('month', now() at time zone 'Asia/Jakarta')`,
        sql`(${campaign.plan} is not null or exists (select 1 from ${agentRun} where ${agentRun.campaignId} = ${campaign.id} and ${agentRun.status} <> 'failed'))`,
      ),
    );
  return counted!.used;
}

async function startRun(
  { jobs }: Pick<Context, "jobs">,
  tx: Transaction,
  values: { brandId: string; campaignId: string },
) {
  const [run] = await tx
    .insert(agentRun)
    .values({ ...values, kind: "campaign" })
    .returning({ id: agentRun.id });
  await jobs.enqueueRun(tx, run!.id);
}

/**
 * Locks the campaign, so its plan cannot be approved or handed back to the agent while an item
 * changes. Null when it is not the user's.
 */
export async function lockCampaign(tx: Transaction, session: Session, id: string) {
  const [locked] = await tx
    .select({ id: campaign.id })
    .from(campaign)
    .where(
      and(
        eq(campaign.id, id),
        sql`${campaign.brandId} in (select id from brand where owner_user_id = ${session.user.id})`,
      ),
    )
    .for("update");
  if (!locked) return null;
  return tx.query.campaign.findFirst({ where: { id }, with: withProgress });
}

const itemErrors = pickErrors(
  "CAMPAIGN_NOT_FOUND",
  "PLAN_NOT_IN_REVIEW",
  "PRODUCT_NOT_FOUND",
  "PUBLISH_TIME_PAST",
);

const reviewing = protectedProcedure.errors(itemErrors);
type ItemErrors = Parameters<Parameters<typeof reviewing.handler>[0]>[0]["errors"];

/** Runs `change` while the plan waits for its **Approval**, and returns what it changed. */
async function changeItem(
  context: SignedIn,
  errors: ItemErrors,
  campaignId: string,
  input: { productId?: string | null; publishAt?: Date | null },
  change: (tx: Transaction) => Promise<string>,
) {
  if (input.publishAt && input.publishAt < new Date()) throw errors.PUBLISH_TIME_PAST();
  const itemId = await context.db.transaction(async (tx) => {
    const current = await lockCampaign(tx, context.session, campaignId);
    if (!current) throw errors.CAMPAIGN_NOT_FOUND();
    if (stateOf(current).state !== "plan_review") throw errors.PLAN_NOT_IN_REVIEW();
    if (input.productId) {
      const [found] = await tx
        .select({ id: product.id })
        .from(product)
        .where(and(eq(product.id, input.productId), eq(product.brandId, current.brandId)));
      if (!found) throw errors.PRODUCT_NOT_FOUND();
    }
    const changed = await change(tx);
    await tx.update(campaign).set({ updatedAt: new Date() }).where(eq(campaign.id, campaignId));
    return changed;
  });
  const row = await findCampaign(context, campaignId);
  const item = row?.assets.find(({ id }) => id === itemId);
  return item ? toItem(context, item) : null;
}

const formatColumns = (format: PlanItem["format"]) => ({
  formatKey: format,
  width: formats[format].width,
  height: formats[format].height,
});

const campaignInput = z.object({ campaignId: z.uuid() });
const itemInput = campaignInput.extend({ itemId: z.uuid() });

/** Real, unless a developer chose a placeholder state; that part goes with src/placeholder*.ts. */
export const campaignRouter = {
  /** Creates a **Campaign** and queues the **Agent run** that proposes its **Plan**. */
  start: protectedProcedure
    .errors(pickErrors("BRAND_KIT_REQUIRED", "CAMPAIGN_LIMIT"))
    .input(startCampaignSchema)
    .output(campaignInput)
    .handler(async ({ input, context, errors }) => {
      if (placeholder.isCampaignState(context.placeholder)) {
        return { campaignId: placeholder.CAMPAIGN_ID };
      }
      const owner = await findBrand(context);
      if (!owner) throw errors.BRAND_KIT_REQUIRED();
      return context.db.transaction(async (tx) => {
        // Campaigns of one brand start one by one, so the limit below holds.
        await tx.execute(sql`select 1 from brand where id = ${owner.id} for update`);
        const kit = await tx.query.brandKit.findFirst({
          where: { brandId: owner.id, status: "approved" },
          orderBy: { version: "desc" },
          columns: { id: true },
        });
        if (!kit) throw errors.BRAND_KIT_REQUIRED();
        if ((await countCampaigns(tx, owner.id)) >= MAX_CAMPAIGNS_PER_MONTH) {
          throw errors.CAMPAIGN_LIMIT();
        }
        const [created] = await tx
          .insert(campaign)
          .values({
            brandId: owner.id,
            brandKitId: kit.id,
            goal: input.goal,
            contentLanguage: input.contentLanguage ?? context.session.user.contentLanguage,
          })
          .returning({ id: campaign.id });
        await startRun(context, tx, { brandId: owner.id, campaignId: created!.id });
        return { campaignId: created!.id };
      });
    }),

  /** What the campaign page shows. Poll it while `state` is "planning". */
  get: protectedProcedure
    .errors(pickErrors("CAMPAIGN_NOT_FOUND"))
    .input(campaignInput)
    .output(campaignSchema)
    .handler(async ({ input, context, errors }) => {
      if (placeholder.isCampaignState(context.placeholder)) {
        return placeholder.campaign(context.placeholder);
      }
      const row = await findCampaign(context, input.campaignId);
      if (!row) throw errors.CAMPAIGN_NOT_FOUND();
      return toCampaign(context, row);
    }),

  list: protectedProcedure.output(campaignListSchema).handler(async ({ context }) => {
    const owner = await findBrand(context);
    if (!owner) return { campaigns: [], quota: { used: 0, limit: MAX_CAMPAIGNS_PER_MONTH } };
    const [rows, used] = await Promise.all([
      context.db.query.campaign.findMany({
        where: { brandId: owner.id },
        orderBy: { updatedAt: "desc", id: "desc" },
        with: { ...withProgress, assets: { columns: { id: true } } },
      }),
      countCampaigns(context.db, owner.id),
    ]);
    return {
      campaigns: rows.map((row) => ({
        id: row.id,
        goal: row.goal,
        name: row.name,
        state: stateOf(row).state,
        error: row.agentRuns[0]!.error,
        itemCount: row.assets.length,
        period: toPeriod(row),
        updatedAt: row.updatedAt,
      })),
      quota: { used, limit: MAX_CAMPAIGNS_PER_MONTH },
    };
  }),

  /** Lets the agent try again after a failure, with another **Goal** when there is no plan yet. */
  retry: protectedProcedure
    .errors(pickErrors("CAMPAIGN_NOT_FOUND", "CAMPAIGN_NOT_FAILED", "CAMPAIGN_LIMIT"))
    .input(campaignInput.extend({ goal: goalSchema.optional() }))
    .output(campaignInput)
    .handler(async ({ input: { campaignId, goal }, context, errors }) => {
      if (placeholder.isCampaignState(context.placeholder)) return { campaignId };
      await context.db.transaction(async (tx) => {
        const current = await lockCampaign(tx, context.session, campaignId);
        if (!current) throw errors.CAMPAIGN_NOT_FOUND();
        if (stateOf(current).state !== "failed") throw errors.CAMPAIGN_NOT_FAILED();
        const { brandId, plan } = current;
        if (!plan && (await countCampaigns(tx, brandId)) >= MAX_CAMPAIGNS_PER_MONTH) {
          throw errors.CAMPAIGN_LIMIT();
        }
        if (goal && !plan)
          await tx.update(campaign).set({ goal }).where(eq(campaign.id, campaignId));
        await startRun(context, tx, { brandId, campaignId });
      });
      return { campaignId };
    }),

  addItem: reviewing
    .errors(pickErrors("PLAN_FULL"))
    .input(campaignInput.extend({ item: planItemInputSchema }))
    .output(planItemSchema)
    .handler(async ({ input: { campaignId, item }, context, errors }) => {
      if (placeholder.isCampaignState(context.placeholder)) return placeholder.savedItem(item);
      const added = await changeItem(context, errors, campaignId, item, async (tx) => {
        const [existing] = await tx
          .select({ total: count(), last: max(asset.position) })
          .from(asset)
          .where(eq(asset.campaignId, campaignId));
        if (existing!.total >= MAX_PLAN_ITEMS) throw errors.PLAN_FULL();
        const { format, ...values } = item;
        const [created] = await tx
          .insert(asset)
          .values({
            ...values,
            ...formatColumns(format),
            campaignId,
            position: (existing!.last ?? 0) + 1,
            changedByUser: true,
          })
          .returning({ id: asset.id });
        return created!.id;
      });
      return added!;
    }),

  /** Only the parts that changed; each part replaces the saved one. */
  saveItem: reviewing
    .errors(pickErrors("PLAN_ITEM_NOT_FOUND"))
    .input(itemInput.extend({ changes: planItemInputSchema.partial() }))
    .output(planItemSchema)
    .handler(async ({ input: { campaignId, itemId, changes }, context, errors }) => {
      if (placeholder.isCampaignState(context.placeholder)) {
        return placeholder.savedItem(changes, itemId);
      }
      const saved = await changeItem(context, errors, campaignId, changes, async (tx) => {
        const { format, ...values } = changes;
        const [changed] = await tx
          .update(asset)
          .set({ ...values, ...(format && formatColumns(format)), changedByUser: true })
          .where(and(eq(asset.id, itemId), eq(asset.campaignId, campaignId)))
          .returning({ id: asset.id });
        if (!changed) throw errors.PLAN_ITEM_NOT_FOUND();
        return changed.id;
      });
      return saved!;
    }),

  removeItem: reviewing
    .errors(pickErrors("PLAN_ITEM_NOT_FOUND"))
    .input(itemInput)
    .output(z.void())
    .handler(async ({ input: { campaignId, itemId }, context, errors }) => {
      if (placeholder.isCampaignState(context.placeholder)) return;
      await changeItem(context, errors, campaignId, {}, async (tx) => {
        const [removed] = await tx
          .delete(asset)
          .where(and(eq(asset.id, itemId), eq(asset.campaignId, campaignId)))
          .returning({ id: asset.id });
        if (!removed) throw errors.PLAN_ITEM_NOT_FOUND();
        return removed.id;
      });
    }),
};
