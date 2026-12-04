/**
 * What turns the ring of certificates (CertificateRing.jsx, and THE CV PAGE in
 * index.css). The cards stand on a cylinder seen from outside, the nearest one
 * facing the reader. Like the globe of work and the About page's logos, it is
 * driven by hand:
 *
 *   drift   it turns on its own, slowly, and does not stop under the pointer
 *   push    a sideways drag or a sideways wheel turns it, and each push adds
 *           to the last; left alone it eases back to its own pace
 *   hold    the Pause button (or a step with the arrows) holds it still
 *   glide   a step, a filter or a click on a card at the back brings one card
 *           to the front
 *
 * Nothing here is React state: each frame writes one transform to the ring,
 * and one to each card only while the ring is re-forming after a filter.
 */

const DRIFT = 40; // px a second along the ring's face
const EASE_OFF = 0.55; // per second: how slowly a push dies away
const TOP_SPEED = 3200; // px a second
const WHEEL = 2.5; // px a second gained per px of sideways wheel
const SLOP = 5; // px a pointer may move and still be a click
const VIEW = 1800; // px: the stage's perspective (the same number is in the CSS)
const TILT = -5; // degrees: the ring is seen from a little above
const GAP = 0.09; // of a card's width, between cards
const TIGHT = 1.15; // of a card's width: the smallest radius
const DEG = 180 / Math.PI;

/* The equivalent of `to` nearest to `from`, so a card takes the short way. */
const near = (from, to) => from + ((((to - from) % 360) + 540) % 360) - 180;

