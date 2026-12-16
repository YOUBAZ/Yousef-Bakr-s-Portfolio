import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { ArrowDown, ArrowLeft, ArrowRight, X } from "lucide-react";
import CoverImage from "../ui/CoverImage";
import StackLine from "../ui/StackLine";
import TextLink from "../ui/TextLink";
import { fresh } from "../../config/brand";
import { addRest, prefersReducedMotion } from "../../utils/scroll";
import { link } from "../world/link.js";

/**
 * The way into the site, and the work in orbit.
 *
 * One pinned stage, in two movements that scroll drives:
 *
 *   the way in   the page's claim (`intro`) fades, the Merge Y in the world
 *                behind turns once and comes to the centre, a giant word
 *                passes behind it, and the cards arrive around it
 *   the orbit    every project and post as a card on a globe that turns once
 *                around the Y, which stands at its core
 *
 * The globe is plain DOM under CSS 3D transforms, so each card is a real
 * button and each image a real image. Cards sit on latitude rings, each ring
 * sized to its circumference so the spacing stays even, and fade as they turn
 * away, which gives the depth without any lighting.
 *
 *   scroll        the way in, then one turn of the globe
 *   drag          turns it by hand, with a little inertia
 *   click a card  brings it to the front and opens it
 *   ← →           step through the open cards;  Esc closes
 *
 * The wheel is paced across the whole stage (`data-scroll-pace`), so neither
 * movement can be thrown past unseen, and the way in is one move: a reader who
 * lets go part of the way through it is carried on to its end, forwards to
 * the globe or back to the claim, whichever way they were going
 * (utils/scroll.js).
 *
 * Under reduced motion nothing turns or flies on its own; the cross-fade,
 * drag, click and keys remain.
 */

const TAU = Math.PI * 2;
const RINGS = [
  { lat: 0, count: 10 },
  { lat: 30, count: 9 },
  { lat: -30, count: 9 },
  { lat: 57, count: 6 },
  { lat: -57, count: 6 },
];
const FILL = 0.82; // how much of its slot a card takes
const SHEET = 0.625; // a card's height over its width: the covers are 16:10
const REST_TILT = -0.12;
const HEADER = 64;
const WAY_IN = 1.1; // viewports of scroll before the globe starts its turn

const rad = (deg) => (deg * Math.PI) / 180;
const pad = (n) => String(n).padStart(2, "0");
const clamp = (value) => Math.min(1, Math.max(0, value));
const smooth = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/**
 * A card's face: the small copy of a generated cover
 * (scripts/build-thumbs.py), in the page's theme.
 */
const Face = ({ src }) => {
  const thumb = src.replace("/images/", "/images/thumbs/");
  return (
    <>
      {/* Lazy, so the copy for the other theme, which CSS hides, is never fetched. */}
      <img
        src={fresh(thumb)}
        alt=""
        className="ybz-only-light"
        loading="lazy"
        draggable="false"
      />
      <img
        src={fresh(thumb.replace(/\.png$/, "-dark.png"))}
        alt=""
        className="ybz-only-dark"
        loading="lazy"
        draggable="false"
      />
    </>
  );
};
Face.propTypes = { src: PropTypes.string.isRequired };

/** The equivalent of `angle` nearest to `near`. */
const nearest = (angle, near) => angle + Math.round((near - angle) / TAU) * TAU;

/**
 * Lay the items out on the rings. Cards take the items in turn, a few apart,
 * so neighbours differ and every item is on the globe at least once.
 */
const layout = (count) => {
  if (count === 0) return [];
  const stride =
    [5, 3, 7, 2, 1].find((n) => n < count && gcd(n, count) === 1) || 1;
  const seen = new Set();
  const cards = [];
  RINGS.forEach((ring, ringIndex) => {
    for (let i = 0; i < ring.count; i++) {
      const item = (cards.length * stride) % count;
      cards.push({
        key: `${ringIndex}-${i}`,
        item,
        lon:
          (i / ring.count) * TAU + (ringIndex % 2 ? TAU / ring.count / 2 : 0),
        lat: rad(ring.lat),
        ring,
        // The first card of each item is the one in the tab order.
        primary: !seen.has(item),
      });
      seen.add(item);
    }
  });
  return cards;
};

