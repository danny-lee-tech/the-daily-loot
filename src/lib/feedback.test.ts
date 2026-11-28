import { describe, expect, it } from "vitest";
import {
  applyVote,
  createEmptyCounts,
  feedbackKvKey,
  feedbackStorageKey,
  isFeedbackReaction,
  isValidFeedbackSlug,
} from "./feedback";

describe("feedback helpers", () => {
  it("creates zeroed counts", () => {
    expect(createEmptyCounts()).toEqual({
      interesting: 0,
      worked: 0,
      didnt_work: 0,
    });
  });

  it("validates reaction ids", () => {
    expect(isFeedbackReaction("worked")).toBe(true);
    expect(isFeedbackReaction("nope")).toBe(false);
  });

  it("validates post slugs", () => {
    expect(isValidFeedbackSlug("slickdeals")).toBe(true);
    expect(isValidFeedbackSlug("monarch-money")).toBe(true);
    expect(isValidFeedbackSlug("../etc/passwd")).toBe(false);
    expect(isValidFeedbackSlug("")).toBe(false);
  });

  it("builds storage keys", () => {
    expect(feedbackKvKey("savings")).toBe("feedback:savings");
    expect(feedbackStorageKey("savings")).toBe("feedback-vote:savings");
  });

  it("increments a first vote", () => {
    expect(applyVote(createEmptyCounts(), "interesting", null)).toEqual({
      interesting: 1,
      worked: 0,
      didnt_work: 0,
    });
  });

  it("clears a vote when the same reaction is selected again", () => {
    const counts = applyVote(createEmptyCounts(), "worked", null);
    expect(applyVote(counts, "worked", "worked")).toEqual({
      interesting: 0,
      worked: 0,
      didnt_work: 0,
    });
  });

  it("moves a vote between reactions", () => {
    const counts = applyVote(createEmptyCounts(), "interesting", null);
    expect(applyVote(counts, "didnt_work", "interesting")).toEqual({
      interesting: 0,
      worked: 0,
      didnt_work: 1,
    });
  });

  it("clears a vote when next is null", () => {
    const counts = applyVote(createEmptyCounts(), "worked", null);
    expect(applyVote(counts, null, "worked")).toEqual({
      interesting: 0,
      worked: 0,
      didnt_work: 0,
    });
  });
});
