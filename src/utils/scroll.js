/**
 * One place that moves the page. Lenis smooths wheel scrolling when motion is
 * allowed (SmoothScroll mounts it); everything that scrolls by code goes
 * through here, so it works the same with Lenis and without it.
 *
 * It also decides how the wheel feels, in three ways:
 *
 *   normal   everywhere by default: the wheel moves the page by what it sends
 *   paced    inside an element marked `data-scroll-pace="<viewports a second>"`
 *            the page cannot be thrown faster than that, so a transition that
 *            scroll drives is seen and not skipped. A gentle scroll is not
 *            changed. A hard one is not lost either: what the pace holds back
 *            is kept and played out at that pace, so the page feels heavy
 *            there, not stuck
 *   rests    a part of a page can name positions the page should not be left
 *            standing between (addRest): when the reader lets go there, the
 *            page is carried on to the end of the move it was making. What
 *            is left of the swipe that started it adds nothing more; pushing
 *            back turns the page round
 *
 * Touch scrolling stays native and is never paced. None of this runs under
 * reduced motion or while the tour is moving the page.
 */
let lenis = null;

/** How fast the page closes on where the wheel sent it (Lenis `lerp`). */
export const LERP = 0.11;
const RATE = LERP * 60; // a second: speed = distance still to go × RATE
const PAUSE = 120; // ms without a wheel event: the hand has let go
const IDLE = 160; // ms without a scroll event: the page has stopped
const KEPT = 0.7; // viewports of wheel a paced part keeps to play out, at most
const SPAN = 150; // ms of wheel events the wheel's rate is read over

export const setLenis = (instance) => {
  lenis = instance;
};

/**
 * Tells a wheel that is being turned from the momentum of a push that has
 * already done its work. A trackpad goes on sending a swipe long after the
 * fingers have left it; once a swipe has been answered (`spend`), what is left
 * of it is `spent` until the wheel stops, turns back or is pushed again. A
 * wheel that is still being turned, at a rate that is not dying away, is not
 * momentum.
 *
 * The rate is read over a stretch of events, never from one: a browser merges
 * wheel events that queue up, and a merged one looks like a push.
 */
export const wheelTail = () => {
  const sent = []; // the last events, as [time, size in px]
  let at = -1e6; // when the wheel last sent anything
  let way = 0; // the way of the push that has been spent, or 0
  let tail = null; // what the wheel was sending when the answer was complete
  let peak = 0; // the fastest this push has been, px a ms

  const rate = (now) => {
    let sum = 0;
    for (const [time, size] of sent) if (now - time <= SPAN) sum += size;
    return sum / SPAN;
  };

  return {
    /** Note a wheel event; true if it is only spent momentum. `hold` is true
        while the answer to the push is still under way. */
    spent(event, hold = false) {
      const now = event.timeStamp;
      if (now - at > PAUSE) {
        // The wheel had stopped: this is a new push.
        sent.length = 0;
        peak = 0;
        way = 0;
      }
      at = now;
      const unit =
        event.deltaMode === 1
          ? 33
          : event.deltaMode === 2
            ? window.innerHeight
            : 1;
      sent.push([now, Math.abs(event.deltaY) * unit]);
      while (now - sent[0][0] > SPAN) sent.shift();
      const here = rate(now);
      peak = Math.max(peak, here);
      if (!way) return false;
      if (Math.sign(event.deltaY) !== way) {
        way = 0;
        return false;
      }
      if (hold) return true;
      if (!tail) {
        tail = { at: now, rate: here, low: here };
        return true;
      }
      tail.low = Math.min(tail.low, here);
      const pushed = here > Math.max(0.25, tail.low * 1.6);
      const turning =
        now - tail.at > 320 && here > Math.max(0.1, tail.rate * 0.8);
      if (!pushed && !turning) return true;
      way = 0;
      peak = here;
      return false;
    },
    /** The push the wheel is sending (if it is sending) has been answered. */
    spend(direction) {
      way = performance.now() - at < 250 ? direction : 0;
      tail = null;
    },
    reset() {
      way = 0;
    },
    /** The push has died down to a trickle: the hand has let go. */
    dying() {
      return peak >= 0.3 && rate(at) < Math.max(0.12, peak * 0.25);
    },
  };
};

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Scroll the page to `y` pixels. `immediate` jumps; otherwise it glides.
 * `lock` holds the wheel until the glide arrives, `duration` (seconds) sets
 * its length and `easing` its curve; these need Lenis and are ignored
 * without it.
 */
