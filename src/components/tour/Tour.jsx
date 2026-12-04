import { Suspense, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Pause, Play, SkipForward } from "lucide-react";
import { rememberTour, TourQuiet } from "./tour";

/**
 * The first visit: every page of the site, one under the other, and the page
 * moving down through them by itself. When it reaches the end (or is
 * skipped) the site is the home page at its top, and the reader takes over.
 *
 * The pages are the real ones, so everything in them moves as it does on its
 * own route. The tour only moves the scroll:
 *
 *   drift   a steady speed, eased in and out; the wheel, the keys or a
 *           dragged scrollbar push the page and the drift carries on from
 *           where they leave it
 *   hold    while a finger or the mouse button is down, and a moment after
 *   pause   the button, the space bar, or starting to use a control on a page
 *   end     the bottom of the last page, the skip button, Escape, or a link
 *
 * Styles: THE TOUR in index.css. When it plays: tour.js.
 */

const SPEED = 0.7; // viewport heights a second
const EASE = 500; // ms for the drift to reach its speed, or to stop
const OPENING = 1600; // ms the home page's opening stands before the drift
const RELEASE = 900; // ms the tour waits after a finger or button lifts
const AT_END = 700; // ms at the bottom before the tour hands over
const LEAVE = 320; // ms of the fade out, as in index.css

const CONTROL =
  "button, input, textarea, select, summary, label, [role=button]";
const two = (n) => String(n).padStart(2, "0");

/* Mounted with its page, inside the page's Suspense: tells the tour the page
   is in the document. */
const Arrived = ({ onArrive }) => {
  useEffect(() => onArrive(), [onArrive]);
  return null;
};
Arrived.propTypes = { onArrive: PropTypes.func.isRequired };

