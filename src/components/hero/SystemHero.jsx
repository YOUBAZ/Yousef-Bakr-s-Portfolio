import { useCallback, useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import CoverImage from "../ui/CoverImage";
import { scrollToY } from "../../utils/scroll";

/**
 * The Home hero: a model of one shipped system, and the decisions inside it.
 *
 * The model (hero/systemScene.js, three.js) is pinned under the header while
 * the copy scrolls past it: first the page's claim, then one stop per
 * decision. Scroll position drives the camera, so the reader moves through
 * the system at their own speed; nothing plays on a timer and nothing takes
 * over the scroll. The wheel is only paced here (`data-scroll-pace`,
 * utils/scroll.js), so the camera cannot be thrown past a stop unseen.
 *
 * The copy is ordinary flow content and is complete without the model. With
 * no WebGL the model is replaced by the case study's own diagram, and under
 * reduced motion each stop is a still drawing with no travel between them.
 */

const plateau = (t) => {
  // Hold each stop while its copy is centred; travel in the middle of the gap.
  const x = Math.min(1, Math.max(0, (t - 0.2) / 0.6));
  return x * x * (3 - 2 * x);
};

const pad = (n) => String(n).padStart(2, "0");

const SystemHero = ({ children, system, stops }) => {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const anchorRef = useRef(null);
  const labelRefs = useRef({});
  const stepRefs = useRef([]);
  const sceneRef = useRef(null);

  const [active, setActive] = useState(0);
  /* loading → ready, or → static when WebGL is not available. */
  const [mode, setMode] = useState("loading");

  /** Where the reader is, as a stop index with a fraction. */
  const measure = useCallback(() => {
    const stage = stageRef.current;
    const steps = stepRefs.current.filter(Boolean);
    if (!stage || steps.length === 0) return null;

    const stageRect = stage.getBoundingClientRect();
    // Wide: the copy passes over the model, so read it at the model's centre.
    // Narrow: the model is a band above the copy, so read at the centre of
    // what is left below it. The breakpoint is the one in index.css.
    const overlaid = window.matchMedia("(min-width: 1280px)").matches;
    const line = overlaid
      ? stageRect.top + stageRect.height / 2
      : (stageRect.bottom + window.innerHeight) / 2;

    const centres = steps.map((step) => {
      const rect = step.getBoundingClientRect();
      return rect.top + rect.height / 2;
    });

    let progress = centres.length - 1;
    if (line <= centres[0]) progress = 0;
    else {
      for (let i = 0; i < centres.length - 1; i++) {
        if (line < centres[i + 1]) {
          progress =
            i + plateau((line - centres[i]) / (centres[i + 1] - centres[i]));
          break;
        }
      }
    }
    return { progress, centres, line };
  }, []);

  /* Scroll drives the model. */
  useEffect(() => {
    let frame = 0;
    const sync = () => {
      frame = 0;
      const measured = measure();
      if (!measured) return;
      sceneRef.current?.setProgress(measured.progress);
      setActive(Math.round(measured.progress));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [measure]);

  /* The model loads after the copy has painted: three.js is its own chunk. */
  useEffect(() => {
    let cancelled = false;
    let scene = null;

    import("./systemScene.js")
      .then(({ createSystemScene }) => {
        if (cancelled) return;
        scene = createSystemScene(canvasRef.current, {
          stage: stageRef.current,
          anchor: anchorRef.current,
          labels: labelRefs.current,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches,
        });
        sceneRef.current = scene;
        const measured = measure();
        if (measured) scene.setProgress(measured.progress);
        setMode("ready");
      })
      .catch(() => {
        // No WebGL, or the chunk did not arrive. The copy does not need it.
        if (!cancelled) setMode("static");
      });

    return () => {
      cancelled = true;
      sceneRef.current = null;
      scene?.dispose();
    };
  }, [measure]);

  const goTo = (index) => {
    const measured = measure();
    if (!measured) return;
    scrollToY(window.scrollY + measured.centres[index] - measured.line);
  };

  const setLabel = (key) => (element) => {
    if (element) labelRefs.current[key] = element;
    else delete labelRefs.current[key];
  };

  const names = ["Overview", ...stops.map((stop) => stop.label)];

  return (
    <section className="ybz-hero" data-mode={mode} data-scroll-pace="1.1">
      <div ref={stageRef} className="ybz-hero__stage">
        <div className="ybz-hero__frame">
          <div ref={anchorRef} className="ybz-hero__anchor" />
        </div>

        <div
          role="img"
          aria-label={system.description}
          className="ybz-hero__model"
        >
          <canvas ref={canvasRef} className="ybz-hero__canvas" />
          <div aria-hidden="true">
            {system.labels.map((label) => (
              <p
                key={label.key}
                ref={setLabel(label.key)}
                className="ybz-hero__label"
                data-side={label.side || "right"}
              >
                <span className="ybz-hero__label-role">{label.role}</span>
                <span className="ybz-hero__label-name">{label.name}</span>
              </p>
            ))}
          </div>
        </div>

        <div className="ybz-hero__strip">
          <nav
            aria-label={`${system.name} decisions`}
            className="ybz-hero__index"
          >
            {names.map((name, index) => (
              <button
                key={name}
                type="button"
                onClick={() => goTo(index)}
                aria-current={index === active ? "step" : undefined}
                className="ybz-hero__stop"
              >
                <span>{pad(index)}</span>
                <span className="ybz-hero__stop-name">{name}</span>
              </button>
            ))}
          </nav>
          <p className="ybz-hero__note">{system.note}</p>
        </div>
      </div>

      <div className="ybz-hero__steps">
        <div
          ref={(element) => {
            stepRefs.current[0] = element;
          }}
          className="ybz-hero__step ybz-hero__step--intro"
        >
          <div className="ybz-hero__copy ybz-hero__copy--intro">{children}</div>
        </div>

        {mode === "static" && (
          <figure className="ybz-hero__fallback">
            <CoverImage src={system.diagram} alt={system.description} />
          </figure>
        )}

        {stops.map((stop, index) => (
          <article
            key={stop.title}
            ref={(element) => {
              stepRefs.current[index + 1] = element;
            }}
            className="ybz-hero__step"
          >
            <div className="ybz-hero__copy">
              <p className="ybz-meta">
                Decision {pad(index + 1)} of {pad(stops.length)} · {system.name}
              </p>
              <h2 className="ybz-display-2 mt-4">{stop.title}</h2>
              <p className="ybz-body mt-5">{stop.body}</p>
              <dl className="ybz-hero__result">
                <dt className="ybz-meta">Result</dt>
                <dd>{stop.outcome}</dd>
              </dl>
              {index === stops.length - 1 && system.footer}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

SystemHero.propTypes = {
  /** The page's own opening: label, h1, marker, lede, actions. */
  children: PropTypes.node.isRequired,
  system: PropTypes.shape({
    name: PropTypes.string.isRequired,
    /** What the model shows, for a reader who cannot see it. */
    description: PropTypes.string.isRequired,
    note: PropTypes.string.isRequired,
    /** The still diagram used when the model cannot run. */
    diagram: PropTypes.string.isRequired,
    labels: PropTypes.arrayOf(
      PropTypes.shape({
        key: PropTypes.string.isRequired,
        role: PropTypes.string.isRequired,
        name: PropTypes.string.isRequired,
        side: PropTypes.oneOf(["right", "up"]),
      })
    ).isRequired,
    footer: PropTypes.node,
  }).isRequired,
  stops: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      body: PropTypes.string.isRequired,
      outcome: PropTypes.string.isRequired,
    })
  ).isRequired,
};

export default SystemHero;
