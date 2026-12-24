import type { Palette } from "@visora/db/values/brand";
import { drawPlaceholder } from "@visora/imaging/placeholder";
import { APICallError } from "ai";
import { z } from "zod";

export type ImageConfig = {
  IMAGE_PROVIDER: "stub" | "cloudflare";
  /** The provider's own name for the model. `stub` ignores it. */
  IMAGE_MODEL: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
};

export type ImageRequest = {
  prompt: string;
  width: number;
  height: number;
  /** Already described in `prompt`; for `stub`, which cannot read. */
  palette: Palette;
  signal: AbortSignal;
};

/** Makes one picture from text (ADR 0004). */
export type ImageProvider = {
  name: string;
  model: string;
  /**
   * The bytes of an image file. Its size may differ a little from the request.
   * Throws an `APICallError` when the provider refuses, so that `isQuotaError` recognises a quota.
   */
  generate(request: ImageRequest): Promise<Uint8Array>;
};

/** To add a provider, write its adapter here and add its name to apps/worker/.env.schema. */
export function createImageProvider(env: ImageConfig): ImageProvider {
  return env.IMAGE_PROVIDER === "stub" ? stub : createCloudflare(env);
}

const stub: ImageProvider = {
  name: "stub",
  model: "gradient",
  generate: ({ width, height, palette }) =>
    drawPlaceholder({
      width,
      height,
      colors: {
        main: palette.mainBackground.hex,
        second: palette.secondaryBackground.hex,
        accent: palette.accent.hex,
      },
    }),
};

const ATTEMPTS = 3;
const ATTEMPT_TIMEOUT_MS = 60_000;

const cloudflareAnswer = z.object({
  result: z.object({ image: z.base64() }).nullish(),
  errors: z.array(z.object({ code: z.number(), message: z.string() })).default([]),
});
/** Both come with status 429, but only the first one lasts until the next day. */
const ALLOWANCE_USED_UP = 3036;
const OUT_OF_CAPACITY = 3040;

type CloudflareOptions = { fetch?: (request: Request) => Promise<Response>; retryDelayMs?: number };

/** The FLUX.2 models on Workers AI. They take a form; older models there take JSON. */
export function createCloudflare(
  { IMAGE_MODEL, CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN }: ImageConfig,
  { fetch: send = fetch, retryDelayMs = 1500 }: CloudflareOptions = {},
): ImageProvider {
  async function attempt({ prompt, width, height, signal }: ImageRequest) {
    const body = new FormData();
    body.set("prompt", prompt);
    body.set("width", String(width));
    body.set("height", String(height));

    const refusal = (message: string, statusCode?: number, isRetryable = true, cause?: unknown) =>
      new APICallError({
        message,
        statusCode,
        isRetryable,
        cause,
        url: "https://api.cloudflare.com",
        requestBodyValues: {},
      });

    let response: Response;
    let text: string;
    try {
      response = await send(
        new Request(
          `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/black-forest-labs/${IMAGE_MODEL}`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}` },
            body,
            signal: AbortSignal.any([signal, AbortSignal.timeout(ATTEMPT_TIMEOUT_MS)]),
          },
        ),
      );
      text = await response.text();
    } catch (error) {
      signal.throwIfAborted();
      throw refusal("The image provider did not answer", undefined, true, error);
    }

    const answer = parseAnswer(text);
    if (response.ok && answer?.result) return Buffer.from(answer.result.image, "base64");

    const problem = answer?.errors[0];
    const { status } = response;
    const retryable =
      status === 429
        ? problem?.code === OUT_OF_CAPACITY
        : status === 408 || status >= 500 || response.ok;
    const reason =
      problem?.code === ALLOWANCE_USED_UP
        ? "The free daily allowance is used up"
        : (problem?.message ?? "The image provider gave no reason");
    throw refusal(reason, status, retryable);
  }

  return {
    name: "cloudflare",
    model: IMAGE_MODEL,
    async generate(request) {
      if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN) {
        throw new Error("CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN are not set");
      }
      for (let tries = 1; ; tries++) {
        try {
          return await attempt(request);
        } catch (error) {
          const again = APICallError.isInstance(error) && error.isRetryable && tries < ATTEMPTS;
          if (!again) throw error;
          await Bun.sleep(retryDelayMs * tries);
          request.signal.throwIfAborted();
        }
      }
    },
  };
}

function parseAnswer(text: string) {
  try {
    return cloudflareAnswer.safeParse(JSON.parse(text)).data;
  } catch {
    return undefined; // An error page from a server in between.
  }
}
