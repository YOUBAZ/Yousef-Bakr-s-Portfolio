import { useEffect, useLayoutEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { ArrowUp } from "lucide-react";
import { scrollToY } from "../utils/scroll";

const ScrollToTop = () => {
  const { pathname } = useLocation();
  const [isVisible, setIsVisible] = useState(false);

  // Every route starts at the top.
  useLayoutEffect(() => {
    scrollToY(0, { immediate: true });
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setIsVisible(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!isVisible) return null;

  return (
    <button
      type="button"
      onClick={() => scrollToY(0)}
      className="fixed bottom-6 right-6 z-40 flex h-10 w-10 items-center justify-center border border-edge bg-card text-slate-body transition-colors duration-150 hover:border-hairline hover:text-bone"
      style={{ borderRadius: "var(--ybz-r-sm)" }}
      aria-label="Back to top"
    >
      <ArrowUp size={18} strokeWidth={1.75} />
    </button>
  );
};

export default ScrollToTop;
