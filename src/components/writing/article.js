import { prefersReducedMotion } from "../../utils/scroll";

/**
 * What scroll does on an article (pages/BlogPost.jsx, and THE ARTICLE in
 * index.css). The text itself never moves: it is there to be read.
 *
 *   progress  the line under the header strip is how much has been read
 *   outline   `onHeading` is told which section the reader is in
 *   cover     the cover starts leaning back like a standing sheet and lies
 *             flat on the page as the reading begins (--p on the sheet)
 *   reveals   blocks marked data-reveal get data-in as they enter
 *
 * The progress line and the outline are information, so they also work under
 * prefers-reduced-motion; the cover and the reveals do not start.
 */

const HEADER = 64;
const clamp = (value) => Math.min(1, Math.max(0, value));
const smooth = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

export const startArticleMotion = (root, { onHeading } = {}) => {
  const live = !prefersReducedMotion();
  if (live) root.dataset.live = "";

  const text = root.querySelector(".ybz-ar__text");
  const bar = root.querySelector(".ybz-ar__progress > span");
  const sheet = root.querySelector(".ybz-ar__sheet");
  const heads = [...text.querySelectorAll("h2[id]")];
  let frame = 0;
  let section = null;

  const update = () => {
    frame = 0;
    const height = window.innerHeight;
    const box = text.getBoundingClientRect();

    // Read: from the text's first line under the header to its last line at
    // the reading height.
    const span = Math.max(1, box.height - height * 0.5);
    if (bar) {
      bar.style.transform = `scaleX(${clamp((HEADER + 32 - box.top) / span).toFixed(4)})`;
    }

    if (live && sheet) {
      sheet.style.setProperty(
        "--p",
        smooth(window.scrollY / (height * 0.36)).toFixed(3)
      );
    }

    let now = null;
    for (const head of heads) {
      if (head.getBoundingClientRect().top < height * 0.35) now = head.id;
    }
    if (now !== section) {
      section = now;
      onHeading?.(now);
    }
  };

  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  let observer = null;
  if (live) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.dataset.in = "";
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.15 }
    );
    root
      .querySelectorAll("[data-reveal]")
      .forEach((el) => observer.observe(el));
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  update();

  return () => {
    cancelAnimationFrame(frame);
    observer?.disconnect();
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onScroll);
    delete root.dataset.live;
    sheet?.style.removeProperty("--p");
  };
};
