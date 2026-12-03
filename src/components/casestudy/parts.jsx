import { ExternalLink, Github } from "lucide-react";
import PropTypes from "prop-types";
import { ArchitectureDiagram, Button, Card, StackLine } from "../ui";

/* The pieces both project layouts share: the case study (CaseStudy.jsx) and
   the short page for earlier builds (pages/ProjectDetail.jsx). */

const LH_CATEGORIES = [
  ["performance", "Performance"],
  ["accessibility", "Accessibility"],
  ["bestPractices", "Best practices"],
  ["seo", "SEO"],
];

/* A score as a ring. Signal is the stroke (a graphic), the number is ink. */
const Gauge = ({ label, score }) => {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <figure className="flex flex-col items-center gap-3 text-center">
      <div className="relative h-24 w-24">
        <svg
          viewBox="0 0 80 80"
          className="h-full w-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            strokeWidth="6"
            style={{ stroke: "var(--ybz-edge)" }}
          />
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${(score / 100) * c} ${c}`}
            style={{ stroke: "var(--ybz-accent-rule)" }}
          />
        </svg>
        <span className="ybz-figure absolute inset-0 flex items-center justify-center text-2xl">
          {score}
        </span>
      </div>
      <figcaption className="ybz-source">{label}</figcaption>
    </figure>
  );
};

Gauge.propTypes = {
  label: PropTypes.string.isRequired,
  score: PropTypes.number.isRequired,
};

/* The live system is the page's one primary action; the source sits beside it.
   `roll` gives the labels the case study's hover (Button). */
export const LinkButtons = ({ project, roll = false }) => (
  <>
    {project.live && (
      <Button
        href={project.live}
        icon={ExternalLink}
        iconPosition="start"
        roll={roll}
      >
        Open the live system
      </Button>
    )}
    {project.repo && (
      <Button
        href={project.repo}
        variant="secondary"
        icon={Github}
        iconPosition="start"
        roll={roll}
      >
        Read the source
      </Button>
    )}
  </>
);

LinkButtons.propTypes = {
  project: PropTypes.object.isRequired,
  roll: PropTypes.bool,
};

/* The Lighthouse run: what was measured, then the scores per form factor. */
export const LighthouseScores = ({ lighthouse: lh }) => (
  <div className="space-y-6">
    <p className="ybz-body max-w-3xl text-muted">
      Lighthouse {lh.version} against{" "}
      <span className="font-mono break-all">{lh.url}</span>, run on{" "}
      <span className="font-mono">{lh.date}</span>. Mobile uses simulated slow
      4G and a throttled CPU, so it reads lower than desktop by design.
    </p>
    <div className="grid gap-6 md:grid-cols-2">
      {["mobile", "desktop"].map((form) =>
        lh[form] ? (
          <Card key={form} className="space-y-6">
            <p className="ybz-meta">{form}</p>
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
              {LH_CATEGORIES.map(([key, label]) => (
                <Gauge key={key} label={label} score={lh[form][key]} />
              ))}
            </div>
            {lh[form].lcp && (
              <p className="ybz-source border-t border-edge pt-4">
                LCP {lh[form].lcp} · CLS {lh[form].cls} · TBT {lh[form].tbt}
              </p>
            )}
          </Card>
        ) : null
      )}
    </div>
  </div>
);

LighthouseScores.propTypes = { lighthouse: PropTypes.object.isRequired };

/* The stack in prose, then as a line, then (when asked) as the diagram. */
export const StackNotes = ({ project, diagram = false }) => (
  <div className="space-y-6">
    <p className="ybz-lede">{project.stackProse}</p>
    <StackLine items={project.tech} />
    {diagram && project.architecture && (
      <Card>
        <ArchitectureDiagram
          architecture={project.architecture}
          title={project.title}
        />
      </Card>
    )}
  </div>
);

StackNotes.propTypes = {
  project: PropTypes.object.isRequired,
  diagram: PropTypes.bool,
};
