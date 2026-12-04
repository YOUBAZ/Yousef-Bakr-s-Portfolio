import { Fragment, useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import Seo from "../components/Seo";
import { siteMeta } from "../config/seo";
import { BRAND, PROOF_STACK } from "../config/brand";
import GoldRule from "../components/GoldRule";
import { FigureValue } from "../components/ui/Figure";
import SystemHero from "../components/hero/SystemHero";
import OrbitWorks from "../components/orbit/OrbitWorks";
import {
  Button,
  ClosingCta,
  Section,
  SectionHeader,
  SourceLink,
  TextLink,
} from "../components/ui";

/* The home page is a walk through one world (components/world): each section
   below names the pose the Merge Y takes behind it with `data-world`, and the
   label the chapter ruler gives it with `data-chapter`. */

/* BRAND.md section 10, the one-liner, broken where the highlight should.
   The hyphen is a non-breaking one: "trade-off" stays on one row. */
const STATEMENT = [
  "Software engineer who ships production systems",
  "and explains every trade\u2011off",
  "in time, risk and users.",
];

const year = (date) => new Date(date).getUTCFullYear();

/* Everything published, as the globe's cards: the projects, then the posts. */
const toItems = (projects, posts) => [
  ...projects.map((project) => ({
    id: `project-${project.id}`,
    title: project.title,
    meta: `Project · ${project.status || project.year}`,
    summary: project.tagline || project.summary,
    image: project.image,
    link: `/projects/${project.id}`,
    action: project.status ? "Read the case study" : "Open the project",
    tags: (project.tech || []).slice(0, 4),
  })),
  ...posts.map((post) => ({
    id: `post-${post.id}`,
    title: post.title,
    meta: `Writing · ${year(post.publishDate)}`,
    summary: post.description,
    image: post.featuredImage,
    link: `/blog/${post.id}`,
    action: "Read the post",
    tags: (post.tags || []).slice(0, 4),
  })),
];

/* The hero's model and its stops. Every part and every sentence is published
   on the SafeStay case study (public/data/projects.json); the model draws
   nothing that is not there. */
const heroSystem = {
  name: "SafeStay",
  description:
    "Exploded view of SafeStay: a Flutter app and a Next.js console above a NestJS API, with PostgreSQL underneath.",
  note: "Fig. 1 · SafeStay, exploded",
  diagram: "/images/projects/safestay-diagram.png",
  labels: [
    { key: "flutter", role: "Client", name: "Flutter app", side: "up" },
    { key: "console", role: "Client", name: "Next.js console", side: "up" },
    { key: "api", role: "Server", name: "NestJS API" },
    { key: "data", role: "Data", name: "PostgreSQL" },
    { key: "machine", role: "Server", name: "Contract state machine" },
    { key: "gate", role: "Server", name: "Identity verification" },
    { key: "scheduler", role: "Server", name: "Payment reminders" },
  ],
  footer: (
    <p className="mt-8">
      <TextLink to="/projects/safestay">Read the case study</TextLink>
    </p>
  ),
};

const heroStops = [
  {
    label: "State",
    title: "The server owns the contract's state",
    body: "Several parties sign one housing contract, at different times, from a Flutter app and a Next.js console. Signing runs as a state machine in the API. Each client renders the current state and asks for a transition; neither holds the state itself.",
    outcome: "A half-signed contract cannot exist in the database.",
  },
  {
    label: "Verification",
    title: "Verification sits in front of the flows",
    body: "Identity verification gates the platform's flows instead of being a profile badge, so the checks happen before a user can act, not after.",
    outcome: "Only verified users reach the gated flows.",
  },
  {
    label: "Reminders",
    title: "Reminders are scheduled on the server",
    body: "Payment reminders run as cron jobs in the API rather than depending on a client being open.",
    outcome: "Reminders go out whether or not anyone has the app open.",
  },
];

const Home = () => {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    const load = (url) =>
      fetch(url, { signal: controller.signal }).then((response) =>
        response.ok ? response.json() : Promise.reject(new Error(url))
      );
    Promise.all([load("/data/projects.json"), load("/data/blogs.json")])
      .then(([projects, blogs]) => {
        const posts = (Array.isArray(blogs) ? blogs : blogs.blogs || []).filter(
          (post) => post.status === "published"
        );
        setItems(toItems(projects.projects || [], posts));
      })
      .catch(() => {
        // The globe is one way into the work; the header links are the other.
      });
    return () => controller.abort();
  }, []);

  const homeSchema = useMemo(() => {
    const locale = (siteMeta.locale || "en_US").replace("_", "-");
    return [
      {
        "@type": "WebPage",
        "@id": `${siteMeta.siteUrl}/#home`,
        url: `${siteMeta.siteUrl}/`,
        name: siteMeta.title,
        description: BRAND.positioning,
        inLanguage: locale,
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
        ],
      },
    ];
  }, []);

  return (
    <>
      <Seo
        description={BRAND.positioning}
        keywords={[
          "software engineer",
          "architecture decisions",
          "NestJS",
          "Next.js",
          "system design",
        ]}
        url="/"
        schema={homeSchema}
      />

      {/* 01 and 02. The claim beside the mark, then the way in: the mark
          turns to the centre and the work arrives in orbit around it. */}
      <OrbitWorks
        items={items}
        eyebrow="Work in orbit"
        title="Everything published, on one globe."
        more={<TextLink to="/projects">All projects</TextLink>}
        intro={
          <>
            <div className="ybz-enter space-y-6 xl:max-w-2xl">
              <p className="ybz-eyebrow">{BRAND.descriptor}</p>
              <h1 className="ybz-display-1 [text-wrap:pretty]">
                {BRAND.positioning}
              </h1>
              <GoldRule />
            </div>
            <div className="ybz-enter mt-8 space-y-8 xl:max-w-md">
              <p className="ybz-lede">
                Software engineer at {BRAND.employer} and founder of SafeStay. I
                build the API, the data model and the front end, in TypeScript,
                NestJS, Next.js and PostgreSQL.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button to="/contact" icon={ArrowRight}>
                  Contact
                </Button>
                <Button to="/projects" variant="secondary">
                  See the work
                </Button>
              </div>
            </div>
          </>
        }
      />

      {/* 03. The one-liner, beside the mark. */}
      <section
        className="ybz-chapter"
        data-world="statement"
        data-chapter="Approach"
      >
        <div className="ybz-chapter__copy">
          <p className="ybz-section-strip">
            <span className="ybz-section-strip__num" aria-hidden="true" />
            <span>Approach</span>
            <span className="ybz-section-strip__line" aria-hidden="true" />
          </p>
          <h2 className="ybz-statement mt-8">
            {STATEMENT.map((line, index) => (
              <Fragment key={line}>
                {index > 0 && <br />}
                <span>{line}</span>
              </Fragment>
            ))}
          </h2>
        </div>
      </section>

      {/* 04. The slogan. The mark turns to show its other side. */}
      <section className="ybz-chapter" data-world="slogan">
        <div className="ybz-chapter__copy">
          <p className="ybz-eyebrow">Principle</p>
          <p className="ybz-display-1 mt-6 [text-wrap:balance]">
            {BRAND.tagline}
          </p>
          <p className="ybz-lede mt-8">
            Each case study records the decision, what it was chosen over, and
            what it cost.
          </p>
          <p className="mt-6">
            <TextLink to="/projects">Read the decisions</TextLink>
          </p>
        </div>
      </section>

      {/* 05. One system, taken apart: the model stays pinned while each
          decision scrolls past it. */}
      <div data-world="system" data-chapter="System">
        <SystemHero system={heroSystem} stops={heroStops}>
          <div className="space-y-5 xl:max-w-md">
            <p className="ybz-section-strip">
              <span className="ybz-section-strip__num" aria-hidden="true" />
              <span>One system</span>
              <span className="ybz-section-strip__line" aria-hidden="true" />
            </p>
            <h2 className="ybz-display-2">SafeStay, taken apart.</h2>
            <p className="ybz-lede">
              Three decisions inside it, each shown on the part of the system it
              lives in.
            </p>
          </div>
        </SystemHero>
      </div>

      {/* 06. Proof, as a ledger. Every figure measures an outcome and links
          to where it can be checked. */}
      <Section tone="raised" data-world="proof" data-chapter="Proof">
        <SectionHeader
          eyebrow="Proof"
          title="Three claims, each with a source."
        />

        {/* Three columns of four on the page grid, straight on the band: the
            figures are the content, so they get the size, not a box. */}
        <dl className="grid grid-cols-1 gap-y-10 md:grid-cols-12 md:gap-x-6">
          {PROOF_STACK.map((item, index) => (
            <div
              key={item.claim}
              className={`flex min-w-0 flex-col pt-6 md:col-span-4 ${
                index === 0 ? "ybz-key-rule" : "border-t border-mid"
              }`}
            >
              <p className="ybz-figure text-5xl leading-none">
                <FigureValue value={item.figure} />
              </p>
              <p className="ybz-meta mt-3">{item.figureLabel}</p>
              <dt className="ybz-body mt-6 text-bone">{item.claim}</dt>
              <dd className="mt-3">
                <SourceLink href={item.href}>{item.source}</SourceLink>
              </dd>
            </div>
          ))}
        </dl>
      </Section>

      {/* 07. The same close as every case study, with the mark back whole. */}
      <section
        className="ybz-chapter ybz-chapter--close"
        data-world="outro"
        data-chapter="Contact"
      >
        <div className="ybz-chapter__copy">
          <ClosingCta />
        </div>
      </section>
    </>
  );
};

export default Home;