export const startRing = (stage, { onFront, onPick }) => {
  const ring = stage.querySelector(".ybz-cv__ring");
  const cards = [...ring.children].map((el) => ({
    el,
    id: el.dataset.id,
    at: 0, // degrees round the ring, now
    to: 0, // where it is going
    slot: -1, // its place among the cards shown, or -1
    away: null,
  }));

  let count = 0; // cards shown
  let step = 0; // degrees between two of them
  let radius = 0; // px, now
  let radiusTo = 0;
  let spin = 0; // degrees: the ring's turn
  let glide = null; // degrees: a turn it is being brought to
  let push = 0; // px a second, on top of the drift
  let held = null; // { id, x, t, moved, speed, carried, card }
  let stopped = false;
  let frozen = false; // a certificate is open over the page
  let seen = false;
  let forming = true; // cards are still travelling to their places
  let frame = 0;
  let last = 0;
  let front = -1;

  const cap = (value) => Math.max(-TOP_SPEED, Math.min(TOP_SPEED, value));

  const measure = () => {
    const width = cards[0]?.el.offsetWidth || 0;
    if (!width || !count) return;
    const pitch = width * (1 + GAP);
    radiusTo =
      count >= 3
        ? Math.max(width * TIGHT, pitch / (2 * Math.tan(Math.PI / count)))
        : width * TIGHT;
    if (!radius) radius = radiusTo;
    forming = true;
  };

  /* Which cards are on the ring, in order. The card at the front stays there
     if it is still shown; otherwise the first card comes round. */
  const setShown = (ids, { instant = false } = {}) => {
    const keep = cards.find((card) => card.slot === front && card.slot >= 0);
    count = ids.length;
    step = count ? 360 / count : 0;
    for (const card of cards) {
      card.slot = ids.indexOf(card.id);
      if (card.slot < 0) continue;
      card.to = near(card.at, card.slot * step);
      if (instant) card.at = card.to;
    }
    measure();
    const slot = keep && keep.slot >= 0 ? keep.slot : 0;
    glide = near(spin, -slot * step);
    push = 0;
    front = -1;
    if (instant) {
      radius = radiusTo;
      spin = glide;
      glide = null;
      if (radius) paint(); // before it is seen: the cards are in their places
    }
    run();
  };

  const paint = () => {
    // A card shows its face while the reader is on the outer side of it.
    const limit = Math.acos(radius / (VIEW + radius)) * DEG;
    for (const card of cards) {
      if (card.slot < 0) continue;
      if (forming) {
        card.el.style.transform = `rotateY(${card.at.toFixed(3)}deg) translateZ(${radius.toFixed(1)}px)`;
      }
      const facing = Math.abs(near(0, card.at + spin));
      const away = facing > limit;
      if (away !== card.away) {
        card.away = away;
        card.el.toggleAttribute("data-away", away);
      }
    }
    ring.style.transform = `rotateX(${TILT}deg) translateZ(${(-radius).toFixed(1)}px) rotateY(${spin.toFixed(3)}deg)`;

    if (!count) return;
    const now = ((Math.round(-spin / step) % count) + count) % count;
    if (now !== front) {
      front = now;
      for (const card of cards) {
        card.el.toggleAttribute("data-front", card.slot === front);
      }
      onFront?.(front);
    }
  };

  const tick = (now) => {
    frame = 0;
    if (!count || !radius) return; // nothing to turn yet
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    const ease = 1 - Math.exp(-dt * 6);

    let landed = false;
    if (forming) {
      let moving = Math.abs(radiusTo - radius) > 0.5;
      radius = moving ? radius + (radiusTo - radius) * ease : radiusTo;
      for (const card of cards) {
        if (card.slot < 0) continue;
        if (Math.abs(card.to - card.at) > 0.05) {
          card.at += (card.to - card.at) * ease;
          moving = true;
        } else card.at = card.to;
      }
      landed = !moving; // this frame still writes every card to its place
    }

    if (glide !== null) {
      spin += (glide - spin) * ease;
      if (Math.abs(glide - spin) < 0.02) {
        spin = glide;
        glide = null;
      }
    } else if (!(held && held.moved)) {
      const pace = (stopped ? 0 : -DRIFT) + push;
      spin += ((pace * dt) / radius) * DEG;
      push *= Math.exp(-dt * EASE_OFF);
      if (Math.abs(push) < 0.5) push = 0;
    }
    paint();
    if (landed) forming = false;
    run();
  };
  const run = () => {
    if (!frame && seen && !frozen) frame = requestAnimationFrame(tick);
  };

  const setStopped = (value) => {
    stopped = value;
    if (stopped) push = 0;
    stage.toggleAttribute("data-stopped", stopped);
  };

  /* Bring one of the cards shown to the front. */
  const bring = (slot) => {
    if (!count) return;
    glide = near(spin, -slot * step);
    push = 0;
    run();
  };
  const stepBy = (by) => {
    if (!count) return;
    const from =
      glide === null ? Math.round(-spin / step) : Math.round(-glide / step);
    glide = -(from + by) * step;
    push = 0;
    run();
  };

  const onDown = (event) => {
    if (event.button > 0) return;
    const el = event.target.closest?.(".ybz-cv__cert");
    held = {
      id: event.pointerId,
      x: event.clientX,
      t: event.timeStamp,
      moved: false,
      speed: 0,
      carried: push,
      card: cards.find((card) => card.el === el) || null,
    };
  };
  const onMove = (event) => {
    if (!held || event.pointerId !== held.id) return;
    const dx = event.clientX - held.x;
    if (!held.moved) {
      if (Math.abs(dx) < SLOP) return;
      held.moved = true;
      glide = null;
      stage.setPointerCapture?.(held.id);
      stage.setAttribute("data-dragging", "");
    }
    const dt = Math.max(1, event.timeStamp - held.t) / 1000;
    held.speed = held.speed * 0.6 + (dx / dt) * 0.4;
    held.x = event.clientX;
    held.t = event.timeStamp;
    spin += (dx / radius) * DEG; // the card under the hand follows the hand
    paint();
  };
  const onUp = (event) => {
    if (!held || event.pointerId !== held.id) return;
    const { moved, speed, carried, t, card } = held;
    held = null;
    stage.removeAttribute("data-dragging");
    if (moved) {
      // A hand that came to rest before letting go adds nothing.
      push = cap(carried + (event.timeStamp - t > 120 ? 0 : speed));
    } else if (event.type === "pointerup" && card && card.slot >= 0) {
      // A card facing the reader opens; one at the back comes round first.
      if (card.away) bring(card.slot);
      else onPick?.(card.id);
    }
    last = 0;
    run();
  };

  const onWheel = (event) => {
    // Shift turns an up-and-down wheel into a sideways one.
    const sideways = event.deltaX || (event.shiftKey ? event.deltaY : 0);
    const mostlyVertical =
      !event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX);
    if (!sideways || mostlyVertical) return; // the page scrolls as usual
    event.preventDefault(); // or the browser reads it as "go back"
    glide = null;
    push = cap(push - sideways * WHEEL);
    run();
  };

  const watcher = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    last = 0;
    run();
  });
  const resizer = new ResizeObserver(() => {
    measure();
    if (radiusTo) radius = radiusTo;
    run();
  });

  stage.addEventListener("pointerdown", onDown);
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerup", onUp);
  stage.addEventListener("pointercancel", onUp);
  stage.addEventListener("wheel", onWheel, { passive: false });
  watcher.observe(stage);
  resizer.observe(stage);

  return {
    setShown,
    setStopped,
    stepBy,
    bring,
    /* A certificate is open over the page: the ring waits behind it. */
    setFrozen: (value) => {
      frozen = value;
      last = 0;
      run();
    },
    destroy: () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      resizer.disconnect();
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
      stage.removeEventListener("wheel", onWheel);
      stage.removeAttribute("data-stopped");
      stage.removeAttribute("data-dragging");
    },
  };
};
