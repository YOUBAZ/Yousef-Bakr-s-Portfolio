import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import {
  governWheel,
  LERP,
  prefersReducedMotion,
  setLenis,
  watchRests,
} from "../utils/scroll";

/**
 * Smooth wheel scrolling for the whole site, so the scroll-driven chapters
 * move as one continuous camera move instead of in wheel-notch steps. Touch
 * scrolling stays native, and nothing is mounted under reduced motion.
 *
 * How the wheel feels in each part of a page (normal, paced, carried to a
 * rest) is decided in utils/scroll.js, which sees every wheel event first.
 */
const SmoothScroll = () => {
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    // Panels that scroll on their own (the menu, the open card) keep doing so.
    const lenis = new Lenis({
      autoRaf: true,
      lerp: LERP,
      allowNestedScroll: true,
      virtualScroll: governWheel,
    });
    setLenis(lenis);
    const unwatch = watchRests();
    return () => {
      unwatch();
      setLenis(null);
      lenis.destroy();
    };
  }, []);

  return null;
};

export default SmoothScroll;
