/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import ImageThumbGallery, { type GalleryImage } from "./ImageThumbGallery";

const images: GalleryImage[] = [
  {
    src: "/main-a.jpg",
    thumbSrc: "/thumb-a.jpg",
    alt: "Battle Pass banner",
    width: 600,
    height: 300,
  },
  {
    src: "/main-b.jpg",
    thumbSrc: "/thumb-b.jpg",
    alt: "Season rules",
    width: 600,
    height: 225,
  },
  {
    src: "/main-c.jpg",
    thumbSrc: "/thumb-c.jpg",
    alt: "Battle Pass board",
    width: 600,
    height: 420,
  },
];

describe("ImageThumbGallery", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows the first image by default and swaps on thumbnail click", async () => {
    const user = userEvent.setup();
    render(<ImageThumbGallery images={images} label="Hard Mode screenshots" />);

    expect(screen.getByRole("region", { name: "Hard Mode screenshots" })).toBeTruthy();
    expect(screen.getByAltText("Battle Pass banner")).toHaveAttribute(
      "src",
      "/main-a.jpg",
    );
    expect(screen.getByAltText("Battle Pass banner")).toHaveStyle({
      height: "360px",
      width: "auto",
    });

    await user.click(screen.getByRole("button", { name: "Show image 3" }));

    expect(screen.getByAltText("Battle Pass board")).toHaveAttribute(
      "src",
      "/main-c.jpg",
    );
    expect(
      screen.getByRole("button", { name: "Show image 3" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("renders nothing when there are no images", () => {
    const { container } = render(<ImageThumbGallery images={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
