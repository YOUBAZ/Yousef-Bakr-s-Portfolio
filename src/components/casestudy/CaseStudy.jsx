import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import PropTypes from "prop-types";
import GoldRule from "../GoldRule";
import { fresh } from "../../config/brand";
import { ClosingCta, CoverImage, Section, SectionHeader } from "../ui";
import { FigureValue } from "../ui/Figure";
import { LighthouseScores, LinkButtons, StackNotes } from "./parts";
import { mergeYPath, startCaseMotion } from "./motion";

/**
 * The page for one product, told in the order a reader asks: what it is, the
 * figures, the decisions inside it, what it does, what it runs on, the rest of
 * the work, and how to get in touch.
 *
 * The motion (motion.js, and THE CASE STUDY in index.css) follows one
 * reference, a single-product page: the product's picture pinned behind the
 * opening while the copy scrolls over it, rows that slide in from either side,
 * a strip of other work that scrolls sideways, and a window in the shape of
 * the Merge Y (BRAND.md section 5) that opens onto the product at the close.
 *
 * Everything shown is in public/data/projects.json. Without motion (reduced
 * motion, or before the script runs) it is the same content in the same
 * order, laid out flat.
 */

const two = (n) => String(n).padStart(2, "0");

/* The static window: the Merge Y at 6px per grid unit, an 18rem square. */
const STILL_WINDOW = mergeYPath(6);

/* A generated cover: the 480px copy on a 1x screen, the full one above it. */
const Cover = ({ src }) => {
  const sources = (path) =>
    `${fresh(path.replace("/images/", "/images/thumbs/"))} 480w, ${fresh(path)} 2560w`;
  const dark = src.replace(/\.png$/, "-dark.png");
  return (
    <>
      <img
        src={fresh(src)}
        srcSet={sources(src)}
        sizes="(min-width: 1440px) 27rem, (min-width: 640px) 30vw, 17rem"
        alt=""
        className="ybz-only-light"
        loading="lazy"
        draggable="false"
      />
      <img
        src={fresh(dark)}
        srcSet={sources(dark)}
        sizes="(min-width: 1440px) 27rem, (min-width: 640px) 30vw, 17rem"
        alt=""
        className="ybz-only-dark"
        loading="lazy"
        draggable="false"
      />
    </>
  );
};
Cover.propTypes = { src: PropTypes.string.isRequired };

/* Corner brackets around a figure. */
const Corners = () => (
  <>
    {["tl", "tr", "bl", "br"].map((corner) => (
      <span
        key={corner}
        className="ybz-cs__corner"
        data-corner={corner}
        aria-hidden="true"
      />
    ))}
  </>
);

/* How many cells a row of the feature grid takes: a few large, then the rest. */
const rowsOf = (count) =>
  count <= 3 ? [count] : [Math.floor(count / 2), Math.ceil(count / 2)];
const spanOf = (index, count) => {
  const [first, rest] = rowsOf(count);
  const inRow = index < first ? first : rest;
  return inRow > 4 ? 3 : 12 / inRow;
};

