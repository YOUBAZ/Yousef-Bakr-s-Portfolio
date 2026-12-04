import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { BRAND } from "../../config/brand";
import { prefersReducedMotion, scrollToY } from "../../utils/scroll";

/**
 * The persistent world behind every page (world/worldScene.js), the intro
 * that plays on the first visit, and the chapter ruler on the left edge.
 *
 * A page declares chapters by putting `data-world="<pose>"` on its sections,
 * and `data-chapter="<label>"` on the ones the ruler should list. As a
 * chapter's top edge climbs the viewport the world moves from the previous
 * pose to that one: it starts when the edge is 0.85 of the viewport down and
 * takes `data-world-span` viewports of scroll (0.5 unless the chapter says
 * otherwise). A page with no chapters gets the quiet "page" pose, which leaves
 * with the page header.
 *
 * The canvas is decoration: it is hidden from assistive tech, takes no
 * pointer events, and the site is complete without it (no WebGL, no world).
 */

const HEADER = 64;
const MEASURE = 1152; // the page container, 72rem
const START = 0.85; // where on the viewport a chapter's edge starts the move
const SPAN = 0.5;
const PAGE_TRAVEL = 0.6; // as in worldScene.js
const INTRO_KEY = "ybz-intro";

const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (value) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const spanOf = (element) => Number(element.dataset.worldSpan) || SPAN;

/** Where the mark stands on a page without chapters: in the right of the page
    header, inside the container. Null when there is no room beside a
    full-measure headline. */
const pageAnchor = (width) => {
  if (width < 1280) return null;
  const size = Math.min(210, width * 0.145);
  const right = Math.min(width - 64, (width + MEASURE) / 2);
  return { x: right - size * 0.42, y: HEADER + 56 + size / 2, size };
};

/** The intro plays once per visit, on the home page, when motion is allowed. */
const wantsIntro = (pathname) => {
  if (pathname !== "/" || prefersReducedMotion()) return false;
  try {
    return !sessionStorage.getItem(INTRO_KEY);
  } catch {
    return false;
  }
};

