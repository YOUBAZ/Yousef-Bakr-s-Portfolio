import brand from "../../../brand-kit/brand.json";
import { prefersReducedMotion, scrollToY } from "../../utils/scroll";

/**
 * What scroll moves on a case study (CaseStudy.jsx). Nothing here is React
 * state: every frame writes straight to styles, so the page never re-renders
 * while it scrolls.
 *
 *   reveals   rows marked data-reveal get data-in the first time they enter
 *             the viewport; the transitions are in index.css
 *   backdrop  the pinned picture dims as the reading starts (--d on the stage)
 *   strip     vertical scroll moves the row of other work sideways
 *   window    the Merge Y opens onto the picture until it fills the frame
 *
 * The strip and the window are moved by scroll alone, so the wheel is paced
 * across them (`data-scroll-pace`, utils/scroll.js): neither can be thrown
 * past unseen. The reading above them scrolls as any page does.
 *
 * Under prefers-reduced-motion nothing starts: the page is the static layout
 * in index.css, complete and in reading order.
 */

const { main, branch } = brand.marks.glyph;

const HEADER = 64;
const PIN_FROM = 1024; // the strip is pinned from here; below, it scrolls by hand

const CENTRE = [24, 24]; // of the 48-unit grid
const FOCUS = [24, 33]; // inside the stem: the point the window opens around
const HOLD = 0.3; // viewports the full picture stays before the page moves on

const clamp = (value) => Math.min(1, Math.max(0, value));
const smooth = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

const polygon = (points, k, ox, oy) =>
  `M${points
    .map(([x, y]) => `${(ox + x * k).toFixed(1)} ${(oy + y * k).toFixed(1)}`)
    .join("L")}Z`;

/** The Merge Y as a clip path: `k` px per grid unit, grid origin at (ox, oy). */
export const mergeYPath = (k, ox = 0, oy = 0) =>
  `path("${polygon(main, k, ox, oy)}${polygon(branch, k, ox, oy)}")`;

export const startCaseMotion = (root) => {
  if (prefersReducedMotion()) return () => {};
  root.dataset.live = "";

  const find = (selector) => root.querySelector(selector);
  const stage = find(".ybz-cs__stage");
  const more = find(".ybz-cs__more");
  const pin = find(".ybz-cs__pin");
  const track = find(".ybz-cs__track");
  const close = find(".ybz-cs__close");
  const closePin = find(".ybz-cs__closepin");
  const view = find(".ybz-cs__window");
  const copy = find(".ybz-cs__closecopy");
  const caption = find(".ybz-cs__caption");
  const staticClip = view?.style.clipPath || "";

  /* Reveals: once, when a row comes into view. */
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.dataset.in = "";
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.12 }
  );
  root.querySelectorAll("[data-reveal]").forEach((el) => observer.observe(el));

  let travel = 0; // how far the strip moves, in px
  let frame = 0;

  const measure = () => {
    if (!more || !pin || !track) return;
    const room = track.scrollWidth - pin.clientWidth;
    const pinned = window.innerWidth >= PIN_FROM && room > 0;
    travel = pinned ? room : 0;
    more.toggleAttribute("data-pinned", pinned);
    if (pinned) more.dataset.scrollPace = "1.2";
    else delete more.dataset.scrollPace;
    more.style.height = pinned ? `${pin.offsetHeight + travel}px` : "";
    if (!pinned) track.style.transform = "";
  };

  const update = () => {
    frame = 0;
    const height = window.innerHeight;

    if (stage) {
      const scrolled = -stage.getBoundingClientRect().top + HEADER;
      stage.style.setProperty(
        "--d",
        smooth(scrolled / (height * 0.6)).toFixed(3)
      );
    }

    if (travel > 0) {
      const scrolled = clamp(
        (HEADER - more.getBoundingClientRect().top) / travel
      );
      track.style.transform = `translate3d(${(-scrolled * travel).toFixed(1)}px,0,0)`;
    }

    if (close && closePin && view) {
      const width = closePin.clientWidth;
      const tall = closePin.clientHeight;
      const run = close.offsetHeight - tall - HOLD * height;
      const p = clamp((HEADER - close.getBoundingClientRect().top) / run);
      const wide = width >= PIN_FROM;

      // From a mark beside the copy to a stem wider than the frame.
      const k0 = ((wide ? 0.56 : 0.36) * tall) / 40;
      const k1 = Math.max(width / 12, tall / 16) * 1.08;
      const k = k0 * (k1 / k0) ** smooth(p);
      const ax = width * (wide ? 0.74 : 0.5);
      const ay = tall * (wide ? 0.5 : 0.7);
      const settle = smooth(p / 0.7);
      const sx = lerp(ax + (FOCUS[0] - CENTRE[0]) * k0, width / 2, settle);
      const sy = lerp(ay + (FOCUS[1] - CENTRE[1]) * k0, tall / 2, settle);

      view.style.clipPath =
        p > 0.999
          ? "none"
          : mergeYPath(k, sx - FOCUS[0] * k, sy - FOCUS[1] * k);

      if (copy) {
        const gone = smooth(p / 0.28);
        copy.style.opacity = (1 - gone).toFixed(3);
        copy.style.transform = `translate3d(0,${(-32 * gone).toFixed(1)}px,0)`;
        copy.style.visibility = gone > 0.99 ? "hidden" : "";
      }
      if (caption) {
        caption.style.opacity = smooth((p - 0.86) / 0.14).toFixed(3);
      }
    }
  };

  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  const onResize = () => {
    measure();
    onScroll();
  };

  /* A card reached by keyboard is brought into the frame: the strip only
     moves with the page, so the page is moved to where the card shows. */
  const onFocus = (event) => {
    if (travel <= 0) return;
    const card = event.target.closest(".ybz-cs__card");
    if (!card) return;
    const box = card.getBoundingClientRect();
    if (box.left >= 0 && box.right <= window.innerWidth) return;
    const start = more.getBoundingClientRect().top + window.scrollY - HEADER;
    const edge = (window.innerWidth - card.offsetWidth) / 2;
    scrollToY(start + Math.min(travel, Math.max(0, card.offsetLeft - edge)));
  };

  const resizer = new ResizeObserver(onResize);
  if (track) resizer.observe(track);
  track?.addEventListener("focusin", onFocus);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  if (close) close.dataset.scrollPace = "0.85";
  measure();
  update();

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    resizer.disconnect();
    if (close) delete close.dataset.scrollPace;
    track?.removeEventListener("focusin", onFocus);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", onResize);
    delete root.dataset.live;
    if (more) {
      more.removeAttribute("data-pinned");
      delete more.dataset.scrollPace;
      more.style.height = "";
    }
    if (track) track.style.transform = "";
    if (view) view.style.clipPath = staticClip;
    if (copy) copy.removeAttribute("style");
    if (caption) caption.style.opacity = "";
    stage?.style.removeProperty("--d");
  };
};
