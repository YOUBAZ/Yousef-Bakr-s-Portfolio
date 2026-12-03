import { Link, useLocation } from "react-router-dom";
import { Github, Linkedin, Mail } from "lucide-react";
import Wordmark from "./Wordmark";
import { Button } from "./ui";
import { BRAND } from "../config/brand";
import { NAV_ITEMS } from "../config/navigation";

const socialLinks = [
  { icon: Github, label: "GitHub", href: BRAND.github },
  { icon: Linkedin, label: "LinkedIn", href: BRAND.linkedinUrl },
  { icon: Mail, label: "Email", href: `mailto:${BRAND.email}` },
];

const pad = (n) => String(n).padStart(2, "0");

/**
 * The footer strip — brand-kit/BRAND.md section 6: hairline top border,
 * Merge Y + name + role on the left, mono page counter on the right.
 * On a site the counter is the page's position in the primary navigation,
 * the same job it does on a carousel slide, labelled so it reads as one.
 */
const Footer = () => {
  const { pathname } = useLocation();
  // The counter is a page's position in the primary navigation, so it shows
  // only on those pages: a case study is not one of them.
  const index = NAV_ITEMS.findIndex((item) => pathname === item.path);
  // The Contact page lists every channel already; the footer would repeat it.
  const onContact = pathname === "/contact";

  return (
    <footer
      data-world="end"
      className="relative z-10 border-t border-hairline bg-ink text-slate-body"
    >
      <div className="px-6 py-16 sm:px-10 lg:px-16">
        <div className="mx-auto max-w-6xl space-y-12">
          {/* Page grid: identity in columns 1–6, then 7–9 and 10–12. */}
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-x-6 lg:[&>*]:col-span-3 lg:[&>*:first-child]:col-span-6">
            <div className="space-y-6">
              <Link
                to="/"
                className="inline-block"
                aria-label={`${BRAND.name}, home`}
                onClick={() => window.scrollTo({ top: 0, behavior: "auto" })}
              >
                <Wordmark size="lg" />
              </Link>
              {/* The slogan is the footer's one line: the brand's own words, at
                  lede size in ink. The positioning line already heads Home, and
                  the signal marker belongs to page titles only. */}
              <p className="ybz-lede max-w-md text-bone">{BRAND.tagline}</p>
            </div>

            <nav aria-label="Footer">
              <p className="ybz-eyebrow">Navigate</p>
              <ul className="mt-2 text-sm">
                {NAV_ITEMS.filter((item) => item.path !== "/").map((link) => (
                  <li key={link.path}>
                    {/* 44px tall rows: a finger-sized target without extra gaps. */}
                    <Link
                      to={link.path}
                      className="flex min-h-11 items-center text-slate-body underline-offset-4 lg:min-h-8 transition-colors duration-150 hover:text-bone hover:underline"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            {!onContact && (
              <div>
                <p className="ybz-eyebrow">Connect</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {socialLinks.map((link) => (
                    <Button
                      key={link.label}
                      href={link.href}
                      variant="secondary"
                      size="sm"
                      icon={link.icon}
                      iconPosition="start"
                    >
                      {link.label}
                    </Button>
                  ))}
                </div>

                {/* The address as text, so it can be copied where mailto: does nothing. */}
                <p className="ybz-source mt-4 select-all">{BRAND.email}</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-edge pt-6">
            <p className="ybz-meta">
              © {new Date().getFullYear()} {BRAND.name} · {BRAND.role}
            </p>
            {index >= 0 && (
              <p className="ybz-meta">
                Page{" "}
                <span className="text-bone">
                  {pad(index + 1)} of {pad(NAV_ITEMS.length)}
                </span>
              </p>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
