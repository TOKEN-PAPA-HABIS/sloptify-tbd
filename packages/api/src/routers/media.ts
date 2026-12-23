import { z } from "zod";

import { mediaKindSchema } from "../contracts/brand";
import { pickErrors } from "../contracts/errors";
import {
  MAX_PAST_POSTS,
  MAX_UPLOAD_BYTES,
  mediaFileSchema,
  uploadRequestSchema,
  uploadTargetSchema,
  uploadTypes,
} from "../contracts/media";
import { protectedProcedure } from "../index";
import * as placeholder from "../placeholder";

/** Placeholder data until #20. */
export const mediaRouter = {
  /** Step 1 of an upload: where the browser sends the file. */
  requestUpload: protectedProcedure
    .errors(pickErrors("BRAND_REQUIRED", "FILE_TOO_BIG", "UNSUPPORTED_FILE", "TOO_MANY_PAST_POSTS"))
    .input(uploadRequestSchema)
    .output(uploadTargetSchema)
    .handler(async ({ input, context, errors }) => {
      const { state } = await placeholder.brandKitState(context);
      if (state === "profile") throw errors.BRAND_REQUIRED();
      if (input.sizeBytes > MAX_UPLOAD_BYTES) throw errors.FILE_TOO_BIG();
      if (!uploadTypes[input.kind].includes(input.mime)) throw errors.UNSUPPORTED_FILE();
      if (input.kind === "past_post") {
        const posts = await placeholder.files(context, "past_post");
        if (posts.length >= MAX_PAST_POSTS) throw errors.TOO_MANY_PAST_POSTS();
      }
      return {
        uploadId: `${input.kind}:${crypto.randomUUID()}`,
        url: "/api/placeholder-upload",
        method: "PUT",
        headers: { "content-type": input.mime },
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      };
    }),

  /**
   * Step 2: checks the uploaded file and adds it to **Media**. A new `logo` replaces the old one.
   * Calling it again for the same upload returns the same file.
   */
  completeUpload: protectedProcedure
    .errors(
      pickErrors("UPLOAD_NOT_FOUND", "FILE_TOO_BIG", "UNSUPPORTED_FILE", "TOO_MANY_PAST_POSTS"),
    )
    .input(z.object({ uploadId: z.string().max(200) }))
    .output(mediaFileSchema)
    .handler(({ input, errors }) => {
      if (!/^(logo|logo_variant|past_post):[0-9a-f-]{36}$/.test(input.uploadId)) {
        throw errors.UPLOAD_NOT_FOUND();
      }
      return placeholder.uploadedFile(input.uploadId);
    }),

  /** The brand's files of one kind, oldest first. */
  list: protectedProcedure
    .input(z.object({ kind: mediaKindSchema }))
    .output(z.array(mediaFileSchema))
    .handler(({ input, context }) => placeholder.files(context, input.kind)),

  remove: protectedProcedure
    .errors(pickErrors("MEDIA_NOT_FOUND", "MEDIA_IN_USE"))
    .input(z.object({ mediaId: z.uuid() }))
    .output(z.void())
    .handler(() => {}),
};
