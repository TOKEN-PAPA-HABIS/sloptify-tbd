import { APICallError, RetryError } from "ai";

/** The provider's own answer, without the retries the AI SDK wraps around it. */
function apiError(error: unknown) {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  return APICallError.isInstance(cause) ? cause : undefined;
}

/**
 * True when the provider refused the call for quota or credit, which makes a **Paused run**.
 *
 * Anthropic answers 402 for billing problems and 429 for rate limits and the monthly cap. For a
 * spend limit we set ourselves, or an empty credit balance, it answers a plain 400 that only the
 * message tells apart. If that wording changes, the run fails instead of pausing.
 */
export function isQuotaError(error: unknown) {
  const cause = apiError(error);
  if (!cause) return false;
  if (cause.statusCode === 402 || cause.statusCode === 429) return true;
  return (
    cause.statusCode === 400 && /credit balance is too low|API usage limits/i.test(cause.message)
  );
}

/** For the logs. Leaves out the request, which holds the whole conversation. */
export function describeError(error: unknown) {
  const cause = apiError(error);
  if (cause) return `${cause.statusCode ?? "no response"}: ${cause.message}`;
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}
