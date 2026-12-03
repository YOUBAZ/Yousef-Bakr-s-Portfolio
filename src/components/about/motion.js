import { prefersReducedMotion } from "../../utils/scroll";

/**
 * What moves on the About page (pages/About.jsx, and THE ABOUT PAGE in
 * index.css). When motion is allowed the page is marked `data-live`, and each
 * element marked `data-reveal` gets `data-in` the first time it enters the
 * viewport; the title's letters and the two lines of logos are CSS that only
 * runs under `data-live`.
 *
 * Under prefers-reduced-motion nothing starts: the page is laid out complete,
 * and the logos stand in one still row.
 */
export const startAboutMotion = (root) => {
  if (prefersReducedMotion()) return () => {};
  root.dataset.live = "";

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.dataset.in = "";
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );
  const targets = [...root.querySelectorAll("[data-reveal]")];
  targets.forEach((el) => observer.observe(el));

  return () => {
    observer.disconnect();
    delete root.dataset.live;
    targets.forEach((el) => delete el.dataset.in);
  };
};