const World = () => {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const syncRef = useRef(() => {});
  const elementsRef = useRef([]);
  const { pathname } = useLocation();

  const [chapters, setChapters] = useState([]);
  const [active, setActive] = useState(0);
  const [intro] = useState(() => wantsIntro(pathname));
  const endIntroRef = useRef(() => {});

  /* The intro holds the page back until the mark has drawn itself. Set before
     the first paint, so the page never shows and then hides. */
  useLayoutEffect(() => {
    if (!intro) return undefined;
    const root = document.documentElement;
    root.dataset.intro = "play";
    let cleared = 0;

    const events = ["wheel", "touchstart", "pointerdown", "keydown"];
    const end = () => {
      if (root.dataset.intro !== "play") return;
      root.dataset.intro = "done";
      try {
        sessionStorage.setItem(INTRO_KEY, "1");
      } catch {
        // Private mode: the intro plays again next time.
      }
      cleared = window.setTimeout(() => delete root.dataset.intro, 900);
      events.forEach((name) => window.removeEventListener(name, skip));
    };
    // Any sign that the reader wants to get on with it ends the intro.
    function skip() {
      sceneRef.current?.skipIntro();
      end();
    }
    events.forEach((name) =>
      window.addEventListener(name, skip, { passive: true })
    );
    endIntroRef.current = end;

    // No scene after this long (slow network, no WebGL): show the page.
    const giveUp = window.setTimeout(() => {
      if (!sceneRef.current) end();
    }, 3000);

    return () => {
      window.clearTimeout(giveUp);
      window.clearTimeout(cleared);
      events.forEach((name) => window.removeEventListener(name, skip));
      delete root.dataset.intro;
    };
  }, [intro]);

  /* The scene: three.js arrives as its own chunk, after the page has painted. */
  useEffect(() => {
    let cancelled = false;
    let scene = null;
    import("./worldScene.js")
      .then(({ createWorldScene }) => {
        if (cancelled) return;
        scene = createWorldScene(canvasRef.current, {
          reducedMotion: prefersReducedMotion(),
        });
        sceneRef.current = scene;
        scene.setWord("Work");
        syncRef.current();
        if (document.documentElement.dataset.intro === "play") {
          scene.playIntro(() => endIntroRef.current());
        }
      })
      .catch(() => {
        // No WebGL. The pages do not depend on it; they are told, so that
        // nothing waits on a Y that will not come (see OrbitWorks).
        document.documentElement.dataset.world = "off";
        endIntroRef.current();
      });
    return () => {
      cancelled = true;
      sceneRef.current = null;
      scene?.dispose();
    };
  }, []);

  /* Follow the page's chapters. */
  useEffect(() => {
    let frame = 0;
    let collectFrame = 0;

    const sync = () => {
      frame = 0;
      const scene = sceneRef.current;
      const elements = elementsRef.current;
      const height = window.innerHeight;
      scene?.setScroll(window.scrollY);

      const core = document.querySelector("[data-world-anchor]");
      const box = core?.getBoundingClientRect();
      scene?.setAnchor(
        "works",
        box
          ? {
              x: box.left,
              y: box.top,
              size: Number(core.dataset.worldSize) || 0,
            }
          : null
      );
      scene?.setAnchor("page", pageAnchor(window.innerWidth));

      if (elements.length === 0) {
        // Linear, so the mark moves at the page's own speed.
        scene?.setBlend(
          "page",
          "pageDeep",
          Math.min(1, window.scrollY / (height * PAGE_TRAVEL))
        );
        return;
      }

      // How far each chapter has arrived: 0 not yet, 1 here.
      const arrived = elements.map((element) =>
        clamp(
          (height * START - element.getBoundingClientRect().top) /
            (height * spanOf(element))
        )
      );
      let current = 0;
      arrived.forEach((value, index) => {
        if (value >= 1) current = index;
      });
      const next = current + 1 < elements.length ? current + 1 : current;
      const t = next === current ? 0 : ease(arrived[next]);
      scene?.setBlend(
        elements[current].dataset.world,
        elements[next].dataset.world,
        t
      );

      // The ruler lists only labelled chapters: show the last one reached.
      const reached = t > 0.5 ? next : current;
      let labelled = -1;
      for (let i = 0; i <= reached; i++)
        if (elements[i].dataset.chapter) labelled += 1;
      setActive(Math.max(0, labelled));
    };
    syncRef.current = sync;

    const collect = () => {
      collectFrame = 0;
      // A page's chapters, then the footer, which ends the last of them
      // (unless the page closes on its own picture: data-world-end="off").
      const inMain = [...document.querySelectorAll("#main [data-world]")];
      const end = document.querySelector('#main [data-world-end="off"]')
        ? null
        : document.querySelector("footer[data-world]");
      const elements = inMain.length > 0 && end ? [...inMain, end] : inMain;
      const before = elementsRef.current;
      const same =
        elements.length === before.length &&
        elements.every((el, i) => el === before[i]);
      if (!same) {
        elementsRef.current = elements;
        setChapters(
          elements
            .filter((el) => el.dataset.chapter)
            .map((el) => el.dataset.chapter)
        );
      }
      sync();
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    // Routes are lazy and pages fetch their data, so chapters can arrive late.
    const observer = new MutationObserver(() => {
      if (!collectFrame) collectFrame = requestAnimationFrame(collect);
    });
    const main = document.getElementById("main");
    if (main) observer.observe(main, { childList: true, subtree: true });

    collect();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(collectFrame);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [pathname]);

  const goTo = (index) => {
    const element = elementsRef.current.filter((el) => el.dataset.chapter)[
      index
    ];
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.scrollY;
    // A chapter that takes long to arrive is scrolled to where it has arrived.
    const lead = Math.min(
      HEADER - 2,
      (START - spanOf(element)) * window.innerHeight
    );
    scrollToY(top - lead);
  };

  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" className="ybz-world" />
      {intro && (
        <p aria-hidden="true" className="ybz-loader">
          <span style={{ "--ybz-chars": BRAND.tagline.length }}>
            {BRAND.tagline}
          </span>
        </p>
      )}
      {chapters.length > 1 && (
        <nav aria-label="Chapters" className="ybz-ruler">
          {chapters.map((label, index) => (
            <button
              key={`${label}-${index}`}
              type="button"
              onClick={() => goTo(index)}
              aria-current={index === active ? "step" : undefined}
              className="ybz-ruler__stop"
            >
              <span className="ybz-ruler__tick" aria-hidden="true" />
              <span className="ybz-ruler__label">{label}</span>
            </button>
          ))}
        </nav>
      )}
    </>
  );
};

export default World;