const OrbitWorks = ({ items, eyebrow, title, more, intro }) => {
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const introRef = useRef(null);
  const uiRef = useRef(null);
  const viewportRef = useRef(null);
  const arrivalRef = useRef(null);
  const globeRef = useRef(null);
  const cardRefs = useRef([]);
  const openerRef = useRef(null);
  const closeRef = useRef(null);

  const [radius, setRadius] = useState(240);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(null);
  const [arrived, setArrived] = useState(false);

  const cards = useMemo(() => layout(items.length), [items.length]);

  /* Everything that changes per frame lives here, outside React. */
  const motion = useRef({
    offset: 0, // the globe's turn, on top of what scroll gives it
    tilt: REST_TILT,
    velocity: 0,
    scroll: 0,
    wayIn: 0, // 0 at the claim, 1 with the globe in place
    arrived: false,
    dragging: false,
    moved: false,
    lastX: 0,
    lastY: 0,
    focus: null, // the card being brought to the front
    active: 0,
    visible: true,
  });

  /* The globe's size follows the stage. */
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const measure = () => {
      const rect = stage.getBoundingClientRect();
      const wide = rect.width >= 1024;
      setRadius(
        Math.round(
          Math.min(
            rect.width * (wide ? 0.27 : 0.46),
            rect.height * (wide ? 0.43 : 0.3)
          )
        )
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  /* Scroll: first the way in, then one turn of the globe. */
  useEffect(() => {
    const reduced = prefersReducedMotion();
    const onScroll = () => {
      const section = sectionRef.current;
      const stage = stageRef.current;
      if (!section || !stage) return;
      const m = motion.current;
      const rect = section.getBoundingClientRect();
      const scrolled = Math.max(0, HEADER - rect.top);
      const wayIn = WAY_IN * window.innerHeight;
      const travel = rect.height - stage.offsetHeight;
      m.wayIn = clamp(scrolled / wayIn);
      const turn =
        travel > wayIn ? clamp((scrolled - wayIn) / (travel - wayIn)) : 0;
      if (!reduced) m.scroll = -turn * TAU;
      const here = m.wayIn > 0.9;
      if (here !== m.arrived) {
        m.arrived = here;
        setArrived(here);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  /* The way in is never left half made: between the claim and the globe the
     page is carried on to whichever of the two the reader was heading for. */
  useEffect(
    () =>
      addRest((y, way) => {
        const section = sectionRef.current;
        const stage = stageRef.current;
        if (!section || !stage) return null;
        const span = WAY_IN * window.innerHeight;
        if (section.offsetHeight - stage.offsetHeight <= span) return null;
        const start =
          section.getBoundingClientRect().top + window.scrollY - HEADER;
        const p = (y - start) / span;
        if (p <= 0.03 || p >= 0.995) return null;
        const to = way < 0 ? start : start + span;
        return { y: to, base: 0.4, per: 1.3 / span };
      }),
    []
  );

  /* The frame loop: turn, fade the far side, name the card in front. */
  useEffect(() => {
    const reduced = prefersReducedMotion();
    const m = motion.current;
    let frame = 0;
    let last = 0;
    let shown = -1;

    /* The way in, as a function of how far it has gone. With no world behind
       (no WebGL) there is no Y and no word to hold the middle of it, so the
       claim stays longer and the cards come sooner. */
    const stageAt = (progress) => {
      if (progress === shown) return;
      shown = progress;
      const bare = document.documentElement.dataset.world === "off";
      const p = bare ? 0.2 + progress * 0.8 : progress;
      const claim = introRef.current;
      if (claim) {
        const out = bare ? smooth((p - 0.4) / 0.2) : smooth(p / 0.28);
        claim.style.opacity = (1 - out).toFixed(3);
        claim.style.transform = reduced
          ? ""
          : `translate3d(0, ${(-out * 48).toFixed(1)}px, 0)`;
        claim.style.visibility = out >= 1 ? "hidden" : "visible";
      }
      const arrival = arrivalRef.current;
      if (arrival) {
        // The cards come in from beyond the frame and close around the Y.
        const near = smooth((p - 0.42) / 0.58);
        arrival.style.opacity = smooth((p - 0.46) / 0.3).toFixed(3);
        arrival.style.transform = reduced
          ? ""
          : `scale(${(2.6 - 1.6 * near).toFixed(4)})`;
        arrival.style.visibility = p > 0.44 ? "visible" : "hidden";
      }
      const ui = uiRef.current;
      if (ui) {
        ui.style.opacity = smooth((p - 0.8) / 0.2).toFixed(3);
        ui.style.visibility = p > 0.78 ? "visible" : "hidden";
      }
      if (viewportRef.current)
        viewportRef.current.style.pointerEvents = p > 0.9 ? "auto" : "none";
      // The giant word crosses behind the Y while neither the claim nor the
      // globe has the stage.
      link.word = reduced
        ? 0
        : smooth((p - 0.1) / 0.16) * (1 - smooth((p - 0.52) / 0.24));
      link.wordX = 1.15 - 2.3 * clamp((p - 0.08) / 0.7);
    };

    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      if (!m.visible || document.hidden) {
        last = 0;
        link.word = 0;
        shown = -1;
        return;
      }
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      stageAt(m.wayIn);

      if (m.focus) {
        // Bring the chosen card to the centre, the short way round.
        const targetOffset = nearest(-m.focus.lon - m.scroll, m.offset);
        const k = reduced ? 1 : 1 - Math.exp(-dt * 6);
        m.offset += (targetOffset - m.offset) * k;
        m.tilt += (m.focus.lat - m.tilt) * k;
        m.velocity = 0;
      } else if (!m.dragging) {
        m.offset += m.velocity * dt;
        m.velocity *= Math.exp(-dt * 2.4);
        if (!reduced) m.offset -= dt * 0.05; // the globe is never quite still
        m.tilt += (REST_TILT - m.tilt) * (1 - Math.exp(-dt * 2));
      }

      const spin = m.scroll + m.offset;
      link.spin = spin;
      link.tilt = m.tilt - REST_TILT;
      const globe = globeRef.current;
      if (globe) {
        globe.style.transform = `rotateX(${m.tilt.toFixed(4)}rad) rotateY(${spin.toFixed(4)}rad)`;
      }

      const sinTilt = Math.sin(m.tilt);
      const cosTilt = Math.cos(m.tilt);
      let best = -2;
      let front = m.active;
      cards.forEach((card, index) => {
        const element = cardRefs.current[index];
        if (!element) return;
        // How squarely the card faces the reader: 1 is head on, 0 is edge on.
        const facing =
          Math.sin(card.lat) * sinTilt +
          Math.cos(card.lat) * Math.cos(card.lon + spin) * cosTilt;
        // Solid while it faces the reader, so it hides the Y behind it; it
        // fades only at the limb, as it turns away.
        const opacity = smooth((facing - 0.02) / 0.26);
        element.style.opacity = opacity.toFixed(3);
        element.style.visibility = opacity < 0.01 ? "hidden" : "visible";
        element.style.pointerEvents = facing > 0.3 ? "auto" : "none";
        if (facing > best) {
          best = facing;
          front = card.item;
        }
      });
      if (front !== m.active) {
        m.active = front;
        setActive(front);
      }
    };
    frame = requestAnimationFrame(tick);

    const visibility = new IntersectionObserver(([entry]) => {
      m.visible = entry.isIntersecting;
    });
    if (stageRef.current) visibility.observe(stageRef.current);

    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      link.word = 0;
      link.spin = 0;
      link.tilt = 0;
    };
  }, [cards]);

  /* ---------- opening a card ---------- */

  const openItem = useCallback(
    (item, from) => {
      const m = motion.current;
      const spin = m.scroll + m.offset;
      // Of the item's cards, take the one already nearest the front.
      let chosen = null;
      let best = -2;
      for (const card of cards) {
        if (card.item !== item) continue;
        const facing =
          Math.sin(card.lat) * Math.sin(m.tilt) +
          Math.cos(card.lat) * Math.cos(card.lon + spin) * Math.cos(m.tilt);
        if (facing > best) {
          best = facing;
          chosen = card;
        }
      }
      m.focus = from && from.item === item ? from : chosen;
      setOpen(item);
    },
    [cards]
  );

  const close = useCallback(() => {
    motion.current.focus = null;
    setOpen(null);
    openerRef.current?.focus({ preventScroll: true });
  }, []);

  const step = useCallback(
    (delta) => {
      if (open === null) return;
      openItem((open + delta + items.length) % items.length);
    },
    [open, openItem, items.length]
  );

  useEffect(() => {
    if (open === null) return undefined;
    closeRef.current?.focus({ preventScroll: true });
    const startY = window.scrollY;
    const onKey = (event) => {
      if (event.key === "Escape") close();
      else if (event.key === "ArrowRight") step(1);
      else if (event.key === "ArrowLeft") step(-1);
    };
    // Scrolling on is leaving: the card closes behind the reader.
    const onScroll = () => {
      if (Math.abs(window.scrollY - startY) > 120) close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open, close, step]);

  /* ---------- turning it by hand ---------- */

  const onPointerDown = (event) => {
    if (event.button > 0 || open !== null) return;
    const m = motion.current;
    m.dragging = true;
    m.moved = false;
    m.lastX = event.clientX;
    m.lastY = event.clientY;
    m.velocity = 0;
  };
  const onPointerMove = (event) => {
    const m = motion.current;
    if (!m.dragging) return;
    const dx = event.clientX - m.lastX;
    const dy = event.clientY - m.lastY;
    if (!m.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
    if (!m.moved) {
      m.moved = true;
      stageRef.current?.setAttribute("data-dragging", "true");
    }
    m.lastX = event.clientX;
    m.lastY = event.clientY;
    m.offset += dx * 0.005;
    m.tilt = Math.min(0.7, Math.max(-0.7, m.tilt - dy * 0.003));
    m.velocity = dx * 0.12;
  };
  const onPointerUp = () => {
    const m = motion.current;
    if (!m.dragging) return;
    m.dragging = false;
    stageRef.current?.removeAttribute("data-dragging");
    // Let the click that ends a drag be ignored, then forget it.
    setTimeout(() => {
      m.moved = false;
    }, 0);
  };

  const current = items[open ?? active] || items[0];
  const openItemData = open === null ? null : items[open];

  return (
    <section
      ref={sectionRef}
      className="ybz-orbit"
      data-world="kv"
      data-chapter="Intro"
      data-scroll-pace="0.85"
      data-open={open !== null ? "true" : undefined}
    >
      {/* Where the world's Y is on its way to the globe's core: World reads
          this marker's place on the viewport (World.jsx). */}
      <div
        className="ybz-orbit__arrive"
        data-world="works"
        data-chapter="Work"
        data-world-span="1"
        aria-hidden="true"
      />

      <div ref={stageRef} className="ybz-orbit__stage">
        {/* The claim the page opens on. */}
        <div ref={introRef} className="ybz-orbit__intro">
          {intro}
          <p className="ybz-meta ybz-orbit__cue" aria-hidden="true">
            Scroll
            <ArrowDown size={16} strokeWidth={1.75} />
          </p>
        </div>

        <div
          ref={viewportRef}
          className="ybz-orbit__viewport"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {/* The Merge Y in the world behind stands at this point, this tall. */}
          <div
            className="ybz-orbit__core"
            data-world-anchor
            data-world-size={Math.round(radius * 1.2)}
          />
          <div ref={arrivalRef} className="ybz-orbit__arrival">
            <div
              className="ybz-orbit__zoom"
              style={{ perspective: `${radius * 6}px` }}
            >
              <div ref={globeRef} className="ybz-orbit__globe">
                {cards.map((card, index) => {
                  const item = items[card.item];
                  const width =
                    ((TAU * radius * Math.cos(card.lat)) / card.ring.count) *
                    FILL;
                  const height = width * SHEET;
                  return (
                    <button
                      key={card.key}
                      ref={(element) => {
                        cardRefs.current[index] = element;
                      }}
                      type="button"
                      className="ybz-orbit__card"
                      // One card per item is in the tab order; its copies are not.
                      tabIndex={
                        card.primary && arrived && open === null ? 0 : -1
                      }
                      aria-hidden={card.primary ? undefined : "true"}
                      aria-label={`Open ${item.title}`}
                      onClick={(event) => {
                        if (motion.current.moved) return;
                        openerRef.current = event.currentTarget;
                        openItem(card.item, card);
                      }}
                      style={{
                        width: `${width.toFixed(1)}px`,
                        height: `${height.toFixed(1)}px`,
                        margin: `${(-height / 2).toFixed(1)}px 0 0 ${(-width / 2).toFixed(1)}px`,
                        transform: `rotateY(${card.lon.toFixed(4)}rad) rotateX(${(-card.lat).toFixed(4)}rad) translateZ(${radius}px)`,
                      }}
                    >
                      <Face src={item.image} />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div ref={uiRef} className="ybz-orbit__ui">
          <header className="ybz-orbit__head">
            <p className="ybz-section-strip">
              <span className="ybz-section-strip__num" aria-hidden="true" />
              <span>{eyebrow}</span>
              <span className="ybz-section-strip__line" aria-hidden="true" />
              <span className="ybz-section-strip__note">
                {pad((open ?? active) + 1)} / {pad(items.length)}
              </span>
            </p>
            <h2 className="ybz-display-2 mt-5">{title}</h2>
          </header>

          {/* What is in front, named. */}
          {current && (
            <div className="ybz-orbit__caption" aria-live="polite">
              <p className="ybz-meta">{current.meta}</p>
              <p className="ybz-title mt-1">{current.title}</p>
              <p className="ybz-orbit__summary">{current.summary}</p>
            </div>
          )}

          <div className="ybz-orbit__foot">
            <p className="ybz-meta ybz-orbit__hint">
              Drag to turn · click a card to open it
            </p>
            {more}
          </div>
        </div>

        {openItemData && (
          <div
            className="ybz-orbit__detail"
            role="dialog"
            aria-label={openItemData.title}
          >
            <figure className="ybz-orbit__figure">
              <CoverImage src={openItemData.image} alt="" />
            </figure>
            <div className="ybz-orbit__body">
              <p className="ybz-meta">{openItemData.meta}</p>
              <h3 className="ybz-display-2 mt-2">{openItemData.title}</h3>
              <p className="ybz-body mt-3">{openItemData.summary}</p>
              {openItemData.tags.length > 0 && (
                <div className="mt-4">
                  <StackLine items={openItemData.tags} />
                </div>
              )}
              <p className="mt-5">
                <TextLink to={openItemData.link}>
                  {openItemData.action}
                </TextLink>
              </p>
            </div>
            <div className="ybz-orbit__bar">
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                className="ybz-orbit__key"
              >
                <X size={16} strokeWidth={1.75} aria-hidden="true" />
                Close
              </button>
              <span className="ybz-meta">
                {pad(open + 1)} / {pad(items.length)}
              </span>
              <span className="ybz-orbit__steps">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  className="ybz-orbit__key"
                  aria-label="Previous"
                >
                  <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  className="ybz-orbit__key"
                  aria-label="Next"
                >
                  <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </button>
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

OrbitWorks.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      meta: PropTypes.string.isRequired,
      summary: PropTypes.string.isRequired,
      image: PropTypes.string.isRequired,
      link: PropTypes.string.isRequired,
      action: PropTypes.string.isRequired,
      tags: PropTypes.arrayOf(PropTypes.string).isRequired,
    })
  ).isRequired,
  eyebrow: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  /** The link out to the full index, bottom right. */
  more: PropTypes.node,
  /** The claim the page opens on: it has the stage until the reader scrolls. */
  intro: PropTypes.node,
};

export default OrbitWorks;
