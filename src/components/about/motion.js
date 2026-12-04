import { prefersReducedMotion } from "../../utils/scroll";

/**
 * What moves on the About page (pages/About.jsx, and THE ABOUT PAGE in
 * index.css). When motion is allowed the page is marked `data-live`, and each
 * element marked `data-reveal` gets `data-in` the first time it enters the
 * viewport; the title's letters are CSS that only runs under `data-live`, and
 * the two lines of logos are driven by startLogoDrift, below.
 *
 * Under prefers-reduced-motion nothing starts: the page is laid out complete,
 * and the logos stand in one still row.
 */
export const startAboutMotion = (root) => {
  if (prefersReducedMotion()) return () => {};
  root.dataset.live = "";

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.dataset.in = "";
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );
  const targets = [...root.querySelectorAll("[data-reveal]")];
  targets.forEach((el) => observer.observe(el));

  return () => {
    observer.disconnect();
    delete root.dataset.live;
    targets.forEach((el) => delete el.dataset.in);
  };
};

const DRIFT = 40; // px a second: the lines' own pace
const EASE_OFF = 0.55; // per second: how slowly a push dies away
const TOP_SPEED = 3200; // px a second
const WHEEL = 2.5; // px a second gained per px of sideways wheel
const SLOP = 5; // px a pointer may move and still be a click

/**
 * The two lines of logos. They drift opposite ways and never stop for a
 * pointer passing over them. A sideways drag or a sideways wheel pushes the
 * line under the pointer, and each push adds to the last, so it can be driven
 * faster and faster; left alone it eases back to its own pace. A click (a
 * press that does not drag) stops both lines, and the next one starts them.
 *
 * `onStopped` is told when a click changes that, so the page's Pause button
 * can say the same thing. Returns `setStopped` for the button, and `destroy`.
 */
export const startLogoDrift = (section, onStopped) => {
  const nothing = { setStopped: () => {}, destroy: () => {} };
  if (prefersReducedMotion()) return nothing;

  const lines = [...section.querySelectorAll(".ybz-ab__line")].map((el) => ({
    el,
    track: el.querySelector(".ybz-ab__track"),
    way: el.hasAttribute("data-reverse") ? 1 : -1,
    x: 0,
    push: 0, // px a second, on top of the drift
    half: 0, // the width of one of the track's two identical halves
  }));
  if (!lines.length) return nothing;

  let stopped = false;
  let seen = true;
  let frame = 0;
  let last = 0;
  let held = null; // { line, id, x, t, moved, speed, carried }

  const cap = (value) => Math.max(-TOP_SPEED, Math.min(TOP_SPEED, value));
  const place = (line) => {
    if (line.half > 0) {
      line.x %= line.half;
      if (line.x > 0) line.x -= line.half;
    }
    line.track.style.transform = `translate3d(${line.x.toFixed(2)}px,0,0)`;
  };
  const measure = () => {
    for (const line of lines) {
      line.half = line.track.scrollWidth / 2;
      place(line);
    }
  };

  const tick = (now) => {
    frame = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    for (const line of lines) {
      if (held?.line === line && held.moved) continue; // it follows the hand
      line.x += ((stopped ? 0 : DRIFT * line.way) + line.push) * dt;
      line.push *= Math.exp(-dt * EASE_OFF);
      if (Math.abs(line.push) < 0.5) line.push = 0;
      place(line);
    }
    run();
  };
  const run = () => {
    if (!frame && seen) frame = requestAnimationFrame(tick);
  };

  const setStopped = (value) => {
    stopped = value;
    if (stopped) for (const line of lines) line.push = 0;
    section.toggleAttribute("data-stopped", stopped);
  };

  const lineOf = (target) => lines.find((line) => line.el.contains(target));

  const onDown = (event) => {
    if (event.button > 0) return;
    const line = lineOf(event.target);
    if (!line) return;
    held = {
      line,
      id: event.pointerId,
      x: event.clientX,
      t: event.timeStamp,
      moved: false,
      speed: 0,
      carried: line.push, // what it already had: the new push adds to it
    };
  };
  const onMove = (event) => {
    if (!held || event.pointerId !== held.id) return;
    const dx = event.clientX - held.x;
    if (!held.moved) {
      if (Math.abs(dx) < SLOP) return;
      held.moved = true;
      held.line.el.setPointerCapture?.(held.id);
      section.setAttribute("data-dragging", "");
    }
    const dt = Math.max(1, event.timeStamp - held.t) / 1000;
    held.speed = held.speed * 0.6 + (dx / dt) * 0.4;
    held.x = event.clientX;
    held.t = event.timeStamp;
    held.line.x += dx;
    place(held.line);
  };
  const onUp = (event) => {
    if (!held || event.pointerId !== held.id) return;
    const { line, moved, speed, carried, t } = held;
    held = null;
    section.removeAttribute("data-dragging");
    if (moved) {
      // A hand that came to rest before letting go adds nothing.
      const flick = event.timeStamp - t > 120 ? 0 : speed;
      line.push = cap(carried + flick);
    } else if (event.type === "pointerup") {
      setStopped(!stopped);
      onStopped?.(stopped);
    }
  };

  const onWheel = (event) => {
    // Shift turns an up-and-down wheel into a sideways one.
    const sideways = event.deltaX || (event.shiftKey ? event.deltaY : 0);
    const mostlyVertical =
      !event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX);
    if (!sideways || mostlyVertical) return; // the page scrolls as usual
    const line = lineOf(event.target);
    if (!line) return;
    event.preventDefault(); // or the browser reads it as "go back"
    line.push = cap(line.push - sideways * WHEEL);
  };

  const watcher = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    last = 0;
    run();
  });
  const resizer = new ResizeObserver(measure);

  const box = section.querySelector(".ybz-ab__lines");
  box.addEventListener("pointerdown", onDown);
  box.addEventListener("pointermove", onMove);
  box.addEventListener("pointerup", onUp);
  box.addEventListener("pointercancel", onUp);
  box.addEventListener("wheel", onWheel, { passive: false });
  watcher.observe(section);
  lines.forEach((line) => resizer.observe(line.track));
  measure();
  run();

  return {
    setStopped,
    destroy: () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      resizer.disconnect();
      box.removeEventListener("pointerdown", onDown);
      box.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerup", onUp);
      box.removeEventListener("pointercancel", onUp);
      box.removeEventListener("wheel", onWheel);
      section.removeAttribute("data-stopped");
      section.removeAttribute("data-dragging");
      lines.forEach((line) => {
        line.track.style.transform = "";
      });
    },
  };
};
