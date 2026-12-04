import { createContext } from "react";
import { prefersReducedMotion } from "../../utils/scroll";

/**
 * The first-visit tour (Tour.jsx): when it plays, and the mark that says it
 * has been seen.
 */

const TOUR_KEY = "ybz-tour";
const AUTOMATED = /bot|crawl|spider|slurp|lighthouse|headless|prerender/i;

/** True inside a tour page that is not the home page: its <Seo> stays quiet,
    so the document keeps the home page's title and canonical URL. */
export const TourQuiet = createContext(false);

/**
 * The tour plays once, for a reader who arrives on the home page for the
 * first time with motion allowed. A deep link is never held up by it, and a
 * crawler gets the home page itself. `?tour=1` plays it again; `?tour=0`
 * never does.
 */
export const wantsTour = (pathname, search = "") => {
  if (pathname !== "/" || typeof window === "undefined") return false;
  const asked = new URLSearchParams(search).get("tour");
  if (asked === "1") return true;
  if (asked === "0" || prefersReducedMotion()) return false;
  if (navigator.webdriver || AUTOMATED.test(navigator.userAgent)) return false;
  try {
    return !localStorage.getItem(TOUR_KEY);
  } catch {
    // No storage: it could never be marked as seen, so it is not played.
    return false;
  }
};

export const rememberTour = () => {
  try {
    localStorage.setItem(TOUR_KEY, "1");
  } catch {
    // Private mode: nothing to remember it in.
  }
};
