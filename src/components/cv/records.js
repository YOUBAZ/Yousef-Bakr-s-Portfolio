import {
  experienceTimeline,
  leadershipRoles,
  volunteering,
} from "../../data/experience";

/**
 * Every role in data/experience.js as one record, newest first, for the CV
 * page's timeline. A record keeps what the data says and adds when it starts
 * (`at`, a year with a fraction for the month) and the year the rail files it
 * under.
 */

export const KINDS = [
  { id: "engineering", label: "Engineering" },
  { id: "leadership", label: "Leadership" },
  { id: "volunteering", label: "Volunteering" },
];

/* "03/2026 — present" starts at 2026.17; "2026" starts at 2026. */
const startOf = (period) => {
  const first = period.split(/\s*[—–-]\s*/)[0].trim();
  const parts = first.match(/^(?:(\d{1,2})\/)?(\d{4})$/);
  if (!parts) return 0;
  return Number(parts[2]) + (Number(parts[1] || 1) - 1) / 12;
};

/* "TechOps Director · MSP Tech Club" is a role and where it was held. */
const split = (title) => {
  const [role, ...rest] = title.split(" · ");
  return { role, org: rest.join(" · ") };
};

const from = (kind) => (entry) => ({
  key: `${kind}-${entry.title}-${entry.period}`,
  kind,
  period: entry.period,
  at: startOf(entry.period),
  year: Math.floor(startOf(entry.period)),
  role: entry.role || split(entry.title).role,
  org: entry.companyLabel || split(entry.title).org,
  detail: entry.detail,
  source: entry.source,
  link: entry.link,
});

export const records = [
  ...experienceTimeline.map(from("engineering")),
  ...leadershipRoles.map(from("leadership")),
  ...volunteering.map(from("volunteering")),
].sort((a, b) => b.at - a.at);
