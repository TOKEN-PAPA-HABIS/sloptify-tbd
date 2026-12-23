import type { Session } from "@visora/auth";
import type { Database } from "@visora/db";
import { brand } from "@visora/db/schema/brand";

import { brandProfileSchema, brandSchema } from "../contracts/brand";
import { protectedProcedure } from "../index";

/** The signed-in user's **Brand**. Every onboarding query starts here, so nobody reaches another's. */
export function findBrand({ db, session }: { db: Database; session: Session }) {
  return db.query.brand.findFirst({ where: { ownerUserId: session.user.id } });
}

export const brandRouter = {
  /** The caller's **Brand**, or null before onboarding step 1. */
  get: protectedProcedure
    .output(brandSchema.nullable())
    .handler(async ({ context }) => (await findBrand(context)) ?? null),

  /** Creates the caller's **Brand**, or updates its profile. */
  save: protectedProcedure
    .input(brandProfileSchema)
    .output(brandSchema)
    .handler(async ({ input, context }) => {
      const [saved] = await context.db
        .insert(brand)
        .values({ ...input, ownerUserId: context.session.user.id })
        .onConflictDoUpdate({ target: brand.ownerUserId, set: input })
        .returning();
      return saved!;
    }),
};
