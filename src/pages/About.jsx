import { useLayoutEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { formatPeriod } from "../utils/formatPeriod";
import Seo from "../components/Seo";
import { siteMeta } from "../config/seo";
import { BRAND } from "../config/brand";
import {
  experienceTimeline,
  leadershipRoles,
  volunteering,
} from "../data/experience";
import GoldRule from "../components/GoldRule";
import RoleList from "../components/RoleList";
import { StackLine, TextLink } from "../components/ui";
import { startAboutMotion, startLogoDrift } from "../components/about/motion";

/**
 * The About page, in the order of one reference (a studio's About): the
 * position and the person, the experience as a table over a photograph, how
 * the work is done, the organisations that run the software as two lines of
 * logos moving opposite ways, and a gallery.
 *
 * The motion is THE ABOUT PAGE in index.css and components/about/motion.js:
 * the title rises a letter at a time, blocks and rows rise as they enter the
 * viewport, the logos drift (and can be pushed by hand, or stopped with a
 * click), and a photograph takes its colour under the pointer. Without motion
 * it is the same page, still.
 */

/**
 * Evidence before opinion: each habit names a mechanism rather than an
 * adjective.
 */
const principles = [
  {
    label: "The boundary comes first",
    copy: "Where a responsibility ends decides more than which framework holds it. Get the seam wrong and every later choice pays interest on it.",
  },
  {
    label: "State belongs on the server",
    copy: "In SafeStay, contract signing is a state machine in the API. The app and the console render state rather than own it; the case study walks through why.",
  },
  {
    label: "Reversibility over correctness",
    copy: "A decision I can undo in a day is worth more than one I am 90% sure about, so I price the rollback before arguing the design.",
  },
  {
    label: "Publish the reasoning, not the result",
    copy: "A migration that worked teaches nothing on its own. The signal that justified it, and the one that would have stopped it, are the part worth writing down.",
  },
];

// The brand permits the stack in prose and on the About page, where it is a
// searchable detail rather than a claim. Never as a list on an asset.
const toolset = [
  "TypeScript",
  "NestJS",
  "Next.js",
  "React",
  "PostgreSQL",
  "Docker",
  "Node.js / Express.js",
  "MongoDB / Redis",
  "REST & GraphQL APIs",
];

/* The organisations, in two lines: those I have built for or worked in, then
   the community and volunteering ones. The marks are their owners' identities
   and stay as they are. `fill` is a mark that brings its own ground and takes
   the whole tile; `tone: "dark"` is a mark drawn in white; `cap` keeps a small
   file at its own size; an entry with no `src` is set as its name, in type,
   until its mark is added. */
const LOGOS = "/images/about/logos";
const builtFor = [
  { name: "EduShift AI", src: `${LOGOS}/edushift-ai.png` },
  { name: "MindShift MENA", src: `${LOGOS}/mindshift-mena.png` },
  { name: "AutoBusiness", src: `${LOGOS}/autobusiness.jpg`, fill: true },
  {
    name: "MSP Tech Club, Capital University",
    src: `${LOGOS}/msp-tech-club.png`,
    fill: true,
  },
  {
    name: "IEEE Helwan Student Branch",
    src: `${LOGOS}/ieee-helwan.png`,
    cap: 100,
  },
  { name: "RoboTech ASU", src: `${LOGOS}/robotech-asu.jpg`, fill: true },
];
const community = [
  { name: "ALPHA ASU", src: `${LOGOS}/alpha-asu.png` },
  {
    name: "Global Entrepreneurship Festival",
    src: `${LOGOS}/global-entrepreneurship-festival.webp`,
  },
  { name: "ASU Career Center", src: `${LOGOS}/asu-career-center.png` },
  { name: "ALX", src: `${LOGOS}/alx.png`, tone: "dark" },
  { name: "Ain Shams University", src: `${LOGOS}/ain-shams-university.png` },
];
const REPEATS = 2; // sets of logos per half of a line, so a line outruns any screen

/* The gallery, in the reference's mosaic: a wide picture, a pair, a tall one
   beside two, a pair. `at` is where each crop is taken from. */
const PHOTOS = "/images/about/gallery";
const gallery = [
  {
    src: `${PHOTOS}/festival-arch.jpg`,
    alt: `${BRAND.name} under the entrance arch of the Global Entrepreneurship Festival`,
    shape: "wide",
    at: "50% 64%",
  },
  {
    src: "/images/about/profile.jpg",
    alt: `${BRAND.name} at an outdoor conference, holding a delegate badge`,
    at: "50% 18%",
  },
  {
    src: `${PHOTOS}/suit.jpg`,
    alt: `${BRAND.name} in a dark suit`,
    at: "50% 12%",
  },
  {
    src: `${PHOTOS}/circuit-wall.jpg`,
    alt: `${BRAND.name} in front of a wall with a circuit pattern`,
    shape: "tall",
    at: "50% 50%",
  },
  {
    src: `${PHOTOS}/ai-everything-1.jpg`,
    alt: `An illustrated portrait of ${BRAND.name} from AI Everything Middle East and Africa, February 2026`,
    shape: "half",
    at: "50% 30%",
  },
  {
    src: `${PHOTOS}/ai-everything-2.jpg`,
    alt: "A second illustrated portrait from the same event",
    shape: "half",
    at: "50% 26%",
  },
  {
    src: `${PHOTOS}/headshot.jpg`,
    alt: `${BRAND.name}, portrait`,
    at: "50% 20%",
  },
  {
    src: `${PHOTOS}/festival-crowd.jpg`,
    alt: `${BRAND.name} at the Global Entrepreneurship Festival, delegates behind him`,
    at: "50% 78%",
  },
];

const two = (n) => String(n).padStart(2, "0");

/* A section's name, with its number and a short note beside it. */
const Title = ({ number, note, children }) => (
  <div className="ybz-ab__title" data-reveal>
    <h2>{children}</h2>
    <p className="ybz-meta">
      {two(number)}
      {note ? ` · ${note}` : ""}
    </p>
  </div>
);

/* One line of logos. Two identical halves, so the loop has no seam. */
const LogoLine = ({ logos, reverse = false }) => (
  <div className="ybz-ab__line" data-reverse={reverse ? "" : undefined}>
    <ul className="ybz-ab__track">
      {Array.from({ length: REPEATS * 2 }, (_, set) =>
        logos.map((logo) => (
          <li
            key={`${set}-${logo.name}`}
            className="ybz-ab__tile"
            data-copy={set > 0 ? "" : undefined}
          >
            <div
              className="ybz-ab__mark"
              data-fill={logo.fill ? "" : undefined}
              data-tone={logo.tone}
            >
              {logo.src ? (
                <img
                  src={logo.src}
                  alt=""
                  loading="lazy"
                  draggable="false"
                  style={
                    logo.cap
                      ? { maxWidth: logo.cap, maxHeight: logo.cap }
                      : undefined
                  }
                />
              ) : (
                <span>{logo.name}</span>
              )}
            </div>
          </li>
        ))
      )}
    </ul>
  </div>
);

const About = () => {
  const rootRef = useRef(null);
  const driftRef = useRef(null);
  const [stopped, setStopped] = useState(false);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const stopReveals = startAboutMotion(root);
    const drift = startLogoDrift(
      root.querySelector(".ybz-ab__trusted"),
      setStopped
    );
    driftRef.current = drift;
    return () => {
      drift.destroy();
      stopReveals();
    };
  }, []);

  // The button does what a click on the lines does.
  const toggleStopped = () => {
    driftRef.current?.setStopped(!stopped);
    setStopped(!stopped);
  };

  const aboutSchema = [
    {
      "@type": "WebPage",
      "@id": `${siteMeta.siteUrl}/about`,
      url: `${siteMeta.siteUrl}/about`,
      name: `About ${BRAND.name}`,
      description: BRAND.positioning,
      about: {
        "@type": "Person",
        name: BRAND.name,
        jobTitle: BRAND.role,
        worksFor: {
          "@type": "Organization",
          name: BRAND.employer,
        },
      },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: `${siteMeta.siteUrl}/`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "About",
          item: `${siteMeta.siteUrl}/about`,
        },
      ],
    },
  ];

  return (
    <>
      <Seo
        title="About"
        description={BRAND.positioning}
        keywords={["about", "software engineer", "NestJS", "Next.js"]}
        url="/about"
        schema={aboutSchema}
      />

      <div className="ybz-ab" ref={rootRef}>
        {/* The position and the person. */}
        <section className="ybz-ab__about">
          <header className="ybz-ab__top">
            <h1 className="ybz-ab__head" aria-label="About">
              {"About".split("").map((letter, i) => (
                <span key={i} aria-hidden="true" style={{ "--i": i }}>
                  {letter}
                </span>
              ))}
            </h1>
            <GoldRule className="ybz-ab__marker" />
          </header>

          <div className="ybz-ab__cols">
            <p className="ybz-ab__note ybz-meta" data-reveal>
              {BRAND.name}
              <br />
              {BRAND.role}
            </p>

            <div className="ybz-ab__content">
              <div data-reveal style={{ "--i": 1 }}>
                <p className="ybz-ab__label">Position</p>
                <p className="ybz-ab__claim">
                  {BRAND.role} at {BRAND.employer}.
                  <br />
                  Founder of SafeStay.
                </p>
                <p className="ybz-ab__sub">
                  Engineering that earns its complexity.
                </p>
              </div>

              <div className="ybz-ab__text" data-reveal style={{ "--i": 3 }}>
                <p>
                  I build production software: APIs that carry real traffic,
                  front-ends that survive contact with real users, and the
                  boundaries between them.
                </p>
                <p>
                  Currently a software engineer at {BRAND.employer}, working
                  full-stack across {BRAND.stackShort}, and building SafeStay.
                  Since September 2025 I have been shipping, breaking and
                  repairing systems in production.
                </p>
                <p>
                  Each case study on this site walks through the decisions
                  inside one system: what it had to solve, what I chose, and
                  what that choice prevents. If you are hiring, the CV has the
                  dates and the details.
                </p>
              </div>

              <div className="ybz-ab__small" data-reveal style={{ "--i": 5 }}>
                <StackLine items={toolset} />
                <p className="ybz-source">
                  Next on the list: .NET and MAUI, Spring Boot, and embedded
                  firmware, chosen because they force different trade-offs than
                  the ones I already know how to make.
                </p>
              </div>

              <figure className="ybz-ab__portrait" data-reveal>
                <img
                  src="/images/about/profile.jpg"
                  alt={BRAND.name}
                  width="1280"
                  height="1599"
                />
              </figure>
            </div>
          </div>
        </section>

        {/* The experience, as a table over a photograph. */}
        <section className="ybz-ab__band" aria-labelledby="ab-experience">
          <div className="ybz-ab__band-bg" aria-hidden="true" />
          <div className="ybz-ab__cols">
            <div className="ybz-ab__title" data-reveal>
              <h2 id="ab-experience">Experience</h2>
              <p className="ybz-meta">01 · Most recent first</p>
            </div>

            <div>
              <dl className="ybz-ab__rows">
                {experienceTimeline.map((entry) => (
                  <div
                    key={`${entry.title}-${entry.period}`}
                    className="ybz-ab__row"
                    data-reveal
                  >
                    <dt>
                      {formatPeriod(entry.period)}
                      <span>{entry.companyLabel}</span>
                    </dt>
                    <dd>
                      {entry.role}
                      <span>{entry.detail}</span>
                      <span className="ybz-ab__row-source">{entry.source}</span>
                      {entry.link && (
                        <TextLink to={entry.link} className="mt-3">
                          Read the case study
                        </TextLink>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>

              <details className="group pt-6" data-reveal>
                <summary className="ybz-link min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">
                    Show leadership and volunteering (
                    {leadershipRoles.length + volunteering.length} roles)
                  </span>
                  <span className="hidden group-open:inline">
                    Hide leadership and volunteering
                  </span>
                </summary>
                <div className="grid gap-8 pt-6 md:grid-cols-2">
                  <RoleList
                    eyebrow="Leadership and community"
                    roles={leadershipRoles}
                  />
                  <RoleList eyebrow="Volunteering" roles={volunteering} />
                </div>
              </details>
            </div>
          </div>
        </section>

        {/* How the work is done. */}
        <section className="ybz-ab__habits">
          <div className="ybz-ab__cols">
            <Title number={2} note="Four habits">
              How I work
            </Title>
            <dl className="ybz-ab__rows">
              {principles.map((principle, i) => (
                <div
                  key={principle.label}
                  className="ybz-ab__row ybz-ab__row--habit"
                  data-reveal
                >
                  <dt>
                    {principle.label}
                    <span>{two(i + 1)}</span>
                  </dt>
                  <dd>
                    <span>{principle.copy}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* The organisations: two lines of logos, moving opposite ways. */}
        <section className="ybz-ab__trusted" aria-labelledby="ab-trusted">
          <div className="ybz-ab__trusted-head">
            <div className="ybz-ab__title" data-reveal>
              <h2 id="ab-trusted">Trusted by</h2>
              <p className="ybz-meta">
                03 · Organisations I have built for, worked in or volunteered
                with
              </p>
            </div>
            <button
              type="button"
              className="ybz-ab__pause"
              onClick={toggleStopped}
              aria-pressed={stopped}
            >
              {stopped ? (
                <Play size={16} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Pause size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
              {stopped ? "Play" : "Pause"}
            </button>
          </div>

          <ul className="sr-only">
            {[...builtFor, ...community].map((logo) => (
              <li key={logo.name}>{logo.name}</li>
            ))}
          </ul>
          <div className="ybz-ab__lines" aria-hidden="true" data-reveal>
            <LogoLine logos={builtFor} />
            <LogoLine logos={community} reverse />
          </div>
          <p className="ybz-ab__hint ybz-meta" aria-hidden="true">
            Drag or scroll sideways to push a line · click to stop
          </p>
        </section>

        {/* The gallery. */}
        <section className="ybz-ab__gallery" aria-labelledby="ab-gallery">
          <Title number={4} note="Events and portraits">
            <span id="ab-gallery">Gallery</span>
          </Title>
          <ul className="ybz-ab__grid">
            {gallery.map((photo) => (
              <li
                key={photo.src}
                className="ybz-ab__photo"
                data-shape={photo.shape}
                data-reveal
              >
                <img
                  src={photo.src}
                  alt={photo.alt}
                  loading="lazy"
                  style={{ objectPosition: photo.at }}
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
};

export default About;
