import type { CampaignRunProgress } from "./contracts/agent-run";
import {
  type Campaign,
  MAX_PLAN_CHANGES,
  type Plan,
  type PlanItem,
  type PlanItemInput,
} from "./contracts/campaign";

// Fake campaigns for a developer who chose a state, like placeholder.ts for onboarding. Nothing here
// is saved. Delete it when the plan screen exists.

export const campaignStates = [
  "plan_making",
  "plan_changing",
  "plan_ready",
  "plan_no_dates",
  "plan_no_changes_left",
  "plan_empty",
  "plan_paused",
  "plan_failed",
  "plan_goal_declined",
  "plan_approved",
] as const;
type CampaignState = (typeof campaignStates)[number];

export const isCampaignState = (name: string | undefined): name is CampaignState =>
  (campaignStates as readonly (string | undefined)[]).includes(name);

const uuid = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, "0")}`;
export const CAMPAIGN_ID = uuid(400);
export const PLAN_APPROVAL_ID = uuid(401);

const DAY = 24 * 60 * 60 * 1000;
/** `days` from now, at `hour` in Jakarta. */
function at(days: number, hour: number) {
  const day = new Date(Date.now() + days * DAY + 7 * 60 * 60 * 1000);
  return new Date(
    Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour - 7, 0, 0),
  );
}
const isoDay = (days: number) => at(days, 12).toISOString().slice(0, 10);

const products = [
  { id: uuid(500), name: "Es Kopi Susu Senja", priceIdr: 25_000, color: "#C98B5B" },
  { id: uuid(501), name: "Es Kopi Pandan", priceIdr: null, color: "#8DB580" },
].map(({ color, ...product }) => ({
  ...product,
  photoUrl: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100" width="800" height="1000"><path d="M18 20h44l-6 72H24z" fill="${color}"/><path d="M18 20h44l-1 12H19z" fill="#fff" opacity=".7"/></svg>`)}`,
}));

function items(dated: boolean): PlanItem[] {
  const cta = "Pesan sekarang";
  return [
    {
      id: uuid(410),
      title: dated ? "Pengumuman promo" : "Kenalan dengan rasanya",
      format: "feed",
      copy: dated
        ? { headline: "Diskon 20% semua kopi susu!", subline: "Cuma 3 hari", cta }
        : { headline: "Kopi susu buat nemenin senja", subline: "Mulai Rp25.000", cta },
      caption: "Yang ditunggu akhirnya datang. Ajak teman kamu ke Kopi Senja ☕",
      publishAt: dated ? at(3, 9) : null,
      product: products[0]!,
    },
    {
      id: uuid(411),
      title: "Menu andalan",
      format: "story",
      copy: { headline: dated ? "Es Kopi Susu Senja, sekarang Rp20.000" : "Manisnya pas", cta },
      caption: null,
      publishAt: dated ? at(4, 19) : null,
      product: products[0]!,
    },
    {
      id: uuid(412),
      title: "Banner toko",
      format: "banner",
      copy: { headline: dated ? "Diskon 20% kopi susu" : "Kopi susu khas Bogor" },
      caption: null,
      publishAt: null,
      product: null,
    },
    {
      id: uuid(413),
      title: "Gambar utama produk",
      format: "listing",
      copy: { headline: "Es Kopi Pandan", subline: "Wangi pandan asli" },
      caption: null,
      publishAt: null,
      product: products[1]!,
    },
  ];
}

const plan = (dated = true, planItems = items(dated)): Plan => ({
  name: dated ? "Promo kopi susu 20%" : "Kenalkan kopi susu",
  period: dated ? { start: isoDay(3), end: isoDay(5) } : null,
  summary: {
    audience: "Mahasiswa sekitar kampus",
    keyMessage: dated ? "Diskon 20% semua kopi susu, cuma 3 hari." : "Kopi susu untuk sore santai.",
    cta: "Pesan sekarang",
    tone: "Hangat, santai, pakai “kamu”",
    discountPercent: dated ? 20 : null,
    assumptions: ["Produk belum disebut, jadi saya pilih Es Kopi Susu Senja."],
  },
  items: planItems,
});

type Step = CampaignRunProgress["steps"][number];
type PlanStep = Pick<Step, "tool" | "status" | "result">;

const done = (tool: Step["tool"], result: Step["result"] = null): PlanStep => ({
  tool,
  status: "ok",
  result,
});
const planned = (reply: string | null = null) => [
  done("plan_campaign", { type: "plan", itemCount: 4, reply }),
  done("request_approval"),
];
/** The agent made a mistake and corrects it. */
const mistake: PlanStep = { tool: "plan_campaign", status: "error", result: null };
const read = [
  done("get_brand_kit", { type: "brand_kit", version: 2 }),
  done("get_products", { type: "products", count: products.length }),
];

/**
 * The run and the change requests of a campaign. `story` tells what happened, oldest first: a step,
 * or a note from the user. Everything is a second apart, so the times say the same.
 */
function progress(
  status: CampaignRunProgress["status"],
  story: (PlanStep | string)[],
  error: CampaignRunProgress["error"] = null,
) {
  const startedAt = Date.now() - 60_000;
  const timed = story.map((event, index) => ({
    event,
    createdAt: new Date(startedAt + (index + 1) * 1000),
  }));
  const steps = timed.flatMap(({ event, createdAt }) =>
    typeof event === "string" ? [] : [{ ...event, createdAt, durationMs: 900 }],
  );
  const createdAt = new Date(startedAt);
  const run: CampaignRunProgress = {
    id: uuid(402),
    kind: "campaign",
    status,
    error,
    steps: steps.map((step, index) => ({ ...step, seq: index + 1 })),
    createdAt,
  };
  const changeRequests = timed.flatMap(({ event, createdAt }) =>
    typeof event === "string" ? [{ note: event, createdAt }] : [],
  );
  return { run, changeRequests, createdAt };
}

const EVENING = "Story-nya pindah ke malam aja, jam 19.00.";

export function campaign(name: CampaignState): Campaign {
  const base = {
    id: CAMPAIGN_ID,
    goal: "Promo diskon 20% untuk semua kopi susu, 3 hari mulai akhir pekan",
    contentLanguage: "id" as const,
  };
  const review = (proposed: Plan) => ({
    ...base,
    ...progress("waiting_approval", [...read, ...planned()]),
    state: "plan_review" as const,
    plan: proposed,
    approvalId: PLAN_APPROVAL_ID,
    changesLeft: MAX_PLAN_CHANGES,
  });

  switch (name) {
    case "plan_making":
      return { ...base, ...progress("running", read), state: "planning", plan: null };
    case "plan_changing":
      return {
        ...base,
        ...progress("running", [...read, ...planned(), EVENING, mistake]),
        state: "planning",
        plan: plan(),
      };
    case "plan_ready":
      return review(plan());
    case "plan_no_dates":
      return { ...review(plan(false)), goal: "Kenalkan kopi susu kami ke pelanggan baru" };
    case "plan_no_changes_left":
      return {
        ...review(plan()),
        ...progress("waiting_approval", [
          ...read,
          mistake,
          ...planned(),
          EVENING,
          ...planned("“Menu andalan” saya pindahkan ke jam 19.00. Yang lain tetap."),
          "Judulnya lebih pendek.",
          mistake,
          ...planned("Judul di keempat postingan sudah saya pendekkan. Jadwalnya tetap."),
        ]),
        changesLeft: 0,
      };
    case "plan_empty":
      return review(plan(true, []));
    case "plan_paused":
      return {
        ...base,
        ...progress("paused", read, "provider_quota"),
        state: "paused",
        plan: null,
      };
    case "plan_failed":
      return {
        ...base,
        ...progress("failed", [...read, mistake], "unexpected"),
        state: "failed",
        plan: null,
      };
    case "plan_goal_declined":
      return {
        ...base,
        ...progress("failed", [done("decline_goal")], "goal_declined"),
        goal: "Kerjakan PR matematika saya",
        state: "failed",
        plan: null,
      };
    case "plan_approved":
      return {
        ...base,
        ...progress("done", [...read, ...planned()]),
        state: "plan_approved",
        plan: plan(),
      };
  }
}

/** What adding or saving an item answers. */
export function savedItem(changes: Partial<PlanItemInput>, id = uuid(419)): PlanItem {
  const known = items(true);
  const { productId, ...values } = changes;
  const current = known.find((item) => item.id === id) ?? known[0]!;
  return {
    ...current,
    ...values,
    id,
    ...(productId !== undefined && {
      product: products.find((product) => product.id === productId) ?? null,
    }),
  };
}
