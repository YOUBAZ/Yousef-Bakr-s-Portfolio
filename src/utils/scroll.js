/**
 * One place that moves the page. Lenis smooths wheel scrolling when motion is
 * allowed (SmoothScroll mounts it); everything that scrolls by code goes
 * through here, so it works the same with Lenis and without it.
 */
let lenis = null;

export const setLenis = (instance) => {
  lenis = instance;
};

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scroll the page to `y` pixels. `immediate` jumps; otherwise it glides. */
export const scrollToY = (y, { immediate = false } = {}) => {
  const jump = immediate || prefersReducedMotion();
  if (lenis) lenis.scrollTo(Math.max(0, y), { immediate: jump, force: true });
  else
    window.scrollTo({
      top: Math.max(0, y),
      behavior: jump ? "auto" : "smooth",
    });
};
