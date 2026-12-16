import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ExternalLink,
  Github,
} from "lucide-react";
import GoldRule from "../GoldRule";
import { Button, CoverImage, StackLine } from "../ui";
import { FigureValue } from "../ui/Figure";
import {
  addWheelGuard,
  prefersReducedMotion,
  scrollToY,
  wheelTail,
} from "../../utils/scroll";

/**
 * The projects as a slideshow, one project to a screen, after the reference's
 * service section: the stage is pinned, each project is a board standing at an
 * angle on the left with its copy on the right, and the page's scroll turns
 * one board away as the next swings in. With a wheel or trackpad the page is
 * carried from slide to slide, so one push of the wheel is one project; under
 * a finger it scrolls freely and the nearer slide is on stage. One push means
 * one swipe too: a trackpad goes on sending a swipe's momentum after the
 * fingers have left it, and what is left of the swipe that took a slide is
 * not allowed to take the next one. The up and down arrow keys step a slide
 * each.
 *
 * Every slide is in the document all the time, in order, so a reader who
 * tabs or uses a screen reader reaches all of them; a slide that takes focus
 * is brought onto the stage. The arrows and the rail under the stage move the
 * page to a slide.
 *
 * The styles are THE PROJECT SLIDES in index.css. Without motion (reduced
 * motion, or a viewport too short to hold a slide) it is the same list, flat:
 * a picture and its copy per project, one under the other.
 */

const HEADER = 64;
// A slide needs this much viewport to stand in: its copy beside the board from
// 1024px, under it below.
const minHeight = () => (window.innerWidth >= 1024 ? 680 : 600);
const PUSH = 0.1; // of a step: how far the page must move to change slide
const CATCH = 0.4; // of the viewport: how near the slides take the page
const GLIDE = 1; // seconds the page takes to cross from one slide to the next
const FAST = 160; // px between two scroll events: above this it is a jump
const IDLE = 160; // ms without scroll before a small push is taken back

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const two = (n) => String(n).padStart(2, "0");

/* The product itself if it is public, then how it is built, then its cover. */
const pictureOf = (project) =>
  project.screenshot?.src || project.diagram || project.image;

/* Where the board leads: the case study if there is one, else the proof. */
const targetOf = (project) =>
  project.brief
    ? { to: `/projects/${project.id}` }
    : project.live || project.repo
      ? {
          href: project.live || project.repo,
          target: "_blank",
          rel: "noopener noreferrer",
        }
      : null;

const Board = ({ project }) => {
  const target = targetOf(project);
  const face = (
    <span className="ybz-ps__face">
      <CoverImage src={pictureOf(project)} alt="" />
    </span>
  );
  // The copy beside it carries the same links by name, so the board itself is
  // a pointer target only.
  const shared = {
    className: "ybz-ps__board",
    tabIndex: -1,
    "aria-hidden": true,
  };
  if (!target) return <span className="ybz-ps__board">{face}</span>;
  return target.to ? (
    <Link to={target.to} {...shared}>
      {face}
    </Link>
  ) : (
    <a {...target} {...shared}>
      {face}
    </a>
  );
};
Board.propTypes = { project: PropTypes.object.isRequired };

const Slide = ({ project, index, count, state }) => {
  const highlights = project.highlights || [];
  return (
    <li className="ybz-ps__slide" data-state={state}>
      <div className="ybz-ps__stage">
        <div className="ybz-ps__drift">
          <Board project={project} />
        </div>
      </div>

      <div className="ybz-ps__copy">
        <p className="ybz-meta ybz-ps__up" style={{ "--i": 0 }}>
          {two(index + 1)} / {two(count)}
          {" · "}
          {[project.role, project.status].filter(Boolean).join(" · ")}
        </p>
        <h2 className="ybz-ps__title">
          <span>{project.title}</span>
        </h2>
        <GoldRule className="ybz-ps__rule ybz-ps__up" />
        <p className="ybz-ps__text ybz-body ybz-ps__up" style={{ "--i": 2 }}>
          {project.tagline || project.summary}
        </p>

        {highlights.length > 0 && (
          <dl className="ybz-ps__figures ybz-ps__up" style={{ "--i": 3 }}>
            {highlights.map((h) => (
              <div key={h.label}>
                <dt className="ybz-meta">{h.label}</dt>
                <dd className="ybz-figure">
                  <FigureValue value={h.value} />
                </dd>
              </div>
            ))}
          </dl>
        )}

        <StackLine items={project.tech} className="ybz-ps__stack ybz-ps__up" />

        <div className="ybz-ps__links ybz-ps__up" style={{ "--i": 5 }}>
          {project.brief && (
            <Button to={`/projects/${project.id}`} size="sm" icon={ArrowRight}>
              Case study
            </Button>
          )}
          {project.live && (
            <Button
              href={project.live}
              variant="secondary"
              size="sm"
              icon={ExternalLink}
              iconPosition="start"
            >
              Live
            </Button>
          )}
          {project.repo && (
            <Button
              href={project.repo}
              variant={project.brief ? "secondary" : "primary"}
              size="sm"
              icon={Github}
              iconPosition="start"
            >
              Source
            </Button>
          )}
        </div>
      </div>
    </li>
  );
};
Slide.propTypes = {
  project: PropTypes.object.isRequired,
  index: PropTypes.number.isRequired,
  count: PropTypes.number.isRequired,
  state: PropTypes.oneOf(["before", "current", "after"]).isRequired,
};