const Tour = ({ pages, onEnd }) => {
  const rootRef = useRef(null);
  const fillRef = useRef(null);
  const endRef = useRef(() => {});
  const arrivedRef = useRef(0);
  const pausedRef = useRef(false);
  const [rest, setRest] = useState(false);
  const [at, setAt] = useState(0);
  const [paused, setPausedState] = useState(false);

  const setPaused = (value) => {
    pausedRef.current = value;
    setPausedState(value);
  };
  const arrive = useRef(() => {
    arrivedRef.current += 1;
  }).current;

  /* The home page first: the others mount once it has painted and the intro
     is over, so the first screen is never kept waiting for them. */
  useEffect(() => {
    const html = document.documentElement;
    let timer = 0;
    const check = () => {
      if (html.dataset.intro) timer = window.setTimeout(check, 200);
      else setRest(true);
    };
    timer = window.setTimeout(check, 400);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const root = rootRef.current;
    html.dataset.tour = "play";

    let frame = 0;
    let leaving = 0;
    let last = 0;
    let y = window.scrollY; // where the tour has the page
    let speed = 0; // px a ms
    let since = 0; // when every page was in and the intro over
    let bottom = 0; // when the page reached the end
    let down = false;
    let release = 0;
    let place = 0;
    let ended = false;

    const finish = () => {
      if (ended) return;
      ended = true;
      rememberTour();
      cancelAnimationFrame(frame);
      html.dataset.tour = "leave";
      leaving = window.setTimeout(onEnd, LEAVE);
    };
    endRef.current = finish;

    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(64, now - (last || now));
      last = now;
      const height = window.innerHeight;
      const max = document.documentElement.scrollHeight - height;
      const actual = window.scrollY;
      // The reader moved the page: carry on from there.
      if (Math.abs(actual - y) > 2) y = actual;

      const ready = !html.dataset.intro && arrivedRef.current >= pages.length;
      if (ready && !since) since = now;
      const hold =
        !since ||
        now - since < OPENING ||
        pausedRef.current ||
        down ||
        now < release;
      const aim = hold ? 0 : (SPEED * height) / 1000;
      speed += (aim - speed) * Math.min(1, dt / EASE);
      if (speed * dt > 0.01 && y < max) {
        y = Math.min(max, y + speed * dt);
        window.scrollTo({ top: y, behavior: "instant" });
      }

      if (fillRef.current && max > 0) {
        fillRef.current.style.transform = `scaleX(${Math.min(1, y / max).toFixed(4)})`;
      }
      let current = 0;
      root.querySelectorAll(".ybz-tour__page").forEach((page, index) => {
        if (page.getBoundingClientRect().top < height * 0.5) current = index;
      });
      if (current !== place) {
        place = current;
        setAt(current);
      }

      // The end: the bottom of the last page, held for a moment.
      if (ready && max > 0 && y >= max - 1) {
        if (!bottom) bottom = now;
        else if (now - bottom > AT_END && !pausedRef.current) finish();
      } else bottom = 0;
    };
    frame = requestAnimationFrame(tick);

    const onDown = (event) => {
      if (event.target.closest(".ybz-tour__bar")) return;
      down = true;
      // Starting to use something on a page stops the tour until it is
      // started again.
      if (event.target.closest(CONTROL)) setPaused(true);
    };
    const onUp = () => {
      down = false;
      release = performance.now() + RELEASE;
    };
    const onFocus = (event) => {
      if (event.target.matches?.("input, textarea, select")) setPaused(true);
    };
    const onKey = (event) => {
      if (event.key === "Escape") finish();
      else if (event.key === " " && !event.target.closest?.(`${CONTROL}, a`)) {
        event.preventDefault();
        setPaused(!pausedRef.current);
      }
    };
    /* A link ends the tour: the router takes the reader where they asked. A
       link to the home page is the tour's own way out. */
    const onClick = (event) => {
      const anchor = event.target.closest?.("a[href]");
      if (!anchor || anchor.target === "_blank") return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      rememberTour();
      if (url.pathname === "/") {
        event.preventDefault();
        finish();
      }
    };

    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("touchstart", onDown, { passive: true });
    window.addEventListener("touchend", onUp, { passive: true });
    window.addEventListener("touchcancel", onUp, { passive: true });
    window.addEventListener("keydown", onKey);
    root.addEventListener("focusin", onFocus);
    document.addEventListener("click", onClick, true);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(leaving);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("touchstart", onDown);
      window.removeEventListener("touchend", onUp);
      window.removeEventListener("touchcancel", onUp);
      window.removeEventListener("keydown", onKey);
      root.removeEventListener("focusin", onFocus);
      document.removeEventListener("click", onClick, true);
      delete html.dataset.tour;
    };
  }, [pages.length, onEnd]);

  return (
    <div className="ybz-tour" ref={rootRef}>
      <div className="ybz-tour__bar" role="region" aria-label="Site tour">
        <span className="ybz-tour__line" aria-hidden="true">
          <span ref={fillRef} />
        </span>
        <p className="ybz-tour__where">
          <span>Tour</span>
          <span>
            {two(at + 1)} / {two(pages.length)}
          </span>
          <span className="ybz-tour__name" aria-live="polite">
            {pages[at].name}
          </span>
        </p>
        <div className="ybz-tour__actions">
          <button
            type="button"
            className="ybz-tour__button"
            onClick={() => setPaused(!paused)}
          >
            {paused ? (
              <Play size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Pause size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
            {paused ? "Resume" : "Pause"}
          </button>
          <button
            type="button"
            className="ybz-tour__button"
            onClick={() => endRef.current()}
          >
            <SkipForward size={16} strokeWidth={1.75} aria-hidden="true" />
            Skip the tour
          </button>
        </div>
      </div>

      {pages.map((page, index) => {
        if (index > 0 && !rest) return null;
        const { name } = page;
        const Page = page.Page;
        return (
          <section
            key={name}
            className="ybz-tour__page"
            aria-label={`${name}, page ${index + 1} of ${pages.length}`}
          >
            {index > 0 && (
              <p className="ybz-tour__mark" aria-hidden="true">
                <span>
                  {two(index + 1)} / {two(pages.length)}
                </span>
                <span>{name}</span>
              </p>
            )}
            <Suspense fallback={<div className="ybz-tour__wait" />}>
              <TourQuiet.Provider value={index > 0}>
                <Page />
              </TourQuiet.Provider>
              <Arrived onArrive={arrive} />
            </Suspense>
          </section>
        );
      })}
    </div>
  );
};

Tour.propTypes = {
  /** The pages in the order the tour passes them; the first is the home page. */
  pages: PropTypes.arrayOf(
    PropTypes.shape({
      name: PropTypes.string.isRequired,
      Page: PropTypes.elementType.isRequired,
    })
  ).isRequired,
  /** Called once the tour has faded out. */
  onEnd: PropTypes.func.isRequired,
};

export default Tour;
