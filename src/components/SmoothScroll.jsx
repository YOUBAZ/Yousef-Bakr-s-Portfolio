import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { prefersReducedMotion, setLenis } from "../utils/scroll";

/**
 * Smooth wheel scrolling for the whole site, so the scroll-driven chapters
 * move as one continuous camera move instead of in wheel-notch steps. Touch
 * scrolling stays native, and nothing is mounted under reduced motion.
 */
const SmoothScroll = () => {
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    // Panels that scroll on their own (the menu, the open card) keep doing so.
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.11,
      allowNestedScroll: true,
    });
    setLenis(lenis);
    return () => {
      setLenis(null);
      lenis.destroy();
    };
  }, []);

  return null;
};

export default SmoothScroll;