const ProjectSlides = ({ projects, chapter }) => {
  const rootRef = useRef(null);
  const goRef = useRef(() => {});
  const [current, setCurrent] = useState(0);
  const count = projects.length;

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (prefersReducedMotion() || count < 2) return undefined;

    const pin = root.querySelector(".ybz-ps__pin");
    const list = root.querySelector(".ybz-ps__list");
    const slides = [...root.querySelectorAll(".ybz-ps__slide")];
    // A wheel or a trackpad settles on a slide. A finger does not: the page
    // keeps the place the hand left it, and the nearer slide is on stage.
    const settles = window.matchMedia("(hover: hover) and (pointer: fine)");

    let live = false;
    let shown = 0; // the slide on stage
    let rested = 0; // the slide the page is on, or on its way to
    let outside = true; // the page was last seen above or below the slides
    let gliding = false; // the page is being carried to a slide
    let flung = false; // the page was last seen moving in jumps
    let glideTo = 0;
    let lastY = window.scrollY;
    let frame = 0;
    let idle = 0;
    const tail = wheelTail();

    const start = () =>
      root.getBoundingClientRect().top + window.scrollY - HEADER;
    const travel = () => root.offsetHeight - pin.offsetHeight;
    const stopOf = (index) => start() + (index * travel()) / (count - 1);

    const show = (index) => {
      if (index === shown) return;
      shown = index;
      setCurrent(index);
    };

    const update = () => {
      frame = 0;
      if (!live) return;
      const run = travel();
      if (run <= 0) return;
      const at = clamp((window.scrollY - start()) / run) * (count - 1);
      // How far each board is from its own stop, in steps: it leans with it.
      slides.forEach((slide, i) => {
        slide.style.setProperty("--d", clamp(at - i, -1, 1).toFixed(3));
      });
      show(settles.matches && !outside ? rested : Math.round(at));
    };

    /* Carry the page to a slide. The slide changes at once; the wheel is held
       until the page arrives, so one push is one slide. */
    const glide = (index) => {
      rested = clamp(index, 0, count - 1);
      outside = false;
      flung = false;
      glideTo = stopOf(rested);
      show(rested);
      const far = Math.abs(glideTo - window.scrollY);
      if (far < 2) return;
      gliding = true;
      tail.spend(Math.sign(glideTo - window.scrollY));
      // A short way back to a slide is a short glide, so the wheel is not
      // held for a second over a few pixels.
      const step = travel() / (count - 1);
      scrollToY(glideTo, {
        lock: true,
        duration: GLIDE * clamp(far / step, 0.4, 1),
      });
    };

    /* What is left of a swipe that has taken its slide is swallowed, until the
       wheel stops or is pushed again; a wheel that is still being turned goes
       on to the next slide (wheelTail in utils/scroll.js). */
    const momentum = (event) => {
      if (!live || !settles.matches || outside) tail.reset();
      return !tail.spent(event, gliding);
    };

    /* The arrow keys move the page by less than it takes to change slide, so
       on their own they would only nudge it and be taken back. */
    const onKey = (event) => {
      const way =
        event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      if (!way || !live || !settles.matches || outside) return;
      if (event.defaultPrevented || event.altKey || event.ctrlKey) return;
      if (event.metaKey || event.shiftKey) return;
      if (event.target.closest?.("input, textarea, select, [contenteditable]"))
        return;
      const next = rested + way;
      if (next < 0 || next > count - 1) return; // off the end: the page scrolls on
      event.preventDefault();
      glide(next);
    };

    const steer = () => {
      const y = window.scrollY;
      const step = y - lastY;
      lastY = y;
      if (!live || !settles.matches) return;
      const run = travel();
      if (run <= 0) return;
      if (gliding) {
        if (Math.abs(y - glideTo) < 2) gliding = false;
        return;
      }
      // A jump (the End key, a dragged scrollbar) is going somewhere else:
      // it is left alone, and the page settles when it stops.
      if (Math.abs(step) > FAST) {
        flung = true;
        return;
      }
      const from = start();
      const lead = window.innerHeight * CATCH;
      if (y < from - 1) {
        // Above the slides: coming down, the first one takes the page.
        if (step > 0 && y > from - lead) glide(0);
        else outside = true;
        return;
      }
      if (y > from + run + 1) {
        if (step < 0 && y < from + run + lead) glide(count - 1);
        else outside = true;
        return;
      }
      const at = ((y - from) / run) * (count - 1);
      if (outside || flung) {
        glide(Math.round(at));
        return;
      }
      const moved = at - rested;
      if (moved > PUSH) glide(Math.max(rested + 1, Math.round(at)));
      else if (moved < -PUSH) glide(Math.min(rested - 1, Math.round(at)));
    };

    /* The page has stopped. Between two slides it goes to one: back to the
       slide it was on after a small push, to the nearer one after a jump. */
    const settle = () => {
      gliding = false;
      if (!live || !settles.matches) return;
      const run = travel();
      const from = start();
      const y = window.scrollY;
      if (run <= 0 || y < from - 1 || y > from + run + 1) {
        outside = true;
        flung = false;
        return;
      }
      const at = ((y - from) / run) * (count - 1);
      glide(outside || flung ? Math.round(at) : rested);
    };

    const onScroll = () => {
      steer();
      if (!frame) frame = requestAnimationFrame(update);
      clearTimeout(idle);
      idle = setTimeout(settle, IDLE);
    };

    const measure = () => {
      const next = window.innerHeight >= minHeight();
      if (next !== live) {
        live = next;
        root.toggleAttribute("data-live", live);
        if (!live) {
          slides.forEach((slide) => slide.style.removeProperty("--d"));
        }
      }
      onScroll();
    };

    /* A slide that takes focus while off stage is brought onto it. */
    const onFocus = (event) => {
      if (!live) return;
      const index = slides.indexOf(event.target.closest(".ybz-ps__slide"));
      if (index < 0 || index === shown) return;
      glide(index);
    };

    goRef.current = (index) => {
      const target = clamp(index, 0, count - 1);
      if (!live) {
        slides[target]?.scrollIntoView({ block: "start" });
        return;
      }
      glide(target);
    };

    const unguard = addWheelGuard(momentum);
    list.addEventListener("focusin", onFocus);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    measure();
    update();

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(idle);
      unguard();
      list.removeEventListener("focusin", onFocus);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      root.removeAttribute("data-live");
      slides.forEach((slide) => slide.style.removeProperty("--d"));
      goRef.current = () => {};
    };
  }, [count]);

  const shown = Math.min(current, count - 1);

  return (
    <section
      className="ybz-ps"
      ref={rootRef}
      data-world="leave"
      data-chapter={chapter}
      aria-label="Projects, one to a slide"
      style={{ "--n": count }}
    >
      <div className="ybz-ps__pin">
        <ol className="ybz-ps__list">
          {projects.map((project, i) => (
            <Slide
              key={project.id ?? project.title}
              project={project}
              index={i}
              count={count}
              state={i < shown ? "before" : i > shown ? "after" : "current"}
            />
          ))}
        </ol>

        <div className="ybz-ps__bar">
          <div className="ybz-ps__steps">
            <button
              type="button"
              className="ybz-ps__step"
              onClick={() => goRef.current(shown - 1)}
              disabled={shown === 0}
              aria-label="Previous project"
            >
              <ArrowUp size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ybz-ps__step"
              onClick={() => goRef.current(shown + 1)}
              disabled={shown === count - 1}
              aria-label="Next project"
            >
              <ArrowDown size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          <p className="ybz-ps__count ybz-figure" aria-live="polite">
            {two(shown + 1)}
            <span> / {two(count)}</span>
            <span className="sr-only">: {projects[shown]?.title}</span>
          </p>
          <ol className="ybz-ps__rail">
            {projects.map((project, i) => (
              <li key={project.id ?? project.title}>
                <button
                  type="button"
                  onClick={() => goRef.current(i)}
                  aria-current={i === shown ? "true" : undefined}
                  aria-label={`${two(i + 1)}, ${project.title}`}
                  title={project.title}
                >
                  <span aria-hidden="true" />
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
};

ProjectSlides.propTypes = {
  /** The projects, in the order they are shown. */
  projects: PropTypes.array.isRequired,
  /** The label on the chapter ruler. */
  chapter: PropTypes.string,
};

export default ProjectSlides;
