import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import PropTypes from "prop-types";
import GoldRule from "../GoldRule";
import { Button, CoverImage, StackLine } from "../ui";
import { formatDate } from "../../utils/blogUtils";
import { addRest, prefersReducedMotion, scrollToY } from "../../utils/scroll";
import { link } from "../world/link";

/**
 * The writing index as a corridor: the articles stand one behind another in
 * depth, each a page with its cover on it. The page's scroll is the walk. The
 * page in front passes the camera and the next one arrives, and the copy
 * beside the line (date, read time, title, summary, topics, link) changes with
 * it. Each page holds still for a short stretch of scroll before the next one
 * moves, and the line never stands between two: a reader who lets go while
 * one page is passing is carried on to the article they were heading for
 * (utils/scroll.js). The wheel is paced here, so a hard push walks the line
 * and does not jump it.
 *
 * Nothing holds the wheel. The up and down arrow keys step an article each;
 * the arrows on the page, the rail and a click on a page further back move
 * the page to an article; a topic takes the other pages out of the
 * line. The line leans a
 * little with the pointer, and the world's Merge Y stands at its far end and
 * grows as the reader nears it (the "corridor" pose, link.near).
 *
 * Styles: THE CORRIDOR in index.css. Under reduced motion, or in a viewport
 * too short to hold the stage, it is a flat list: cover, then copy, one
 * article under the other.
 */

const HEADER = 64;
const HOLD = 0.45; // steps of scroll the last page keeps the stage
const REST = 0.08; // of a step, at each end of it, where the line holds still
const LEAN = 2.4; // degrees the line leans towards the pointer, at most
const TOPICS = 6;
const minHeight = () => (window.innerWidth >= 1024 ? 640 : 600);

const two = (n) => String(n).padStart(2, "0");
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const smooth = (value) => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};
/* Steps of scroll to places in the line: still, then moving, then still. */
const rest = (steps) => {
  const whole = Math.floor(steps);
  return whole + smooth((steps - whole - REST) / (1 - 2 * REST));
};

