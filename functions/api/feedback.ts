/// <reference types="@cloudflare/workers-types" />

import {
  applyVote,
  createEmptyCounts,
  feedbackKvKey,
  isFeedbackReaction,
  isValidFeedbackSlug,
  type FeedbackCounts,
  type FeedbackReaction,
} from "../../src/lib/feedback";

/**
 * Cloudflare bindings expected by the feedback Pages Function.
 *
 * Create the KV namespace with Wrangler and declare the `FEEDBACK` binding in
 * `wrangler.toml`. See `docs/post-feedback.md`.
 */
type FeedbackEnv = {
  FEEDBACK: KVNamespace;
};

/**
 * JSON body accepted by `POST /api/feedback`.
 */
type FeedbackVoteBody = {
  /** Post slug whose counters should change. */
  slug?: unknown;
  /** Reaction the reader is selecting; omit or null to clear. */
  reaction?: unknown;
  /** Reaction previously stored for this browser, if any. */
  previous?: unknown;
};

/**
 * Parses and normalizes stored KV JSON into feedback counts.
 *
 * @param value - Raw KV string, or `null` when the key is missing.
 * @returns Sanitized counts with every reaction present.
 */
function parseCounts(value: string | null): FeedbackCounts {
  const empty = createEmptyCounts();
  if (!value) {
    return empty;
  }

  try {
    const parsed = JSON.parse(value) as Partial<FeedbackCounts>;
    return {
      interesting: Math.max(0, Number(parsed.interesting) || 0),
      worked: Math.max(0, Number(parsed.worked) || 0),
      didnt_work: Math.max(0, Number(parsed.didnt_work) || 0),
    };
  } catch {
    return empty;
  }
}

/**
 * Reads feedback counts for a post from KV.
 *
 * @param env - Pages Function environment containing the KV binding.
 * @param slug - Validated post slug.
 * @returns Current counts for the slug.
 */
async function readCounts(
  env: FeedbackEnv,
  slug: string,
): Promise<FeedbackCounts> {
  const value = await env.FEEDBACK.get(feedbackKvKey(slug));
  return parseCounts(value);
}

/**
 * Persists feedback counts for a post to KV.
 *
 * @param env - Pages Function environment containing the KV binding.
 * @param slug - Validated post slug.
 * @param counts - Updated totals to store.
 */
async function writeCounts(
  env: FeedbackEnv,
  slug: string,
  counts: FeedbackCounts,
): Promise<void> {
  await env.FEEDBACK.put(feedbackKvKey(slug), JSON.stringify(counts));
}

/**
 * Builds a JSON response with standard cache headers for count reads.
 *
 * @param body - Response payload.
 * @param status - HTTP status code.
 * @param cacheSeconds - Optional `Cache-Control` max-age for GET responses.
 * @returns JSON {@link Response}.
 */
function jsonResponse(
  body: unknown,
  status = 200,
  cacheSeconds?: number,
): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
  });

  if (typeof cacheSeconds === "number") {
    headers.set(
      "Cache-Control",
      `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}`,
    );
  } else {
    headers.set("Cache-Control", "no-store");
  }

  return new Response(JSON.stringify(body), { status, headers });
}

/**
 * Returns whether the request appears to come from this site.
 *
 * @param request - Incoming Pages Function request.
 * @returns True when Origin/Referer match the request host, or neither is set.
 */
function isSameOriginRequest(request: Request): boolean {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  if (origin) {
    try {
      return new URL(origin).host === url.host;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("Referer");
  if (referer) {
    try {
      return new URL(referer).host === url.host;
    } catch {
      return false;
    }
  }

  // Same-origin fetches from some browsers omit Origin on GET; POST should
  // normally include one. Allow missing headers only for non-mutating calls.
  return request.method === "GET" || request.method === "HEAD";
}

/**
 * Serves current feedback counts for a post.
 *
 * `GET /api/feedback?slug=<slug>`
 *
 * @param context - Pages Function request context.
 * @returns JSON counts for the requested slug.
 */
export const onRequestGet: PagesFunction<FeedbackEnv> = async (context) => {
  const slug = new URL(context.request.url).searchParams.get("slug");

  if (!isValidFeedbackSlug(slug)) {
    return jsonResponse({ error: "Invalid slug" }, 400);
  }

  if (!context.env.FEEDBACK) {
    return jsonResponse(
      { error: "Feedback storage is not configured" },
      503,
    );
  }

  const counts = await readCounts(context.env, slug);
  return jsonResponse(counts, 200, 60);
};

/**
 * Applies a feedback vote for a post and returns the updated counts.
 *
 * `POST /api/feedback` with JSON `{ slug, reaction, previous? }`.
 * Sending the same `reaction` as `previous` clears that vote.
 *
 * @param context - Pages Function request context.
 * @returns Updated JSON counts after the vote transition.
 */
export const onRequestPost: PagesFunction<FeedbackEnv> = async (context) => {
  if (!isSameOriginRequest(context.request)) {
    return jsonResponse({ error: "Forbidden" }, 403);
  }

  if (!context.env.FEEDBACK) {
    return jsonResponse(
      { error: "Feedback storage is not configured" },
      503,
    );
  }

  let body: FeedbackVoteBody;
  try {
    body = (await context.request.json()) as FeedbackVoteBody;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  if (!isValidFeedbackSlug(body.slug)) {
    return jsonResponse({ error: "Invalid slug" }, 400);
  }

  const next: FeedbackReaction | null =
    body.reaction == null || body.reaction === ""
      ? null
      : isFeedbackReaction(body.reaction)
        ? body.reaction
        : null;

  if (body.reaction != null && body.reaction !== "" && next === null) {
    return jsonResponse({ error: "Invalid reaction" }, 400);
  }

  const previous: FeedbackReaction | null =
    body.previous == null || body.previous === ""
      ? null
      : isFeedbackReaction(body.previous)
        ? body.previous
        : null;

  if (body.previous != null && body.previous !== "" && previous === null) {
    return jsonResponse({ error: "Invalid previous reaction" }, 400);
  }

  const current = await readCounts(context.env, body.slug);
  const updated = applyVote(current, next, previous);
  await writeCounts(context.env, body.slug, updated);

  return jsonResponse(updated);
};
