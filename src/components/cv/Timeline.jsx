import { useEffect, useMemo, useRef, useState } from "react";
import { formatPeriod } from "../../utils/formatPeriod";
import { prefersReducedMotion, scrollToY } from "../../utils/scroll";
import { TextLink } from "../ui";
import { KINDS, records } from "./records";

/**
 * The record: every role on one axis of years. The rail on the left stays in
 * view (from 1024px) with the filters, the dates of the entry being read and
 * the axis (a tick for each role, the year marked where it changes); the
 * entries scroll past on the right like the face of a drum, the
 * one at the reading line flat and full, the ones above and below turned away
 * and dimmed. A mark on the axis follows the entry being read, and a click on
 * a point of the axis brings its entry to the reading line.
 *
 * The page scrolls as it always does: nothing here holds or redirects it.
 * Styles: THE CV PAGE in index.css. Under reduced motion the entries are a
 * flat list and only the rail's readout follows the scroll.
 */

const two = (n) => String(n).padStart(2, "0");
const FOCUS = 0.46; // of the viewport: the reading line
const clamp = (value) => Math.max(-1, Math.min(1, value));
const labelOf = (kind) => KINDS.find((k) => k.id === kind)?.label;

const Timeline = () => {
  const listRef = useRef(null);
  const sectionRef = useRef(null);
  const chosen = useRef(false); // a filter was just pressed
  const [kind, setKind] = useState("all");
  const [active, setActive] = useState(0);

  const shown = useMemo(
    () => records.filter((record) => kind === "all" || record.kind === kind),
    [kind]
  );
  const current = shown[Math.min(active, shown.length - 1)];

  useEffect(() => {
    const list = listRef.current;
    const live = !prefersReducedMotion();
    list.toggleAttribute("data-live", live);
    const entries = [...list.children];
    let frame = 0;
    let at = -1;

    const update = () => {
      frame = 0;
      const height = window.innerHeight;
      const line = height * FOCUS;
      // The drum is tighter where the rail is pinned beside it.
      const reach = height * (window.innerWidth >= 1024 ? 0.5 : 0.85);
      let nearest = 0;
      let least = Infinity;
      entries.forEach((entry, i) => {
        const box = entry.getBoundingClientRect();
        const off = (box.top + box.height / 2 - line) / reach;
        if (Math.abs(off) < least) {
          least = Math.abs(off);
          nearest = i;
        }
        if (!live) return;
        const t = clamp(off);
        entry.style.setProperty("--t", t.toFixed(3));
        entry.style.setProperty("--a", Math.abs(t).toFixed(3));
      });
      if (nearest !== at) {
        at = nearest;
        setActive(nearest);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    // A filter pressed from down the list: the shorter list starts again at
    // its first entry, instead of leaving the reader past its end.
    if (chosen.current) {
      chosen.current = false;
      const first = entries[0];
      if (first && sectionRef.current.getBoundingClientRect().top < 0) {
        const box = first.getBoundingClientRect();
        scrollToY(
          window.scrollY + box.top + box.height / 2 - window.innerHeight * FOCUS
        );
      }
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [shown]);

  /* Bring an entry to the reading line. */
  const goTo = (index) => {
    const entry = listRef.current?.children[index];
    if (!entry) return;
    const box = entry.getBoundingClientRect();
    scrollToY(
      window.scrollY + box.top + box.height / 2 - window.innerHeight * FOCUS
    );
  };

  return (
    <section
      className="ybz-cv__record"
      ref={sectionRef}
      data-world="leave"
      data-chapter="Record"
      aria-labelledby="cv-record"
    >
      <div className="ybz-cv__rail">
        <div className="ybz-cv__title">
          <h2 id="cv-record">The record</h2>
          <p className="ybz-meta">
            01 · {two(records.length)} roles on one axis
          </p>
        </div>

        <div className="ybz-cv__filters" role="group" aria-label="Show">
          {[{ id: "all", label: "All" }, ...KINDS].map((option) => (
            <button
              key={option.id}
              type="button"
              className="ybz-filter"
              aria-pressed={kind === option.id}
              onClick={() => {
                chosen.current = option.id !== kind;
                setKind(option.id);
              }}
            >
              {option.label}
              <span>
                {two(
                  option.id === "all"
                    ? records.length
                    : records.filter((r) => r.kind === option.id).length
                )}
              </span>
            </button>
          ))}
        </div>

        {current && (
          <div className="ybz-cv__readout" aria-hidden="true">
            <p className="ybz-figure">{formatPeriod(current.period)}</p>
            <p className="ybz-meta">
              {two(Math.min(active, shown.length - 1) + 1)} /{" "}
              {two(shown.length)} · {labelOf(current.kind)}
            </p>
          </div>
        )}

        <ol className="ybz-cv__axis" aria-hidden="true">
          {shown.map((record, i) => (
            <li
              key={record.key}
              className="ybz-cv__tick"
              data-kind={record.kind}
              data-on={record === current ? "" : undefined}
            >
              {record.year !== shown[i - 1]?.year && (
                <span className="ybz-cv__year">{record.year}</span>
              )}
              <button
                type="button"
                tabIndex={-1}
                onClick={() => goTo(i)}
                title={`${record.role}, ${record.org}`}
              />
            </li>
          ))}
        </ol>
      </div>

      <ol className="ybz-cv__entries" ref={listRef}>
        {shown.map((record, i) => (
          <li
            key={record.key}
            className="ybz-cv__entry"
            data-on={i === Math.min(active, shown.length - 1) ? "" : undefined}
          >
            <p className="ybz-meta">
              {formatPeriod(record.period)} · {labelOf(record.kind)}
            </p>
            <h3 className="ybz-cv__role">{record.role}</h3>
            {record.org && <p className="ybz-cv__org">{record.org}</p>}
            {record.detail && <p className="ybz-body">{record.detail}</p>}
            {record.source && <p className="ybz-source">{record.source}</p>}
            {record.link && (
              <TextLink to={record.link} className="mt-3">
                Read the case study
              </TextLink>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
};

export default Timeline;