const Corridor = ({ posts, chapter }) => {
  const rootRef = useRef(null);
  const goRef = useRef(() => {});
  const chosen = useRef(false); // a topic was just pressed
  const [topic, setTopic] = useState("all");
  const [current, setCurrent] = useState(0);
  const [live, setLive] = useState(false);

  /* The topics more than one article shares, most used first. */
  const topics = useMemo(() => {
    const counts = new Map();
    posts.forEach((post) =>
      post.tags?.forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1))
    );
    return [...counts]
      .filter(([, n]) => n > 1)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, TOPICS);
  }, [posts]);

  const shown = useMemo(
    () => posts.filter((p) => topic === "all" || p.tags?.includes(topic)),
    [posts, topic]
  );
  const count = shown.length;
  const at = Math.min(current, count - 1);

  useEffect(() => {
    const root = rootRef.current;
    const pin = root.querySelector(".ybz-wr__pin");
    const items = [...root.querySelectorAll(".ybz-wr__item:not([data-out])")];
    const reduced = prefersReducedMotion();
    let frame = 0;
    let on = false;
    let step = 0; // px of scroll from one article to the next
    let place = -1;

    const measure = () => {
      const can = !reduced && count > 0 && window.innerHeight >= minHeight();
      if (can !== on) {
        on = can;
        root.toggleAttribute("data-live", on);
        setLive(on);
      }
      step = on
        ? (root.offsetHeight - pin.offsetHeight) / (count - 1 + HOLD)
        : 0;
    };

    const update = () => {
      frame = 0;
      if (!on) return;
      const top = root.getBoundingClientRect().top;
      const steps = step > 0 ? clamp((HEADER - top) / step, 0, count - 1) : 0;
      const where = rest(steps);
      items.forEach((item, i) =>
        item.style.setProperty("--d", (i - where).toFixed(3))
      );
      link.near = count > 1 ? where / (count - 1) : 0;
      const now = Math.round(where);
      if (now !== place) {
        place = now;
        setCurrent(now);
      }
    };

    const go = (slot) => {
      if (!on) return;
      const top = root.getBoundingClientRect().top + window.scrollY - HEADER;
      scrollToY(top + clamp(slot, 0, count - 1) * step);
    };
    goRef.current = go;

    /* Between two articles is no place to stand. The page goes to the nearer
       one; a push that did not get far from the article it left still goes on
       to the next, unless the reader was already turning back. */
    const unrest = addRest((y, way, from) => {
      if (!on || step <= 0 || count < 2) return null;
      const top = root.getBoundingClientRect().top + window.scrollY - HEADER;
      const steps = (y - top) / step;
      if (steps <= 0 || steps >= count - 1) return null;
      const part = steps - Math.floor(steps);
      // On an article, but off its centre: nothing shows, and from the centre
      // the next push always counts the same.
      if (part <= REST || part >= 1 - REST)
        return { y: top + Math.round(steps) * step, base: 0.3 };
      const left = clamp(Math.round((from - top) / step), 0, count - 1);
      const out = Math.sign(steps - left);
      let slot = Math.round(steps);
      if (slot === left && way === out) slot = left + out;
      return { y: top + clamp(slot, 0, count - 1) * step, per: 0.6 / step };
    });

    /* An arrow key moves the page by less than it takes to leave an article,
       so on the line each press steps one article. */
    const onKey = (event) => {
      const way =
        event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      if (!way || !on || step <= 0 || count < 2) return;
      if (event.defaultPrevented || event.altKey || event.ctrlKey) return;
      if (event.metaKey || event.shiftKey) return;
      if (event.target.closest?.("input, textarea, select, [contenteditable]"))
        return;
      const top = root.getBoundingClientRect().top + window.scrollY - HEADER;
      const steps = (window.scrollY - top) / step;
      if (steps < -0.02 || steps > count - 0.98) return; // not on the line
      const next = Math.round(steps) + way;
      if (next < 0 || next > count - 1) return; // off its end: the page scrolls on
      event.preventDefault();
      go(next);
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onResize = () => {
      measure();
      onScroll();
    };
    /* An article reached by keyboard is brought to the front of the line. */
    const onFocus = (event) => {
      const slot = items.indexOf(event.target.closest?.(".ybz-wr__item"));
      if (on && slot >= 0 && slot !== place) go(slot);
    };

    /* The lean: eased towards the pointer, written straight to the stage. */
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let leanFrame = 0;
    let aimX = 0;
    let aimY = 0;
    let x = 0;
    let y = 0;
    const lean = () => {
      leanFrame = 0;
      x += (aimX - x) * 0.08;
      y += (aimY - y) * 0.08;
      root.style.setProperty("--lean-y", `${(x * LEAN).toFixed(2)}deg`);
      root.style.setProperty("--lean-x", `${(-y * LEAN).toFixed(2)}deg`);
      if (Math.abs(aimX - x) + Math.abs(aimY - y) > 0.002) {
        leanFrame = requestAnimationFrame(lean);
      }
    };
    const onMove = (event) => {
      if (!on || !fine.matches) return;
      aimX = (event.clientX / window.innerWidth - 0.5) * 2;
      aimY = (event.clientY / window.innerHeight - 0.5) * 2;
      if (!leanFrame) leanFrame = requestAnimationFrame(lean);
    };

    measure();
    update();
    // A topic pressed from down the line: the shorter line starts again at
    // its first page, and for a moment the pages travel to their new places.
    let formed = 0;
    if (chosen.current) {
      chosen.current = false;
      root.setAttribute("data-forming", "");
      formed = window.setTimeout(
        () => root.removeAttribute("data-forming"),
        800
      );
      if (root.getBoundingClientRect().top < HEADER - 2) go(0);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKey);
    root.addEventListener("focusin", onFocus);
    pin.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(leanFrame);
      window.clearTimeout(formed);
      unrest();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      root.removeEventListener("focusin", onFocus);
      pin.removeEventListener("pointermove", onMove);
      root.removeAttribute("data-forming");
      link.near = 0;
    };
  }, [shown, count]);

  // Leaving the page: the stage is not this page's any more.
  useEffect(
    () => () => {
      link.near = 0;
    },
    []
  );

  const stateOf = (slot) => {
    if (slot < 0) return "out";
    if (slot < at) return "before";
    return slot === at ? "current" : "after";
  };

  return (
    <section
      className="ybz-wr"
      ref={rootRef}
      data-world={live ? "corridor" : "quiet"}
      data-chapter={chapter}
      data-scroll-pace={live ? "0.9" : undefined}
      style={{ "--n": Math.max(1, count) }}
    >
      <div className="ybz-wr__pin">
        <header className="ybz-wr__head">
          <p className="ybz-eyebrow">Writing</p>
          <h1 className="ybz-wr__h1">
            Notes on AI systems, DevOps and architecture.
          </h1>
          <GoldRule />
          <p className="ybz-wr__lede">
            Longer pieces on the tools and patterns I work with. The
            architecture decisions themselves are written up in each case study.
          </p>
        </header>

        {topics.length > 0 && (
          <div className="ybz-wr__topics" role="group" aria-label="Topic">
            {[["all", posts.length], ...topics].map(([name, n]) => (
              <button
                key={name}
                type="button"
                className="ybz-filter"
                aria-pressed={topic === name}
                onClick={() => {
                  chosen.current = name !== topic;
                  setTopic(name);
                }}
              >
                {name === "all" ? "All" : name}
                <span>{two(n)}</span>
              </button>
            ))}
          </div>
        )}

        <ol className="ybz-wr__list">
          {posts.map((post) => {
            const slot = shown.indexOf(post);
            const href = `/blog/${post.id}`;
            return (
              <li
                key={post.id}
                className="ybz-wr__item"
                data-state={stateOf(slot)}
                data-out={slot < 0 ? "" : undefined}
                style={{ zIndex: slot < 0 ? 0 : count - slot }}
              >
                <div className="ybz-wr__lane">
                  <div className="ybz-wr__lean">
                    {/* The title in the copy is the link a keyboard and a
                        screen reader use; the page is the same link for a
                        pointer. A page further back comes forward first. */}
                    <Link
                      to={href}
                      className="ybz-wr__page"
                      tabIndex={-1}
                      aria-hidden="true"
                      draggable="false"
                      onClick={(event) => {
                        if (!live || slot === at) return;
                        event.preventDefault();
                        goRef.current(slot);
                      }}
                    >
                      <span className="ybz-wr__face">
                        <CoverImage
                          src={post.featuredImage || "/images/blog/default.png"}
                          alt=""
                          fallback="/images/blog/default.png"
                        />
                      </span>
                    </Link>
                  </div>
                </div>

                <div className="ybz-wr__copy">
                  <p className="ybz-meta ybz-wr__up">
                    {slot >= 0 && (
                      <span className="ybz-wr__count">
                        {two(slot + 1)} / {two(count)}
                        {" · "}
                      </span>
                    )}
                    <time dateTime={post.publishDate}>
                      {formatDate(post.publishDate)}
                    </time>
                    {" · "}
                    {post.readTime} min read
                  </p>
                  <h2 className="ybz-wr__title ybz-wr__up" style={{ "--i": 1 }}>
                    <Link to={href}>{post.title}</Link>
                  </h2>
                  <p
                    className="ybz-body ybz-wr__text ybz-wr__up"
                    style={{ "--i": 2 }}
                  >
                    {post.description}
                  </p>
                  <div className="ybz-wr__up" style={{ "--i": 3 }}>
                    <StackLine items={post.tags?.slice(0, 4)} />
                  </div>
                  <div className="ybz-wr__more ybz-wr__up" style={{ "--i": 4 }}>
                    <Button
                      to={href}
                      variant="secondary"
                      icon={ArrowRight}
                      tabIndex={-1}
                      aria-hidden="true"
                    >
                      Read the article
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {count === 0 && (
          <p className="ybz-body ybz-wr__none">
            No article carries that topic.
          </p>
        )}

        <div className="ybz-wr__bar">
          <button
            type="button"
            className="ybz-wr__step"
            onClick={() => goRef.current(at - 1)}
            disabled={at <= 0}
            aria-label="Previous article"
          >
            <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ybz-wr__step"
            onClick={() => goRef.current(at + 1)}
            disabled={at >= count - 1}
            aria-label="Next article"
          >
            <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <p className="ybz-meta ybz-wr__where" aria-live="polite">
            {two(at + 1)} / {two(count)}
          </p>
          <ol className="ybz-wr__rail" aria-label="Articles">
            {shown.map((post, i) => (
              <li key={post.id}>
                <button
                  type="button"
                  aria-label={`${two(i + 1)}: ${post.title}`}
                  aria-current={i === at ? "true" : undefined}
                  onClick={() => goRef.current(i)}
                />
              </li>
            ))}
          </ol>
          <p className="ybz-meta ybz-wr__hint" aria-hidden="true">
            Scroll to walk the line
          </p>
        </div>
      </div>
      {/* Where the line ends the Y turns away, before the footer arrives. */}
      <span
        className="ybz-wr__exit"
        data-world="leave"
        data-world-span="0.3"
        aria-hidden="true"
      />
    </section>
  );
};

Corridor.propTypes = {
  /** Published articles, newest first. */
  posts: PropTypes.arrayOf(PropTypes.object).isRequired,
  /** The label on the world's chapter ruler. */
  chapter: PropTypes.string,
};

export default Corridor;