export const scrollToY = (
  y,
  { immediate = false, lock = false, duration, easing } = {}
) => {
  const jump = immediate || prefersReducedMotion();
  carrying.way = 0;
  kept = 0;
  if (lenis) {
    lenis.scrollTo(Math.max(0, y), {
      immediate: jump,
      force: true,
      lock,
      ...(duration && !jump ? { duration } : {}),
      ...(duration && easing && !jump ? { easing } : {}),
    });
  } else
    window.scrollTo({
      top: Math.max(0, y),
      behavior: jump ? "auto" : "smooth",
    });
};

/* ---------- rests ---------- */

const rests = new Set();
const guards = new Set();
const carrying = { way: 0, until: 0 }; // the page is being carried to a rest
let kept = 0; // px of wheel a paced part is holding back, still to be played

/**
 * Name positions the page should not be left standing between.
 * `rest(y, way, from)` is asked where the page should stop when it is about
 * to stop at `y`, having moved `way` (1 down, -1 up) since it last stood
 * still at `from`. It answers `{ y, base, per }`: where to, and how long the
 * carry takes (`base` seconds plus `per` seconds a pixel still to go); or
 * null when `y` is a fine place to stand. Returns the function that takes it
 * away again.
 */
export const addRest = (rest) => {
  rests.add(rest);
  return () => rests.delete(rest);
};

/**
 * Watch every wheel event before it moves the page. `guard(event)` answering
 * false swallows the event. Returns the function that takes it away again.
 */
export const addWheelGuard = (guard) => {
  guards.add(guard);
  return () => guards.delete(guard);
};

const touring = () => Boolean(document.documentElement.dataset.tour);

/* From a standing start or a moving one to a stop: a curve that leaves at the
   speed the page already has (`slope`, in distances per duration). */
const carryCurve = (slope) => (t) =>
  slope * (t * t * t - 2 * t * t + t) + (3 * t * t - 2 * t * t * t);

/** Carry the page from `from` (moving at `speed` px a second) on to a rest. */
const carry = (to, from, speed) => {
  const distance = to.y - from;
  if (Math.abs(distance) < 2) return false;
  const seconds = (to.base || 0.4) + (to.per || 0) * Math.abs(distance);
  kept = 0;
  carrying.way = Math.sign(distance);
  carrying.until = performance.now() + seconds * 1000 + 100;
  const along = Math.max(0, speed * Math.sign(distance));
  const slope = Math.min(2.5, (along * seconds) / Math.abs(distance));
  lenis.scrollTo(Math.max(0, to.y), {
    duration: seconds,
    easing: carryCurve(slope),
    onComplete: () => {
      carrying.way = 0;
    },
  });
  return true;
};

const beingCarried = () =>
  carrying.way !== 0 && performance.now() < carrying.until;

const restFor = (y, way, from) => {
  for (const rest of rests) {
    const to = rest(y, way, from);
    if (to) return to;
  }
  return null;
};

/* ---------- the wheel ---------- */

let wheelWay = 0;
let wheelFrom = 0; // where the page stood when the wheel began to move it
let wheelAt = -1e6;
let wheelTimer = 0;
let playing = 0;
const wheel = wheelTail();

/* The hand has let go of the wheel: if the page is heading for a place it
   should not stand in, it is carried on from where it is, at the speed it has. */
const afterWheel = () => {
  if (!lenis || touring() || lenis.isLocked || lenis.isStopped) return false;
  if (beingCarried()) return false;
  const to = restFor(lenis.targetScroll + kept, wheelWay, wheelFrom);
  if (!to) return false;
  const from = lenis.animatedScroll;
  if (!carry(to, from, (lenis.targetScroll - from) * RATE)) return false;
  // What the wheel still sends of this push has been answered.
  wheel.spend(carrying.way);
  return true;
};

const paceHere = () => {
  const middle = window.innerHeight / 2;
  for (const zone of document.querySelectorAll("[data-scroll-pace]")) {
    const box = zone.getBoundingClientRect();
    if (box.top <= middle && box.bottom >= middle)
      return Number(zone.dataset.scrollPace) || 0;
  }
  return 0;
};

/* The longest lead a pace allows. The page moves at (what is left to go) ×
   RATE, so a top speed is a longest lead: the wheel may not put the page
   further ahead of itself than this. */
const leadFor = (pace) => (pace * window.innerHeight) / RATE;

