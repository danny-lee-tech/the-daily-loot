import { useState } from "react";

/**
 * One pre-resolved gallery slide (main + thumbnail URLs from Astro `getImage`).
 */
export type GalleryImage = {
  /** Optimized main image URL. */
  src: string;
  /** Optimized thumbnail URL. */
  thumbSrc: string;
  /** Accessible description for the main image. */
  alt: string;
  /** Intrinsic width of the main image. */
  width: number;
  /** Intrinsic height of the main image. */
  height: number;
};

/**
 * Props for the click-to-swap image gallery.
 */
export type ImageThumbGalleryProps = {
  /** Slides shown in the gallery; the first item is selected by default. */
  images: GalleryImage[];
  /** Accessible name for the gallery region. */
  label?: string;
  /**
   * Fixed CSS height in pixels for every main image.
   * Width follows each slide's natural aspect ratio.
   */
  frameHeight?: number;
};

/**
 * Main image with a row of thumbnails; clicking a thumb swaps the large view.
 *
 * @param props - Gallery slides, optional region label, and fixed frame height.
 * @returns Interactive thumbnail gallery, or `null` when `images` is empty.
 */
export default function ImageThumbGallery({
  images,
  label = "Image gallery",
  frameHeight = 360,
}: ImageThumbGalleryProps) {
  const [index, setIndex] = useState(0);
  const current = images[index];

  if (!current) {
    return null;
  }

  return (
    <div className="not-prose my-4" role="region" aria-label={label}>
      <img
        src={current.src}
        alt={current.alt}
        width={current.width}
        height={current.height}
        className="max-w-full rounded-lg shadow-sm"
        style={{ height: frameHeight, width: "auto" }}
      />
      <ul className="mt-3 flex flex-wrap justify-start gap-2" role="list">
        {images.map((image, i) => {
          const selected = i === index;

          return (
            <li key={`${image.thumbSrc}-${i}`}>
              <button
                type="button"
                aria-label={`Show image ${i + 1}`}
                aria-pressed={selected}
                onClick={() => {
                  setIndex(i);
                }}
                className={[
                  "block overflow-hidden rounded-field border p-0.5 transition",
                  "border-base-300 bg-base-100 hover:border-loot-forest",
                  selected
                    ? "border-loot-forest ring-1 ring-loot-forest/40"
                    : "",
                ].join(" ")}
              >
                <img
                  src={image.thumbSrc}
                  alt=""
                  width={72}
                  height={72}
                  className="h-[72px] w-[72px] object-cover"
                  decoding="async"
                />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
