/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PostFeedback from "./PostFeedback";

describe("PostFeedback", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/api/feedback") && (!init || init.method === "GET")) {
          return new Response(
            JSON.stringify({ interesting: 2, worked: 0, didnt_work: 1 }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }

        const body = JSON.parse(String(init?.body ?? "{}")) as {
          reaction: string | null;
        };

        return new Response(
          JSON.stringify({
            interesting: body.reaction === "interesting" ? 3 : 2,
            worked: body.reaction === "worked" ? 1 : 0,
            didnt_work: body.reaction === "didnt_work" ? 2 : 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("loads counts and hides zeros", async () => {
    render(<PostFeedback slug="slickdeals" />);

    expect(await screen.findByLabelText("Interesting")).toHaveTextContent("2");
    expect(screen.getByLabelText("Didn't work for me")).toHaveTextContent("1");
    expect(screen.getByLabelText("Worked for me").textContent).not.toMatch(/[1-9]/);
  });

  it("casts a vote and remembers it locally", async () => {
    const user = userEvent.setup();
    render(<PostFeedback slug="slickdeals" />);

    const worked = await screen.findByLabelText("Worked for me");
    await user.click(worked);

    await waitFor(() => {
      expect(worked).toHaveAttribute("aria-pressed", "true");
      expect(localStorage.getItem("feedback-vote:slickdeals")).toBe("worked");
    });
  });
});