const CaseStudy = ({ project, others }) => {
  const rootRef = useRef(null);

  useLayoutEffect(
    () => startCaseMotion(rootRef.current),
    [project.id, others.length]
  );

  // The product itself if it is public, otherwise how the system is built.
  const picture = project.screenshot?.src || project.diagram || null;
  const pictureAlt = project.screenshot
    ? `${project.title}, the live product`
    : `${project.title}, how the system is built`;

  const facts = [
    ["Context", project.context],
    ["Engagement", project.engagement],
    ["Timeline", project.timeline],
    ["Status", project.status],
  ].filter(([, value]) => value);

  // The headline figures, then any other figure that is not already there.
  const highlights = project.highlights || [];
  const figures = [
    ...highlights,
    ...(project.users != null
      ? [{ label: "Users", value: String(project.users) }]
      : []),
    ...(project.metrics || []).filter(
      (m) => !highlights.some((h) => h.value === m.value)
    ),
  ];

  const decisions = project.decisions || [];
  const features = project.features || [];

  return (
    <div className="ybz-cs" ref={rootRef} data-world-end="off">
      {/* The opening: the product pinned behind, the copy passing over. */}
      <div className="ybz-cs__stage">
        {picture && (
          <div className="ybz-cs__backdrop" aria-hidden="true">
            <div className="ybz-cs__backdrop-pin">
              <CoverImage src={picture} alt="" />
              <div className="ybz-cs__veil" />
            </div>
          </div>
        )}

        <header className="ybz-cs__kv" data-world="quiet" data-chapter="Intro">
          <nav aria-label="Breadcrumb">
            <Link to="/projects" className="ybz-cs__back">
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
              All projects
            </Link>
          </nav>
          <div className="ybz-cs__kv-foot">
            <div className="ybz-cs__kv-main">
              <p className="ybz-cs__role">
                {[project.role, project.context].filter(Boolean).join(" · ")}
              </p>
              <h1 className="ybz-cs__title">
                <span>{project.title}</span>
              </h1>
              <GoldRule className="mt-6" />
            </div>
            <p className="ybz-cs__cue" aria-hidden="true">
              <span className="ybz-cs__cue-line">
                <span />
              </span>
              Scroll
            </p>
          </div>
        </header>

        <section className="ybz-cs__intro" data-reveal>
          <p className="ybz-cs__tagline ybz-cs__up">
            {project.tagline || project.summary}
          </p>
          <div className="ybz-cs__aside ybz-cs__up" style={{ "--i": 2 }}>
            {project.brief && <p className="ybz-body">{project.brief}</p>}
            {(project.live || project.repo) && (
              <div className="mt-6 flex flex-wrap gap-3">
                <LinkButtons project={project} roll />
              </div>
            )}
          </div>
          {facts.length > 0 && (
            <dl className="ybz-cs__facts ybz-cs__up" style={{ "--i": 4 }}>
              {facts.map(([label, value]) => (
                <div key={label} className="space-y-1">
                  <dt className="ybz-meta">{label}</dt>
                  <dd className="ybz-body text-bone">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        {figures.length > 0 && (
          <section className="ybz-cs__numbers" data-reveal>
            <p className="ybz-section-strip">
              <span className="ybz-section-strip__num" aria-hidden="true" />
              <span>By the numbers</span>
              <span className="ybz-section-strip__line" aria-hidden="true" />
            </p>
            <ul className="ybz-cs__tiles">
              {figures.map((figure, i) => (
                <li
                  key={figure.label}
                  className="ybz-cs__tile ybz-cs__up"
                  style={{ "--i": i }}
                >
                  <Corners />
                  <p className="ybz-figure text-4xl">
                    <FigureValue value={figure.value} />
                  </p>
                  <p className="ybz-meta mt-2">{figure.label}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {decisions.length > 0 && (
          <section
            className="ybz-cs__points"
            data-world="quiet"
            data-chapter="Decisions"
          >
            <SectionHeader
              eyebrow="Engineering"
              title="The decisions inside it"
            />
            {decisions.map((decision, i) => (
              <article
                key={decision.title}
                className="ybz-cs__point"
                data-reveal
              >
                <p
                  className="ybz-cs__point-count ybz-cs__pop"
                  aria-hidden="true"
                >
                  {two(i + 1)} / {two(decisions.length)}
                </p>
                <div className="ybz-cs__point-frame ybz-cs__l">
                  <div className="ybz-cs__point-inner ybz-cs__settle">
                    <span className="ybz-cs__point-num" aria-hidden="true">
                      {two(i + 1)}
                    </span>
                    {decision.outcome && (
                      <div>
                        <p className="ybz-meta">What it prevents</p>
                        <p className="ybz-title mt-2">{decision.outcome}</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="ybz-cs__point-detail ybz-cs__r">
                  <h3 className="ybz-display-2">{decision.title}</h3>
                  <p className="ybz-body mt-4">{decision.body}</p>
                </div>
              </article>
            ))}
          </section>
        )}
      </div>

      {features.length > 0 && (
        <Section data-world="quiet" data-chapter="Features">
          <SectionHeader
            eyebrow="What it does"
            title={
              project.status === "In production"
                ? "Features in production"
                : "Features"
            }
          />
          <ul className="ybz-cs__features">
            {features.map((feature, i) => (
              <li
                key={feature}
                className="ybz-cs__feature"
                style={{ "--span": spanOf(i, features.length) }}
              >
                <span className="ybz-cs__feature-num" aria-hidden="true">
                  {two(i + 1)}
                </span>
                <p className="ybz-body">{feature}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {project.lighthouse && (
        <Section className={features.length > 0 ? "pt-4" : ""}>
          <SectionHeader
            eyebrow="Lighthouse"
            title="How the live site scores"
          />
          <LighthouseScores lighthouse={project.lighthouse} />
        </Section>
      )}

      {project.stackProse && (
        <Section data-world="quiet" data-chapter="Stack" className="pt-4">
          <SectionHeader eyebrow="Stack" title="What it runs on" />
          <StackNotes project={project} diagram />
        </Section>
      )}

      {/* The rest of the work, on one row that the page's scroll moves. */}
      {others.length > 0 && (
        <section
          className="ybz-cs__more"
          data-world="quiet"
          data-chapter="More work"
        >
          <div className="ybz-cs__pin">
            <div className="ybz-cs__marquee" aria-hidden="true">
              <div>
                {Array.from({ length: 6 }, (_, i) => (
                  <span key={i}>Case studies</span>
                ))}
              </div>
            </div>
            <div className="ybz-cs__more-head">
              <SectionHeader
                eyebrow="More work"
                title="The other projects"
                className="mb-0"
              />
            </div>
            <div className="ybz-cs__trackwrap">
              <ol className="ybz-cs__track">
                {others.map((other, i) => (
                  <li key={other.id} className="ybz-cs__card">
                    <Link to={`/projects/${other.id}`}>
                      <span className="ybz-cs__card-cover">
                        <Cover src={other.image} />
                      </span>
                      <span className="ybz-meta mt-4 block">
                        {two(i + 1)} / {two(others.length)}
                        {other.status ? ` · ${other.status}` : ""}
                      </span>
                      <span className="ybz-cs__card-title ybz-title mt-1 block">
                        {other.title}
                      </span>
                      <span className="ybz-cs__card-text ybz-body mt-2">
                        {other.tagline || other.summary}
                      </span>
                    </Link>
                  </li>
                ))}
                <li className="ybz-cs__card ybz-cs__card--all">
                  <Link to="/projects">
                    <span className="ybz-title">All projects</span>
                    <ArrowRight
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              </ol>
            </div>
          </div>
        </section>
      )}

      {/* The close: the Merge Y as a window onto the product. */}
      <section
        className="ybz-cs__close"
        data-world="quiet"
        data-chapter="Contact"
      >
        <div className="ybz-cs__closepin">
          <div className="ybz-cs__closecopy">
            <ClosingCta />
          </div>
          <figure className="ybz-cs__view">
            <div className="ybz-cs__window" style={{ clipPath: STILL_WINDOW }}>
              <CoverImage src={picture || project.image} alt={pictureAlt} />
            </div>
            {project.screenshot?.caption && (
              <figcaption className="ybz-cs__caption ybz-source">
                {project.screenshot.caption}
              </figcaption>
            )}
          </figure>
        </div>
      </section>
    </div>
  );
};

CaseStudy.propTypes = {
  project: PropTypes.object.isRequired,
  /** The other projects, in the order the strip shows them. */
  others: PropTypes.array.isRequired,
};

export default CaseStudy;
