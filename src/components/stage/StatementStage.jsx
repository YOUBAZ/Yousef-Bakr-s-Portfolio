import { useLayoutEffect, useRef } from "react";
import PropTypes from "prop-types";
import GoldRule from "../GoldRule";
import { prefersReducedMotion } from "../../utils/scroll";

/**
 * A page's opening as a stage: the section's name as a large word drawn by
 * its outline, the page's claim set line by line in ink boxes that sweep in
 * from the left, and a short paragraph that fades in after them. From 1280px
 * the stage is pinned for a while with the world's Merge Y standing in its
 * middle (pose "vision", world/worldScene.js); as the reader scrolls on, the
 * copy fades and the Y turns away.
 *
 * The entrance is CSS (THE STATEMENT STAGE in index.css) and plays once on
 * load. Scroll only drives the exit. Below 1280px it is a flat page header;
 * under reduced motion nothing is pinned and nothing fades.
 */

const PIN_FROM = 1280; // as the world: side by side from here
const clamp = (value) => Math.min(1, Math.max(0, value));
const smooth = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

const StatementStage = ({ word, lines, lede, chapter }) => {
  const rootRef = useRef(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (prefersReducedMotion()) return undefined;
    root.dataset.live = "";
    const pin = root.querySelector(".ybz-vs__pin");
    const body = root.querySelector(".ybz-vs__body");
    let frame = 0;

    const update = () => {
      frame = 0;
      const travel = root.offsetHeight - pin.offsetHeight;
      if (window.innerWidth < PIN_FROM || travel <= 0) {
        body.style.opacity = "";
        body.style.transform = "";
        body.style.visibility = "";
        return;
      }
      // Hold, then leave as the pin lets go and the page below comes up, so
      // the frame is never empty.
      const gone = smooth(
        (window.scrollY - travel * 0.6) /
          (travel * 0.4 + window.innerHeight * 0.4)
      );
      body.style.opacity = (1 - gone).toFixed(3);
      body.style.transform = `translate3d(0,${(-24 * gone).toFixed(1)}px,0)`;
      body.style.visibility = gone > 0.99 ? "hidden" : "";
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      delete root.dataset.live;
      body.removeAttribute("style");
    };
  }, []);

  return (
    <section
      ref={rootRef}
      className="ybz-vs"
      data-world="vision"
      data-chapter={chapter}
      data-world-end="off"
    >
      {/* Where the Y starts to leave: a chapter with no content of its own. */}
      <div
        className="ybz-vs__leave"
        data-world="leave"
        data-world-span="0.4"
        aria-hidden="true"
      />
      <div className="ybz-vs__pin">
        <div className="ybz-vs__body">
          <svg className="ybz-vs__word" aria-hidden="true" focusable="false">
            <text x="0" y="0.82em">
              {word}
            </text>
          </svg>
          <div className="ybz-vs__claim">
            <h1 className="ybz-vs__statement">
              {lines.map((line, i) => (
                <span key={line} className="ybz-vs__line" style={{ "--i": i }}>
                  <span>{line}</span>{" "}
                </span>
              ))}
            </h1>
            <GoldRule className="ybz-vs__rule" />
          </div>
          {lede && <p className="ybz-vs__lede ybz-body">{lede}</p>}
        </div>
      </div>
    </section>
  );
};

StatementStage.propTypes = {
  /** The section's name, drawn large by its outline. Decoration. */
  word: PropTypes.string.isRequired,
  /** The page's claim, one string per line. Together they are the h1. */
  lines: PropTypes.arrayOf(PropTypes.string).isRequired,
  lede: PropTypes.node,
  /** The label on the chapter ruler. */
  chapter: PropTypes.string,
};

export default StatementStage;
