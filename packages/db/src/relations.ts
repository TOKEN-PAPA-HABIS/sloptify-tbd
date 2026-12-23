import { defineRelations } from "drizzle-orm";

import * as schema from "./schema";

const domainRelations = defineRelations(schema, (r) => ({
  brand: {
    owner: r.one.user({ from: r.brand.ownerUserId, to: r.user.id, optional: false }),
    kits: r.many.brandKit(),
    media: r.many.media(),
    products: r.many.product(),
    campaigns: r.many.campaign(),
    agentRuns: r.many.agentRun(),
  },
  brandKit: {
    brand: r.one.brand({ from: r.brandKit.brandId, to: r.brand.id, optional: false }),
    logoOnDark: r.one.media({ from: r.brandKit.logoOnDarkMediaId, to: r.media.id }),
    logoOnLight: r.one.media({ from: r.brandKit.logoOnLightMediaId, to: r.media.id }),
    campaigns: r.many.campaign(),
    approvals: r.many.approval(),
  },
  media: {
    brand: r.one.brand({ from: r.media.brandId, to: r.brand.id, optional: false }),
    product: r.one.product({ from: r.media.id, to: r.product.photoMediaId }),
    assetVersion: r.one.assetVersion({ from: r.media.id, to: r.assetVersion.renderMediaId }),
  },
  product: {
    brand: r.one.brand({ from: r.product.brandId, to: r.brand.id, optional: false }),
    photo: r.one.media({ from: r.product.photoMediaId, to: r.media.id, optional: false }),
    assets: r.many.asset(),
  },
  campaign: {
    brand: r.one.brand({ from: r.campaign.brandId, to: r.brand.id, optional: false }),
    brandKit: r.one.brandKit({
      from: r.campaign.brandKitId,
      to: r.brandKit.id,
      optional: false,
    }),
    assets: r.many.asset(),
    planApprovals: r.many.approval(),
    agentRuns: r.many.agentRun(),
    exports: r.many.campaignExport(),
  },
  asset: {
    campaign: r.one.campaign({ from: r.asset.campaignId, to: r.campaign.id, optional: false }),
    product: r.one.product({ from: r.asset.productId, to: r.product.id }),
    currentVersion: r.one.assetVersion({
      from: r.asset.currentVersionId,
      to: r.assetVersion.id,
      alias: "currentVersion",
    }),
    versions: r.many.assetVersion({
      from: r.asset.id,
      to: r.assetVersion.assetId,
      alias: "versions",
    }),
    scheduledPost: r.one.scheduledPost({ from: r.asset.id, to: r.scheduledPost.assetId }),
    revisionRuns: r.many.agentRun(),
  },
  assetVersion: {
    asset: r.one.asset({
      from: r.assetVersion.assetId,
      to: r.asset.id,
      optional: false,
      alias: "versions",
    }),
    render: r.one.media({ from: r.assetVersion.renderMediaId, to: r.media.id }),
    approvals: r.many.approval(),
    exports: r.many.campaignExport({
      from: r.assetVersion.id.through(r.exportItem.assetVersionId),
      to: r.campaignExport.id.through(r.exportItem.exportId),
      alias: "exportedVersions",
    }),
  },
  agentRun: {
    brand: r.one.brand({ from: r.agentRun.brandId, to: r.brand.id, optional: false }),
    campaign: r.one.campaign({ from: r.agentRun.campaignId, to: r.campaign.id }),
    asset: r.one.asset({ from: r.agentRun.assetId, to: r.asset.id }),
    steps: r.many.agentStep(),
    approvals: r.many.approval(),
  },
  agentStep: {
    run: r.one.agentRun({ from: r.agentStep.runId, to: r.agentRun.id, optional: false }),
  },
  approval: {
    brandKit: r.one.brandKit({ from: r.approval.brandKitId, to: r.brandKit.id }),
    campaign: r.one.campaign({ from: r.approval.campaignId, to: r.campaign.id }),
    assetVersion: r.one.assetVersion({
      from: r.approval.assetVersionId,
      to: r.assetVersion.id,
    }),
    agentRun: r.one.agentRun({ from: r.approval.agentRunId, to: r.agentRun.id }),
    decider: r.one.user({ from: r.approval.decidedBy, to: r.user.id }),
  },
  scheduledPost: {
    asset: r.one.asset({ from: r.scheduledPost.assetId, to: r.asset.id, optional: false }),
  },
  campaignExport: {
    campaign: r.one.campaign({
      from: r.campaignExport.campaignId,
      to: r.campaign.id,
      optional: false,
    }),
    assetVersions: r.many.assetVersion({
      from: r.campaignExport.id.through(r.exportItem.exportId),
      to: r.assetVersion.id.through(r.exportItem.assetVersionId),
      alias: "exportedVersions",
    }),
  },
}));

export const relations = {
  ...domainRelations,
  ...schema.authRelations,
};
