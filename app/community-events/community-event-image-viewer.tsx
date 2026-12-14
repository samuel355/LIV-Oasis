"use client";

import { useEffect, useState } from "react";

type ViewerImage = { id: string; url: string; alt?: string };

export default function CommunityEventImageViewer({
  images,
}: {
  images: ViewerImage[];
}) {
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    if (selected === null) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setSelected(null);
      if (event.key === "ArrowLeft")
        setSelected((current) =>
          current === null
            ? null
            : (current - 1 + images.length) % images.length,
        );
      if (event.key === "ArrowRight")
        setSelected((current) =>
          current === null ? null : (current + 1) % images.length,
        );
    }
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [images.length, selected]);

  if (!images.length) return null;

  return (
    <>
      <div className="article-image-viewer-grid">
        {images.map((image, index) => (
          <button
            type="button"
            className={
              index === 0
                ? "article-image-viewer-hero"
                : "article-image-viewer-thumb"
            }
            onClick={() => setSelected(index)}
            key={image.id}
            aria-label={`View image ${index + 1}`}
          >
            <img src={image.url} alt={image.alt || ""} />
          </button>
        ))}
      </div>
      {selected !== null && (
        <div
          className="image-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Blog image viewer"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelected(null);
          }}
        >
          <button
            type="button"
            className="image-lightbox-close"
            onClick={() => setSelected(null)}
            aria-label="Close image viewer"
          >
            ×
          </button>
          <button
            type="button"
            className="image-lightbox-nav image-lightbox-prev"
            onClick={() =>
              setSelected((selected - 1 + images.length) % images.length)
            }
            aria-label="Previous image"
          >
            ‹
          </button>
          <figure className="image-lightbox-figure">
            <img src={images[selected].url} alt={images[selected].alt || ""} />
            <figcaption>
              {selected + 1} of {images.length}
            </figcaption>
          </figure>
          <button
            type="button"
            className="image-lightbox-nav image-lightbox-next"
            onClick={() => setSelected((selected + 1) % images.length)}
            aria-label="Next image"
          >
            ›
          </button>
          {images.length > 1 && (
            <div className="image-lightbox-thumbs">
              {images.map((image, index) => (
                <button
                  type="button"
                  className={index === selected ? "active" : ""}
                  onClick={() => setSelected(index)}
                  key={image.id}
                  aria-label={`Open image ${index + 1}`}
                >
                  <img src={image.url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
