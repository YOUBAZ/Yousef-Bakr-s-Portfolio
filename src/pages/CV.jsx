import { useEffect, useRef } from "react";
import { ArrowRight, Download, ExternalLink } from "lucide-react";
import Seo from "../components/Seo";
import GoldRule from "../components/GoldRule";
import { siteMeta } from "../config/seo";
import { BRAND } from "../config/brand";
import cvBuild from "../data/cv-build.json";
import { Button } from "../components/ui";
import { startAboutMotion } from "../components/about/motion";
import Sheets from "../components/cv/Sheets";
import Timeline from "../components/cv/Timeline";
import CertificateRing from "../components/cv/CertificateRing";

/* `npm run cv:build` writes the PDF, a picture of each page, and
   data/cv-build.json: the pages there are and a stamp of that build. The stamp
   rides on every address, because the files keep their names: without it a
   browser that holds the last CV goes on showing it. */
const stamped = (path) => `${path}?v=${cvBuild.stamp}`;
const pdfFile = "/images/CV/Yousef-Bakr-CV.pdf";
const pdfSrc = stamped(pdfFile);
const DOWNLOAD_NAME = pdfFile.split("/").pop();
const cvPages = cvBuild.pages.map(stamped);

/**
 * The CV as a record to move through, in four parts (THE CV PAGE in
 * index.css):
 *
 *   the document   the PDF's own pages as two sheets standing in 3D, with the
 *                  download one click away (cv/Sheets)
 *   the record     every role on one axis, newest first, read at a line while
 *                  the rail beside it keeps the place (cv/Timeline)
 *   certificates   the scans on a ring that is turned by hand (cv/CertificateRing)
 *   the close      the question, and the download again
 *
 * The page states nothing the PDF and data/experience.js do not: the PDF is
 * the evidence, and the page's job is to hand it over and let it be read, not
 * to summarise it more generously than it reads.
 */
const inside = [
  "Experience, with the product and the scope of each role",
  "Projects, including SafeStay and EduShift AI",
  "The stack, named where it is a detail rather than a claim",
  "Certifications, each linked to its issuer",
];

const Actions = () => (
  <>
    <Button href={pdfSrc} download={DOWNLOAD_NAME} icon={Download} iconPosition="start">
      Download PDF
    </Button>
    <Button
      href={pdfSrc}
      variant="secondary"
      icon={ExternalLink}
      iconPosition="start"
      target="_blank"
      rel="noopener noreferrer"
    >
      Open in a new tab
    </Button>
  </>
);

const Cv = () => {
  const rootRef = useRef(null);

  // The entrance and the blocks that rise as they enter: the About page's.
  useEffect(() => startAboutMotion(rootRef.current), []);

  const resumeSchema = [
    {
      "@type": "DigitalDocument",
      "@id": `${siteMeta.siteUrl}/cv`,
      url: `${siteMeta.siteUrl}/cv`,
      name: `CV — ${BRAND.name}`,
      description: `Curriculum vitae for ${BRAND.name}, ${BRAND.role}.`,
      potentialAction: [
        {
          "@type": "ViewAction",
          target: [`${siteMeta.siteUrl}${pdfFile}`],
        },
        {
          "@type": "DownloadAction",
          target: [`${siteMeta.siteUrl}${pdfFile}`],
        },
      ],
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
          name: "CV",
          item: `${siteMeta.siteUrl}/cv`,
        },
      ],
    },
  ];

  return (
    <div className="ybz-cv" ref={rootRef} data-world-end="off">
      <Seo
        title="CV"
        description={`Curriculum vitae for ${BRAND.name}, ${BRAND.role}. View in the browser or download the PDF.`}
        keywords={["CV", "resume", "software engineer"]}
        url="/cv"
        schema={resumeSchema}
      />

      {/* The document. */}
      <section className="ybz-cv__open" data-world="sheets" data-chapter="CV">
        <div className="ybz-cv__lead">
          <p className="ybz-eyebrow ybz-cv__rise">CV</p>
          <h1 className="ybz-display-1 ybz-cv__rise" style={{ "--i": 1 }}>
            The record, without the adjectives.
          </h1>
          <GoldRule className="ybz-cv__rise" />
          <p className="ybz-lede ybz-cv__rise" style={{ "--i": 2 }}>
            Two pages. Read it in the browser or take the PDF into a review.
            Anything in it that needs a source has one.
          </p>
          <div className="ybz-cv__actions ybz-cv__rise" style={{ "--i": 3 }}>
            <Actions />
          </div>
          <div className="ybz-cv__inside ybz-cv__rise" style={{ "--i": 4 }}>
            <p className="ybz-meta">What is inside</p>
            <ul>
              {inside.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
        <div className="ybz-cv__rise" style={{ "--i": 2 }}>
          <Sheets pages={cvPages} pdf={pdfSrc} name={BRAND.name} />
        </div>
      </section>

      {/* The record. */}
      <Timeline />

      {/* The certificates. */}
      <CertificateRing />

      {/* The close. */}
      <section
        className="ybz-cv__close"
        data-world="quiet"
        data-chapter="Next"
        data-reveal
      >
        <div className="ybz-cv__title">
          <h2>Next</h2>
          <p className="ybz-meta">03 · After the record</p>
        </div>
        <div>
          <p className="ybz-cv__claim">
            If the CV raises a question, ask it directly.
          </p>
          <p className="ybz-lede">
            The interesting part of a CV is usually the decision behind a line
            on it, and that does not fit in a bullet.
          </p>
          <div className="ybz-cv__actions">
            <Button to="/contact" icon={ArrowRight}>
              Contact
            </Button>
            <Button
              href={pdfSrc}
              download={DOWNLOAD_NAME}
              variant="secondary"
              icon={Download}
              iconPosition="start"
            >
              Download PDF
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Cv;
