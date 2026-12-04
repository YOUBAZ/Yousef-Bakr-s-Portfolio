import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import ContactForm from "../components/ContactForm";
import GoldRule from "../components/GoldRule";
import Seo from "../components/Seo";
import MessageSheet from "../components/contact/MessageSheet";
import { useContactForm } from "../components/contact/useContactForm";
import { startAboutMotion } from "../components/about/motion";
import { siteMeta } from "../config/seo";
import { BRAND } from "../config/brand";
import { CONTACT_CHANNELS } from "../config/contact";
import { prefersReducedMotion, scrollToY } from "../utils/scroll";

/**
 * The Contact page (THE CONTACT PAGE in index.css): the form, and beside it
 * the message as a sheet that fills in as the form is written
 * (contact/MessageSheet). The direct lines under them are tiles that lean
 * towards the pointer.
 */

const TILT = 7; // degrees a tile leans towards the pointer, at most

const Contact = () => {
  const rootRef = useRef(null);
  const form = useContactForm();
  const [field, setField] = useState(null);

  // The entrance and the blocks that rise as they enter: the About page's.
  useEffect(() => startAboutMotion(rootRef.current), []);

  /* Sent: the form steps back and the page gets shorter, so the page returns
     to the top, where the sheet turns over to the receipt. */
  const sent = Boolean(form.sent);
  useEffect(() => {
    if (!sent) return undefined;
    // A frame later: a scroll made just before the send (the button brought
    // into view by the keyboard) has been seen by then.
    const frame = requestAnimationFrame(() => scrollToY(0));
    return () => cancelAnimationFrame(frame);
  }, [sent]);

  /* The tiles lean towards the pointer while it is over them. */
  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (prefersReducedMotion() || !fine.matches) return undefined;
    const tiles = [...rootRef.current.querySelectorAll(".ybz-ct__tile")];
    const onMove = (event) => {
      const tile = event.currentTarget;
      const box = tile.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width - 0.5) * 2;
      const y = ((event.clientY - box.top) / box.height - 0.5) * 2;
      tile.setAttribute("data-held", "");
      tile.style.setProperty("--ry", `${(x * TILT).toFixed(2)}deg`);
      tile.style.setProperty("--rx", `${(-y * TILT).toFixed(2)}deg`);
    };
    const onLeave = (event) => {
      const tile = event.currentTarget;
      tile.removeAttribute("data-held");
      tile.style.removeProperty("--rx");
      tile.style.removeProperty("--ry");
    };
    tiles.forEach((tile) => {
      tile.addEventListener("pointermove", onMove);
      tile.addEventListener("pointerleave", onLeave);
    });
    return () =>
      tiles.forEach((tile) => {
        tile.removeEventListener("pointermove", onMove);
        tile.removeEventListener("pointerleave", onLeave);
      });
  }, []);

  const contactSchema = [
    {
      "@type": "ContactPage",
      "@id": `${siteMeta.siteUrl}/contact`,
      url: `${siteMeta.siteUrl}/contact`,
      name: `Contact ${BRAND.name}`,
      description: `Direct line to ${BRAND.name}, ${BRAND.role}.`,
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "business",
          email: BRAND.email,
          areaServed: "Worldwide",
          availableLanguage: ["English", "Arabic"],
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
          name: "Contact",
          item: `${siteMeta.siteUrl}/contact`,
        },
      ],
    },
  ];

  return (
    <div className="ybz-ct" ref={rootRef} data-world-end="off">
      <Seo
        title="Contact"
        description="If you lead a team and want a second opinion on an architecture call, my inbox is open."
        keywords={["contact", "software engineer", "architecture review"]}
        url="/contact"
        schema={contactSchema}
      />

      {/* The form, and the message as a sheet. On a small screen the form
          leads: it is the page's one action. */}
      <section
        className="ybz-ct__open"
        data-world="letter"
        data-chapter="Contact"
      >
        <div className="ybz-ct__lead">
          <p className="ybz-eyebrow ybz-ct__rise">Contact</p>
          <h1 className="ybz-display-1 ybz-ct__rise" style={{ "--i": 1 }}>
            Hiring, or have a project?
          </h1>
          <GoldRule className="ybz-ct__rise" />
          <p className="ybz-lede ybz-ct__rise" style={{ "--i": 2 }}>
            Tell me about the role or the system. I read every message.
          </p>
          <div className="ybz-ct__form ybz-ct__rise" style={{ "--i": 3 }}>
            <ContactForm form={form} onField={setField} />
          </div>
        </div>
        <div className="ybz-ct__side ybz-ct__rise" style={{ "--i": 2 }}>
          <MessageSheet form={form} field={field} />
        </div>
      </section>

      {/* The direct lines. */}
      <section
        className="ybz-ct__channels"
        data-world="quiet"
        data-chapter="Direct lines"
      >
        <div className="ybz-ct__title" data-reveal>
          <h2>Direct lines</h2>
          <p className="ybz-meta">01 · Without the form</p>
        </div>
        <ul className="ybz-ct__tiles">
          {CONTACT_CHANNELS.map((item, i) => {
            const Icon = item.icon;
            const external = item.href.startsWith("http");
            return (
              <li key={item.label} data-reveal style={{ "--i": i + 1 }}>
                <a
                  className="ybz-ct__tile"
                  href={item.href}
                  target={external ? "_blank" : undefined}
                  rel={external ? "noopener noreferrer" : undefined}
                >
                  <span className="ybz-ct__tile-top">
                    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                    <ArrowUpRight
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </span>
                  <span>
                    <span className="ybz-meta block">{item.label}</span>
                    <span className="ybz-ct__tile-value">{item.value}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
};

export default Contact;
