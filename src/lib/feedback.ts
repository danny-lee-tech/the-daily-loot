/**
 * Shared feedback reaction identifiers used by the post UI and Pages Function.
 */
export const FEEDBACK_REACTIONS = [
  "interesting",
  "worked",
  "didnt_work",
] as const;

/**
 * A single emoji reaction a reader can cast on a post.
 */
export type FeedbackReaction = (typeof FEEDBACK_REACTIONS)[number];

/**
 * Aggregate vote totals for one post slug.
 */
export type FeedbackCounts = Record<FeedbackReaction, number>;

/**
 * Display metadata for each reaction button.
 */
export type FeedbackReactionOption = {
  /** Stable reaction id persisted in KV and localStorage. */
  id: FeedbackReaction;
  /** Emoji shown on the button. */
  emoji: string;
  /** Human-readable label used for tooltips and accessible names. */
  label: string;
};

/**
 * Ordered reaction options rendered at the end of each post.
 */
export const FEEDBACK_OPTIONS: readonly FeedbackReactionOption[] = [
  { id: "interesting", emoji: "💡", label: "Interesting" },
  { id: "worked", emoji: "✅", label: "Worked for me" },
  { id: "didnt_work", emoji: "😕", label: "Didn't work for me" },
] as const;

/**
 * Creates a zeroed counts object for a post with no votes yet.
 *
 * @returns Fresh feedback counts with every reaction at zero.
 */
export function createEmptyCounts(): FeedbackCounts {
  return {
    interesting: 0,
    worked: 0,
    didnt_work: 0,
  };
}

/**
 * Type guard confirming a value is a known feedback reaction.
 *
 * @param value - Candidate reaction id from request bodies or storage.
 * @returns True when the value is a supported {@link FeedbackReaction}.
 */
export function isFeedbackReaction(value: unknown): value is FeedbackReaction {
  return (
    typeof value === "string" &&
    (FEEDBACK_REACTIONS as readonly string[]).includes(value)
  );
}

/**
 * Applies a vote change to feedback counts.
 *
 * Passing the same reaction for `next` and `previous` clears that vote.
 * Switching reactions decrements the previous choice and increments the next.
 *
 * @param counts - Current totals for the post.
 * @param next - Reaction the reader is selecting, or `null` to clear.
 * @param previous - Reaction the reader already had selected, if any.
 * @returns Updated counts after the vote transition.
 */
export function applyVote(
  counts: FeedbackCounts,
  next: FeedbackReaction | null,
  previous: FeedbackReaction | null,
): FeedbackCounts {
  const updated: FeedbackCounts = { ...counts };

  if (previous && previous === next) {
    updated[previous] = Math.max(0, updated[previous] - 1);
    return updated;
  }

  if (previous) {
    updated[previous] = Math.max(0, updated[previous] - 1);
  }

  if (next) {
    updated[next] += 1;
  }

  return updated;
}

/**
 * Builds the KV key used to store counts for a post slug.
 *
 * @param slug - Content collection slug for the post.
 * @returns Namespaced KV key for that post's feedback totals.
 */
export function feedbackKvKey(slug: string): string {
  return `feedback:${slug}`;
}

/**
 * Builds the localStorage key used to remember the reader's vote.
 *
 * @param slug - Content collection slug for the post.
 * @returns Browser storage key for the reader's selected reaction.
 */
export function feedbackStorageKey(slug: string): string {
  return `feedback-vote:${slug}`;
}

/**
 * Validates a post slug before reading or writing feedback.
 *
 * @param slug - Candidate slug from the query string or request body.
 * @returns True when the slug is a non-empty URL-safe identifier.
 */
export function isValidFeedbackSlug(slug: unknown): slug is string {
  return typeof slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug);
}
