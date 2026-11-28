import { useEffect, useState } from "react";
import {
  FEEDBACK_OPTIONS,
  createEmptyCounts,
  feedbackStorageKey,
  isFeedbackReaction,
  type FeedbackCounts,
  type FeedbackReaction,
} from "../lib/feedback";

/**
 * Props for the end-of-post emoji feedback control.
 */
export type PostFeedbackProps = {
  /** Content collection slug identifying the post. */
  slug: string;
};

/**
 * Reads the reader's stored reaction for a post from `localStorage`.
 *
 * @param slug - Post slug whose vote should be loaded.
 * @returns Stored reaction, or `null` when none exists.
 */
function readStoredVote(slug: string): FeedbackReaction | null {
  try {
    const value = localStorage.getItem(feedbackStorageKey(slug));
    return isFeedbackReaction(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Persists or clears the reader's reaction for a post in `localStorage`.
 *
 * @param slug - Post slug whose vote should be saved.
 * @param reaction - Reaction to store, or `null` to clear.
 */
function writeStoredVote(
  slug: string,
  reaction: FeedbackReaction | null,
): void {
  try {
    const key = feedbackStorageKey(slug);
    if (reaction) {
      localStorage.setItem(key, reaction);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage failures (private mode, quota, etc.).
  }
}

/**
 * End-of-post feedback row with three emoji reactions backed by `/api/feedback`.
 *
 * Counts load when the control mounts (`client:visible` on the Astro island).
 * Labels appear as native tooltips; the selected vote is remembered per browser.
 *
 * @param props - Component props.
 * @returns Feedback controls for the given post slug.
 */
export default function PostFeedback({ slug }: PostFeedbackProps) {
  const [counts, setCounts] = useState<FeedbackCounts>(createEmptyCounts);
  const [selected, setSelected] = useState<FeedbackReaction | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;

    /**
     * Loads aggregate counts and the browser's remembered vote for this slug.
     */
    async function loadCounts(): Promise<void> {
      try {
        const response = await fetch(
          `/api/feedback?slug=${encodeURIComponent(slug)}`,
          { cache: "no-store" },
        );
        if (!response.ok) {
          throw new Error(`Failed to load feedback (${response.status})`);
        }
        const data = (await response.json()) as FeedbackCounts;
        if (cancelled) {
          return;
        }
        setCounts({
          interesting: Number(data.interesting) || 0,
          worked: Number(data.worked) || 0,
          didnt_work: Number(data.didnt_work) || 0,
        });
        setSelected(readStoredVote(slug));
        setStatus("ready");
      } catch {
        if (!cancelled) {
          setStatus("error");
        }
      }
    }

    void loadCounts();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  /**
   * Casts, switches, or clears a reaction for the current post.
   *
   * @param reaction - Reaction the reader clicked.
   */
  async function handleVote(reaction: FeedbackReaction): Promise<void> {
    if (pending || status !== "ready") {
      return;
    }

    const previous = selected;
    const next = previous === reaction ? null : reaction;

    setPending(true);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          reaction: next,
          previous,
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to save feedback (${response.status})`);
      }

      const data = (await response.json()) as FeedbackCounts;
      setCounts({
        interesting: Number(data.interesting) || 0,
        worked: Number(data.worked) || 0,
        didnt_work: Number(data.didnt_work) || 0,
      });
      setSelected(next);
      writeStoredVote(slug, next);
      setStatus("ready");
    } catch {
      setStatus("error");
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      className="mx-auto mt-10 max-w-4xl px-2 text-center"
      aria-label="Post feedback"
    >
      <p className="font-display text-lg font-semibold text-loot-ink">
        Was this useful?
      </p>
      <div className="mt-4 flex items-center justify-center gap-3">
        {FEEDBACK_OPTIONS.map((option) => {
          const count = counts[option.id];
          const isSelected = selected === option.id;

          return (
            <button
              key={option.id}
              type="button"
              title={option.label}
              aria-label={option.label}
              aria-pressed={isSelected}
              disabled={pending || status === "loading"}
              onClick={() => {
                void handleVote(option.id);
              }}
              className={[
                "inline-flex min-w-16 flex-col items-center gap-1 rounded-field border px-3 py-2 transition",
                "border-base-300 bg-base-100 text-loot-ink",
                "hover:border-loot-forest hover:bg-loot-mint",
                "disabled:cursor-not-allowed disabled:opacity-60",
                isSelected
                  ? "border-loot-forest bg-loot-mint ring-1 ring-loot-forest/30"
                  : "",
              ].join(" ")}
            >
              <span className="text-2xl leading-none" aria-hidden="true">
                {option.emoji}
              </span>
              {count > 0 ? (
                <span className="text-xs font-semibold tabular-nums text-loot-forest">
                  {count}
                </span>
              ) : (
                <span className="text-xs font-semibold text-transparent select-none">
                  0
                </span>
              )}
            </button>
          );
        })}
      </div>
      {status === "error" ? (
        <p className="mt-3 text-sm text-error" role="status">
          Feedback is unavailable right now.
        </p>
      ) : null}
    </section>
  );
}
