import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { prefersReducedMotion } from "../../utils/scroll";

/**
 * The CV as an object: its pages as sheets of paper standing at an angle,
 * one behind the other. The stack leans towards the pointer. A click on the
 * sheet behind (or a sideways drag) brings it to the front; the sheet in
 * front opens the PDF.
 *
 * Styles: THE CV PAGE in index.css. Under reduced motion the stack stands
 * still and the sheets change places at once.
 */

const two = (n) => String(n).padStart(2, "0");
const LEAN = 7; // degrees the stack leans towards the pointer, at most
const TURN = 40; // px of sideways drag that turns the page

const Sheets = ({ pages, pdf, name }) => {
  const stageRef = useRef(null);
  const drag = useRef(null);
  const [front, setFront] = useState(0);
  const [turned, setTurned] = useState(false); // the turn only animates after the first one

  /* The lean: eased towards the pointer, written straight to the stage. */
  useEffect(() => {
    const stage = stageRef.current;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (prefersReducedMotion() || !fine.matches) return undefined;

    let frame = 0;
    let tx = 0;
    let ty = 0;
    let x = 0;
    let y = 0;
    const tick = () => {
      frame = 0;
      x += (tx - x) * 0.09;
      y += (ty - y) * 0.09;
      stage.style.setProperty("--lean-y", `${(x * LEAN).toFixed(2)}deg`);
      stage.style.setProperty("--lean-x", `${(-y * LEAN).toFixed(2)}deg`);
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.002) {
        frame = requestAnimationFrame(tick);
      }
    };
    const aim = (nx, ny) => {
      tx = nx;
      ty = ny;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onMove = (event) => {
      const box = stage.getBoundingClientRect();
      aim(
        ((event.clientX - box.left) / box.width - 0.5) * 2,
        ((event.clientY - box.top) / box.height - 0.5) * 2
      );
    };
    const onLeave = () => aim(0, 0);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.style.removeProperty("--lean-x");
      stage.style.removeProperty("--lean-y");
    };
  }, []);

  const show = (index) => {
    setTurned(true);
    setFront(index);
  };
  const turn = () => show((front + 1) % pages.length);

  const onPointerDown = (event) => {
    drag.current = { x: event.clientX, turned: false };
  };
  const onPointerMove = (event) => {
    const d = drag.current;
    if (!d || d.turned) return;
    if (Math.abs(event.clientX - d.x) > TURN) {
      d.turned = true;
      turn();
    }
  };
  const onClick = (event, index) => {
    // A drag that turned the page is not also a click; a click on the sheet
    // behind brings it forward instead of opening the file.
    if (drag.current?.turned || index !== front) event.preventDefault();
    if (!drag.current?.turned && index !== front) show(index);
    drag.current = null;
  };

  return (
    <div className="ybz-cv__doc">
      <div
        className="ybz-cv__sheets"
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
      >
        <div className="ybz-cv__stack" data-turned={turned ? "" : undefined}>
          {pages.map((src, i) => (
            <a
              key={src}
              href={`${pdf}#page=${i + 1}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ybz-cv__sheet"
              role={i === front ? undefined : "button"}
              data-place={i === front ? "front" : "behind"}
              draggable="false"
              onClick={(event) => onClick(event, i)}
              aria-label={
                i === front
                  ? `Open the PDF at page ${i + 1}`
                  : `Bring page ${i + 1} to the front`
              }
            >
              <img
                src={src}
                alt={`${name} CV, page ${i + 1} of ${pages.length}`}
                width="992"
                height="1404"
                draggable="false"
              />
            </a>
          ))}
        </div>
      </div>
      <p className="ybz-meta ybz-cv__doc-note" aria-live="polite">
        Page {two(front + 1)} of {two(pages.length)}
        <span aria-hidden="true"> · the sheet behind turns the page</span>
      </p>
    </div>
  );
};

Sheets.propTypes = {
  /** The page renders, in order. */
  pages: PropTypes.arrayOf(PropTypes.string).isRequired,
  pdf: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
};

export default Sheets;