/* Play out what a paced part held back, as fast as its pace allows. */
const play = () => {
  playing = 0;
  if (!lenis || lenis.isLocked || lenis.isStopped || touring()) kept = 0;
  if (Math.abs(kept) < 0.5) {
    kept = 0;
    return;
  }
  const way = Math.sign(kept);
  const pace = paceHere();
  const lead = (lenis.targetScroll - lenis.animatedScroll) * way;
  // Out of the paced part, the rest goes as the wheel sent it.
  const give = pace
    ? Math.min(Math.abs(kept), Math.max(0, leadFor(pace) - lead))
    : Math.abs(kept);
  if (give > 0.5) {
    const before = lenis.targetScroll;
    lenis.scrollTo(before + way * give, { programmatic: false, lerp: LERP });
    // The end of the page: there is nowhere to play the rest.
    kept = lenis.targetScroll === before ? 0 : kept - way * give;
  }
  if (kept) playing = requestAnimationFrame(play);
};

/**
 * Lenis asks this before each wheel event moves the page (its `virtualScroll`
 * option). False means the event is not to move anything.
 */
export const governWheel = (data) => {
  const { event } = data;
  if (event.type !== "wheel" || event.ctrlKey) return true;
  const swallow = () => {
    if (event.cancelable) event.preventDefault();
    return false;
  };
  for (const guard of guards) if (guard(event) === false) return swallow();
  if (!lenis || touring()) return true;
  if (!data.deltaY || Math.abs(data.deltaY) < Math.abs(data.deltaX))
    return true;

  const way = Math.sign(data.deltaY);
  const spent = wheel.spent(event, beingCarried());
  if (beingCarried() && way !== carrying.way) carrying.way = 0; // turned back
  if (spent) return swallow();

  if (lenis.isScrolling !== "smooth") wheelFrom = lenis.animatedScroll;
  wheelWay = way;
  wheelAt = performance.now();
  window.clearTimeout(wheelTimer);
  if (rests.size > 0) {
    // The hand has let go when the wheel stops, or sooner, when a swipe has
    // died down to a trickle.
    if (wheel.dying() && afterWheel()) return swallow();
    wheelTimer = window.setTimeout(afterWheel, PAUSE);
  }

  if (kept && Math.sign(kept) !== wheelWay) kept = 0; // turning back
  const pace = paceHere();
  if (!pace || lenis.isLocked || lenis.isStopped) return true;
  const most = leadFor(pace);
  const lead = (lenis.targetScroll - lenis.animatedScroll) * wheelWay;
  const size = Math.abs(data.deltaY);
  // What the pace has room for goes through; the rest is kept and played
  // out behind it, in order.
  const pass = kept ? 0 : Math.min(size, Math.max(0, most - lead));
  if (pass < size) {
    const limit = KEPT * window.innerHeight;
    kept = wheelWay * Math.min(limit, Math.abs(kept) + size - pass);
    if (!playing) playing = requestAnimationFrame(play);
  }
  if (pass < 0.5) return swallow();
  data.deltaY = wheelWay * pass;
  return true;
};

/**
 * Follow the page while it is moved by something other than the wheel (the
 * keys, the scrollbar, a finger): when it stops between two rests it is
 * carried to one. SmoothScroll starts this with Lenis; returns the stop.
 */
export const watchRests = () => {
  let lastY = window.scrollY;
  let from = lastY; // where the page stood before it began to move
  let way = 0;
  let timer = 0;
  let touching = false;

  const settle = () => {
    if (!lenis || touching || touring() || lenis.isLocked) return;
    // The wheel has its own, earlier, moment (afterWheel).
    if (performance.now() - wheelAt < 500) return;
    const y = window.scrollY;
    const to = restFor(y, way, from);
    if (to) carry(to, y, 0);
  };
  const onScroll = () => {
    const y = window.scrollY;
    if (y !== lastY) way = y > lastY ? 1 : -1;
    if (!timer) from = lastY;
    lastY = y;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = 0;
      if (rests.size > 0) settle();
    }, IDLE);
  };
  const onTouch = (event) => {
    touching = event.type === "touchstart" || event.touches.length > 0;
    if (!touching) onScroll();
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("touchstart", onTouch, { passive: true });
  window.addEventListener("touchend", onTouch, { passive: true });
  window.addEventListener("touchcancel", onTouch, { passive: true });
  return () => {
    window.clearTimeout(timer);
    window.clearTimeout(wheelTimer);
    cancelAnimationFrame(playing);
    playing = 0;
    kept = 0;
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchend", onTouch);
    window.removeEventListener("touchcancel", onTouch);
  };
};
