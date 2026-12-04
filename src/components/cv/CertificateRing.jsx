import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Maximize2, Pause, Play } from "lucide-react";
import CertificatesSection from "../CertificatesSection";
import { Button } from "../ui";
import { prefersReducedMotion } from "../../utils/scroll";
import CertificateViewer from "./CertificateViewer";
import { startRing } from "./ring";
import { sentence, thumbOf, useCertificates } from "./useCertificates";

/**
 * The certificates as a ring: every scan on a cylinder that turns slowly and
 * is driven by hand (ring.js). A category thins the ring to its certificates
 * and the ring closes up around them. A click on a certificate opens it at
 * full size, in colour, as issued.
 *
 * The ring is a picture for the pointer. The same certificates are reachable
 * without it: the arrows step one at a time, "View" opens the one at the
 * front, and the list under the ring names all of them.
 *
 * The old /certificates route lands here (/cv#certificates). Under reduced
 * motion the page shows CertificatesSection, the flat grid, in its place.
 */

const two = (n) => String(n).padStart(2, "0");

/* The credentials that bear on engineering first, in their marked order, then
   the rest by category. */
const inOrder = (certificates) =>
  certificates
    .filter((cert) => cert.type === "image" && cert.image)
    .sort(
      (a, b) =>
        (a.featured || 99) - (b.featured || 99) ||
        a.category.localeCompare(b.category) ||
        a.title.localeCompare(b.title)
    );

const Ring = () => {
  const { certificates, isLoading, error } = useCertificates();
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const ringRef = useRef(null);
  const [category, setCategory] = useState("all");
  const [front, setFront] = useState(0);
  const [stopped, setStopped] = useState(false);
  const [open, setOpen] = useState(null);

  const all = useMemo(() => inOrder(certificates), [certificates]);
  const categories = useMemo(
    () => [...new Set(all.map((cert) => cert.category))].sort(),
    [all]
  );
  const shown = useMemo(
    () => all.filter((c) => category === "all" || c.category === category),
    [all, category]
  );
  const current = shown[Math.min(front, shown.length - 1)];

  /* The ring starts once the cards are in the page. */
  useEffect(() => {
    if (!all.length) return undefined;
    const ring = startRing(stageRef.current, {
      onFront: setFront,
      onPick: (id) => setOpen(all.find((cert) => cert.id === id) || null),
    });
    ringRef.current = ring;
    ring.setShown(
      all.map((cert) => cert.id),
      { instant: true }
    );
    return () => {
      ring.destroy();
      ringRef.current = null;
    };
  }, [all]);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = !all.length;
      return;
    }
    ringRef.current?.setShown(shown.map((cert) => cert.id));
  }, [shown, all.length]);

  useEffect(() => {
    ringRef.current?.setFrozen(Boolean(open));
  }, [open]);

  // Arriving from the old /certificates URL: land here once the page above
  // has its height.
  useEffect(() => {
    if (!isLoading && window.location.hash === "#certificates") {
      sectionRef.current?.scrollIntoView();
    }
  }, [isLoading]);

  const hold = (value) => {
    setStopped(value);
    ringRef.current?.setStopped(value);
  };
  /* A step with the arrows is a reader choosing a card: the ring holds. */
  const stepBy = (by) => {
    hold(true);
    ringRef.current?.stepBy(by);
  };

  return (
    <section
      className="ybz-cv__certs"
      id="certificates"
      ref={sectionRef}
      data-world="quiet"
      data-chapter="Certificates"
      aria-labelledby="cv-certificates"
    >
      <div className="ybz-cv__certs-head">
        <div className="ybz-cv__title" data-reveal>
          <h2 id="cv-certificates">Certificates</h2>
          <p className="ybz-meta">
            02 · {two(all.length)} on the ring, shown in grey until opened
          </p>
        </div>
        <p className="ybz-lede" data-reveal style={{ "--i": 1 }}>
          Linux, web development and AI, from the Linux Professional Institute,
          IBM, Cisco, ALX and the DECI bootcamp, where my team won Best Team.
        </p>
        <div
          className="ybz-cv__filters"
          role="group"
          aria-label="Category"
          data-reveal
          style={{ "--i": 2 }}
        >
          {["all", ...categories].map((name) => (
            <button
              key={name}
              type="button"
              className="ybz-cv__filter"
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
            >
              {name === "all" ? "All" : sentence(name)}
              <span>
                {two(
                  name === "all"
                    ? all.length
                    : all.filter((cert) => cert.category === name).length
                )}
              </span>
            </button>
          ))}
        </div>
      </div>

      {error && <p className="ybz-body ybz-cv__certs-note">{error}</p>}

      <div
        className="ybz-cv__stage"
        ref={stageRef}
        aria-hidden="true"
      >
        <ul className="ybz-cv__ring">
          {all.map((cert) => (
            <li
              key={cert.id}
              className="ybz-cv__cert"
              data-id={cert.id}
              data-out={
                category !== "all" && cert.category !== category
                  ? ""
                  : undefined
              }
            >
              <span className="ybz-cv__scan">
                <img
                  src={thumbOf(cert.image)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable="false"
                />
              </span>
              <span className="ybz-cv__cert-name">{cert.issuer}</span>
            </li>
          ))}
        </ul>
      </div>

      {current && (
        <div className="ybz-cv__front">
          <div className="ybz-cv__front-copy">
            <p className="ybz-meta">
              {two(Math.min(front, shown.length - 1) + 1)} / {two(shown.length)}{" "}
              · {sentence(current.category)}
            </p>
            <p className="ybz-title">{current.title}</p>
            <p className="ybz-source">{current.issuer}</p>
          </div>
          <div className="ybz-cv__front-actions">
            <button
              type="button"
              className="ybz-cv__step"
              onClick={() => stepBy(-1)}
              aria-label="Previous certificate"
            >
              <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="ybz-cv__step"
              onClick={() => stepBy(1)}
              aria-label="Next certificate"
            >
              <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <Button
              variant="secondary"
              size="sm"
              icon={Maximize2}
              iconPosition="start"
              onClick={() => setOpen(current)}
              aria-label={`View ${current.title}`}
            >
              View
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={stopped ? Play : Pause}
              iconPosition="start"
              onClick={() => hold(!stopped)}
            >
              {stopped ? "Play" : "Pause"}
            </Button>
          </div>
          <p className="ybz-meta ybz-cv__hint" aria-hidden="true">
            Drag or scroll sideways to turn the ring · click a certificate to
            open it
          </p>
        </div>
      )}

      {all.length > 0 && (
        <details className="ybz-cv__all group">
          <summary className="ybz-link min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">
              All certificates as a list ({all.length})
            </span>
            <span className="hidden group-open:inline">Hide the list</span>
          </summary>
          <ul className="mt-6 border-t border-edge">
            {all.map((cert) => (
              <li
                key={cert.id}
                className="grid gap-1 border-b border-edge py-4 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6"
              >
                <div className="min-w-0">
                  <p className="text-bone">{cert.title}</p>
                  <p className="ybz-source">
                    {cert.issuer} · {sentence(cert.category)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(cert)}
                  className="ybz-link justify-self-start"
                  aria-label={`View ${cert.title}`}
                >
                  View
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {open && (
        <CertificateViewer certificate={open} onClose={() => setOpen(null)} />
      )}
    </section>
  );
};

const CertificateRing = () => {
  // Decided once: the two layouts keep different state.
  const [still] = useState(() => prefersReducedMotion());
  return still ? <CertificatesSection tone="raised" /> : <Ring />;
};

export default CertificateRing;
