# Design system

How the portfolio is built. `brand-kit/BRAND.md` (v3.1) decides colour, type and
identity; this file decides how the site applies them. If the two disagree,
BRAND.md wins and this file is wrong.

## Direction

| | |
|---|---|
| Product | A software engineer's record of shipped systems and the decisions inside them, for hiring managers, tech leads and founders |
| Character | Exact, unhurried, evidentiary |
| World | The engineering spec sheet and the decision record. Ink on paper, one signal colour |
| Moments | The intro on the first visit (the Merge Y draws itself, the slogan is typed under it). The Home walk: one world behind the page, in which the 3D Merge Y moves from chapter to chapter (beside the claim, turning to the core of the globe of work while a giant "Work" passes behind it, beside the one-liner and the slogan, away for the model of one shipped system, back at the close). The proof figures. Other pages get the lattice and the 3D mark, small, in the page header; nothing else gets colour or motion |
| Signature | The Merge Y, the header strip and its 12-column grid ruler, numbered section strips, one signal marker under each page title, one key-figure rule per page |

## Layers

1. **Brand tokens** — `--ybz-*` in `src/index.css`, mirroring `brand-kit/brand.json`.
   Change `brand.json` first, then the value here. The token names are kept from
   v2.4 so components did not have to change; `src/index.css` maps each one to its
   v3 role.
2. **System tokens** — motion (`--ybz-ease`, `--ybz-dur-*`) and widths.
3. **Primitive classes** — `ybz-*` in `src/index.css`.
4. **Components** — `src/components/ui`, imported from one place:

```jsx
import { Button, Card, PageHeader, Section, SectionHeader, StackLine, Figure, TextLink } from "../components/ui";
```

A page never hand-writes a header, card, button or tag. If it needs one that
does not exist, add it here first.

## Components

| Component | Use |
|---|---|
| `PageHeader` | Top of every interior page. Label, h1, signal marker, lede, optional `actions`. Carries the page's one entrance animation |
| `Section` | A page band. Owns gutter (`px-6 sm:px-10 lg:px-16`), rhythm (`py-20`) and width (`max-w-6xl`, or `width="read"`). `tone="raised"` is the surface band: it marks a chapter, not a section. Two or three per page, never alternating stripes |
| `SectionHeader` | The section strip (page-counted number, label, hairline, optional `note` as a mono margin note), then the h2, optional lede. No signal marker. 40px to the content |
| `GridLines` | The 12-column grid as a ruler of ticks hanging from the header strip. Rendered once, at the top of `<main>` in `App.jsx`; pages never draw grid lines themselves |
| `ClosingCta` | The shared close. Sits straight on its raised band, never in a box |
| `Card` | 4px radius, hairline edge. Paper on a plain section (an outline, not a beige block), `--ybz-raised` on a raised band. `interactive` steps the border to ink on hover. Use only where the content needs a container; an index (projects, posts) is hairline rows, not cards |
| `Button` | `primary` (ink fill, the one per screen), `secondary`, `accent` (navbar only, ink outline). One height, 48px; `size="sm"` is 40px. `roll` rolls the label on hover (case studies only) |
| `TextLink` | Inline ink link, underline turns signal on hover |
| `StackLine` | A stack in mono, items spaced (no separators, so nothing hangs at a line end). Tags are never chips |
| `Figure` | A metric: mono figure in ink over a short label |
| `SystemHero` | Home's system chapter (`components/hero`). A three.js model of one shipped system, drawn as a technical illustration in palette tokens: ink hairlines, hidden lines removed, signal only on the requests moving through it. It is pinned under the header strip while the copy scrolls past; scroll position moves the camera, one stop per published decision. The copy is flow content and is complete without the model. Below 1280px the model is a band above the copy. No WebGL shows the case study's diagram; reduced motion shows each stop as a still. Draws only parts published on the case study |
| `World` | The persistent layer behind every page (`components/world`): one fixed WebGL canvas that outlives route changes, with the 3D Merge Y (BRAND.md section 5) and a lattice of crosshairs. A page declares chapters with `data-world="<pose>"` on its sections, `data-chapter="<label>"` for the chapter ruler and `data-world-span` for a longer move; the Y eases from pose to pose as chapters pass, and turns once on its way into the work. Poses are in `worldScene.js`: side by side with the copy from 1280px, above it below. Pages without chapters get the lattice and, from 1280px, the mark in the right of the page header, which leaves with the header. Colours are read from the tokens. Decoration: `aria-hidden`, no pointer events, absent without WebGL |
| Intro | With `World`, once per visit, on Home: the page waits about 1.5s while the Y's construction drawing draws itself, the slogan is typed under it in mono and the mark fills in. Any scroll, tap or key ends it; a missing scene ends it after 3s. Not played under reduced motion |
| Chapter ruler | With `World`: a tick per labelled chapter on the left edge from 1280px, the current one longer and (from 1440px) named. Each tick is a button |
| Tour | The first visit (`components/tour`, mounted by `Pages` in `App.jsx`): after the intro, every page is in the document, one under the last (Home, Projects, CV, About, Writing, Contact), and the page moves down through them by itself at 0.7 of a viewport a second, about a minute. The pages are the real ones; the tour only moves the scroll. A strip on the bottom edge names the page it is passing, fills a hairline with the distance covered, and has Pause and Skip the tour; each page after the first opens under a strip with its number and name. The wheel, the keys or a dragged scrollbar push the page and the drift carries on from there; it holds while a finger or the mouse button is down; the space bar, or starting to use a control on a page, pauses it. It ends at the bottom of the last page, on Skip, on Escape or on a link: the site fades to the home page at its top, on `/`. It plays once (`localStorage`), only for a reader who arrives on `/`, never under reduced motion and never for a crawler; `/?tour=1` plays it again. While it runs only the home page writes the document head, and the chapter ruler and the back-to-top button are hidden |
| `OrbitWorks` | Home's first two chapters on one pinned stage (`components/orbit`). The way in (110svh of scroll): the claim fades, the Y turns to the centre, a giant "Work" in the hairline tone crosses behind it, and the cards arrive from beyond the frame. The orbit (190svh): every project and post as a card on a globe in CSS 3D, 40 cards on five rings, each a real button, around the Y at its core; scroll turns it once, drag turns it by hand, a click or Enter brings a card forward and opens it, arrow keys step, Esc or scrolling on closes. Cards are the generated covers at 480px (`npm run thumbs:build`), opaque while they face the reader |
| `CaseStudy` | The page for a full case study (`components/casestudy`; a project with a brief or headline figures). The product's screen, or its diagram, is pinned behind the opening in greyscale under a veil of the ground, and the copy scrolls over it. The title stands in line boxes in the lower left and settles into place; small type sits on chips of the ground, so nothing is set straight on the picture. Then the claim and brief, the figures in corner brackets, the decisions as rows that arrive from the left and the right, the features as a hairline grid whose cells answer the pointer, the Lighthouse run and the stack. The other projects sit on one row that the page's scroll moves sideways from 1024px (below that it scrolls by hand), under a slow line of type in the hairline tone. At the close the Merge Y is a window onto the product in full colour and opens until the picture fills the frame (BRAND.md section 5). The title is the one heading set above the type scale (up to 112px). Earlier builds keep the short page in `pages/ProjectDetail.jsx`. Without motion it is the same content in the same order, flat |
| `StatementStage` | A page's opening as a stage (`components/stage`), used on Projects. The section's name is a large word drawn by its outline in the muted tone, each letter's stroke running round it once; the page's claim (the h1) is set line by line, each line rising 8px as an ink box sweeps in behind it from the left; a short paragraph fades in after them. From 1280px the world's Merge Y stands in the middle (pose `vision`) and the stage is pinned for 70svh, then the copy fades and the Y turns away (pose `leave`). The entrance is time-based and plays once on load; scroll only drives the exit. Below 1280px it is a page header. Under reduced motion nothing is pinned or fades |
| `ProjectSlides` | The projects as a slideshow (`components/stage`), used on Projects: one project to a screen on a pinned stage. Each slide is a board standing at an angle on the left, a slab in flat palette faces with the product's screen, its diagram or its cover on it, and the copy on the right: count, role and status, title, headline marker, claim, figures, stack and links. Scroll changes the slide: the board on stage turns away to the left as the next swings in from the right, the title rises out of its line and the copy follows a line at a time; each board leans a little with the scroll. With a wheel or trackpad the page is carried from one slide to the next, so one push is one project; under a finger it scrolls freely and the nearer slide is on stage. The arrows and the rail move the page to a slide, the rail's current segment is the signal marker, and a slide that takes keyboard focus is brought onto the stage. Below 1024px the board stands above the copy. Under reduced motion, or in a viewport too short to hold a slide, it is a flat list: picture, then copy, one project under the other |
| About page | `pages/About.jsx`, in the order of one reference (a studio's About page). The page's name rises a letter at a time over the headline marker. The position, the copy, the stack line and the portrait sit in the right two thirds; the left third holds the title and a mono margin note. Experience is a table of hairline rows (period and organisation, then role, detail and source) over a photograph set in grey under a veil of the ground, with leadership and volunteering behind a disclosure. How I work uses the same rows. Trusted by is two lines of square logo tiles drifting opposite ways at 40px a second: the organisations built for or worked in, then the community and volunteering ones. The tiles are light in both themes; a mark that brings its own ground fills its tile, a mark drawn in white stands on the dark tone, and an entry with no file is set as its name in type. The lines do not stop under the pointer: a sideways drag or wheel pushes a line, each push adding to the last, and it eases back to its own pace; a click on the lines or the Pause button stops both. A screen reader gets the names as a list. The gallery is a two-column mosaic (a wide picture, pairs, a tall one beside two) in grey; a picture rises 50px as it enters and takes its colour under the pointer. Blocks and rows rise once as they enter the viewport. Under reduced motion nothing is hidden or moves and the logos stand in rows |
| CV page | `pages/CV.jsx` and `components/cv`: the record as something to move through, in four parts. The document: the PDF's own page renders as two sheets standing in 3D beside the headline and the download (`Sheets`); the stack leans towards the pointer, and a click on the sheet behind, or a sideways drag, turns the page with a side step so the sheets never pass through each other; the sheet in front opens the PDF at its page. From 1280px the Merge Y stands between the copy and the sheets (the world's `sheets` pose). The record: every role in `data/experience.js` on one axis, newest first (`Timeline`, `records.js`). From 1024px the rail stays in view with the three filters, the dates of the entry being read and a tick for each role with the year where it changes; the current tick is the signal marker and a tick brings its entry to the reading line. The entries pass that line like the face of a drum: flat and full at the line, turned away and dimmed above and below. The page scrolls as usual; nothing holds it. Below 1024px the dates are a strip under the header. The certificates: every scan on a ring seen from outside (`CertificateRing`, `ring.js`), grey until opened, loaded from 480px copies (`npm run thumbs:build`). It turns at 40px a second and does not stop under the pointer; a sideways drag or wheel pushes it and each push adds to the last; a category closes the ring up around its certificates; a click opens one at full size in colour (`CertificateViewer`), and a card seen from behind is a blank slab that comes round on a click. The arrows step one certificate and hold the ring, View opens the one in front, Pause holds it, and a folded list names all of them for a keyboard or screen reader. The close repeats the download. Under reduced motion the sheets stand still, the record is a flat list and the certificates are `CertificatesSection`, the flat grid |
| Filter button | `.ybz-filter`: a control that narrows a list in place (the CV record, the certificate ring, the Writing index). Square, mono count after the label; pressed is the ink fill. State is `aria-pressed` |
| Writing index | `pages/BlogList.jsx` and `components/writing/Corridor.jsx`: the articles as a line of pages standing in depth on a pinned stage, newest in front. Scroll walks the line: the page in front flies past to the left, the next comes forward, and its title, summary and stack arrive beside it. The pages behind lean with the pointer and take the ground's tone with distance. The bar under them has arrows, the place in the line and a rail with a tick for each article (the current tick is the signal marker); a click on a page behind, a tick, an arrow or keyboard focus brings that article forward, and the page in front opens it. The topic filters (a tag shared by more than one article) re-form the line around their articles. From 1280px the Merge Y stands above the line (the world's `corridor` pose) and grows as the line is walked. The page scrolls as usual; nothing holds it. Below 1024px the line is above the copy. Under reduced motion, or on a viewport too short for the stage (640px from 1024px wide, 600px below), it is a flat list with the same filters and no Merge Y over it |
| Article | `pages/BlogPost.jsx` and `components/writing/article.js`. The text is never moved: it is for reading. Around it: a 2px ink line under the header strip that fills with the reading; the cover, which stands tilted back and lies flat as the reading starts; an outline of the article's h2s that stays beside the text from 1280px (a folded list below), marks the section being read with the signal marker and jumps to one on a click; and at the close a raised band where the next article's cover turns in beside its title. A link to `#section` lands on that section. Share copies the link and says so in place. Under reduced motion the cover lies flat, the line and the outline still work, and nothing turns |
| Contact page | `pages/Contact.jsx`, `ContactForm` and `components/contact`. The form's state is in `useContactForm`, so the form and the sheet beside it read the same thing. The sheet (`MessageSheet`) is the message as a spec sheet standing in 3D: it fills in as the form is written, the row for the field in focus carries the signal marker, and it leans a little with the pointer. It has two faces: a change of subject turns it over to a face set for that subject. Sending plays one scene, about 3.5s: the sheet folds in three, goes into an envelope in the shape of a paper plane (two wings and a keel in the surface tone, a signal square as its stamp), the plane dips, flies up and to the right past the Merge Y and off the page, and a receipt of what went out rises where the sheet stood, while the form steps back to one line and a button for another message. It is a picture of the form and is hidden from assistive tech. From 1280px the Merge Y stands to the right of the sheet (the world's `letter` pose) and turns to the field being written. Below 1024px the form leads and the sheet follows it. The direct lines under them are tiles that lean towards the pointer over them. Under reduced motion the sheet stands still and changes face at once, nothing flies, and the tiles do not lean |
| `SmoothScroll` | Lenis on the wheel, so the chapters read as one move. It smooths, it does not snap or redirect. Touch scrolling is native. Not mounted under reduced motion. Everything that scrolls by code goes through `utils/scroll.js` |
| `DecisionRecord` | A decision as a spec-sheet record: a hairline-framed surface that follows the theme; its one signal mark is the status square. Facts only |
| `Signet` | The Merge Y, drawn from `brand-kit/brand.json`. `mono` for the all-ink version |
| `CoverImage` | A generated blog or project cover in the active theme: an article's banner and the social image. Never in an index beside text that repeats it. Put it in `ybz-frame ybz-frame--cover`. Regenerate with `brand-kit/tools/build_covers.py` |
| `Wordmark` | Merge Y + name + descriptor: the primary logo |

## Classes

| Class | Role |
|---|---|
| `ybz-display-1` | Page h1. 36 → 44 → 60px Plex Sans 600, -0.01em |
| `ybz-display-2` | Section h2. 26 → 32px Plex Sans 600 |
| `ybz-title` | Card and row titles. Plex Sans 500, 20px |
| `ybz-lede` / `ybz-body` | 20px intro paragraph / 16px running text, line height 1.6 |
| `ybz-eyebrow` | Label. Plex Mono 13px, muted, sentence case |
| `ybz-section-strip` | The section strip inside `SectionHeader`. Numbers come from a CSS counter reset on `<main>` |
| `ybz-meta` | Mono, sentence case, muted. Periods, counters, short labels |
| `ybz-source` | Mono, muted. URLs, stacks, citations |
| `ybz-figure` | Mono numbers, tabular, ink |
| `ybz-key-rule` | The 2px signal rule across the top of the one key figure's column, per page. The page's one confident mark of colour |
| `ybz-rule` | The headline marker: 2px × 32px, signal. Page titles only |
| `ybz-gridlines` | The 12 hairline columns drawn by `GridLines` |
| `ybz-photo` | Greyscale for portraits, product thumbnails and certificate scans in a grid, so no image outshouts the signal. Full colour only where the image is the subject (a case-study screenshot, an enlarged certificate) |
| `ybz-btn` + variant | Buttons. Use `Button` instead |
| `ybz-input` | Form fields, same geometry as buttons |
| `ybz-chip` | Filter toggles. Set `aria-pressed` |
| `ybz-inset` | A box inside a card (a slot, a nested panel, a preview frame). Takes the fill the card is not using |
| `ybz-plate` | Light plate behind a third-party logo |
| `ybz-frame` | Surface mat behind screenshots and certificates |
| `ybz-enter` | The one load animation |

## Rules

- **Colour.** Only `--ybz-*` tokens or Tailwind's bridged names (`text-bone`,
  `text-slate-body`, `text-muted`, `text-accent`, `bg-ink`, `bg-obsidian`,
  `bg-card`, `bg-raised`, `border-edge`, `border-hairline`, `border-mid`).
  Signal on type is `text-accent` (`--ybz-accent-type`) and is rare: errors,
  syntax, nothing structural. Labels, numbers, counters and hover states are
  ink or muted. Signal is never a fill behind text.
- **The grid.** Every multi-column block uses `md:grid-cols-12 md:gap-x-6`
  inside the page container. Label and body rows are 3 / 7 (+ 2 for a trailing
  link) or 3 / 9; figure rows are 4 / 4 / 4. No arbitrary column widths
  (`grid-cols-[16rem_1fr]`), and no negative margins that push a hairline past
  the container edge.
- **Figure and ground.** On a plain section a box is an outline: `--ybz-card`
  is the paper, and its hairline is the edge. On a raised band it is
  `--ybz-raised` (`.bg-obsidian` swaps it): paper in light, a lighter step in
  dark, so a box on a band is always lifted, never a hole. `--ybz-inset`
  (surface) fills a box inside a card. So use `ybz-card` / `bg-card` for boxes and `ybz-inset` / `bg-inset` for
  boxes inside them. Never hard-code a box fill, and never leave a bordered box
  inside a card unfilled.
- **Theme.** Light is the default and has no attribute. Dark sets
  `data-theme="dark"` on `<html>`, from the visitor's choice or their system.
- **Type.** IBM Plex Sans, Plex Mono, Plex Sans Arabic. Weights 400 to 600. No
  italic, no all-caps, nothing under 13px on public pages.
- **Spacing.** Tailwind's 4px scale only. No arbitrary `[13px]` values.
- **Radius.** 2 (small controls), 4 (buttons, cards, inputs), 8 (large panels). Nothing is a pill.
- **Icons.** lucide, 16px in text and buttons, 18px standalone, stroke 1.75, text-role colour.
- **Motion.** `--ybz-ease`; 150ms feedback, 420ms entrance. Transition colour,
  border, background, opacity, transform by name — never `transition-all`. No hover
  lift, no glow, no scale on hover, no scroll-linked motion, no loops. One entrance
  per page, in `PageHeader`, and a 420ms opacity fade of the route. Twelve
  exceptions, where the motion is the content: `World` (the intro, and the Merge
  Y following the chapters), `OrbitWorks` (the way in, and the globe turning
  with scroll and drifting), `SystemHero` (its camera follows scroll and its
  requests loop), `CaseStudy` (its own entrance, rows that arrive once, a
  strip and a window that follow scroll, a scroll cue and a line of type that
  loop, and a hover that scales a numeral and rolls a button label),
  `StatementStage` (a word drawn by its outline, lines swept in, a pinned
  opening that fades with scroll), `ProjectSlides` (boards that turn with
  the scroll and copy that arrives a line at a time), the About page (a
  title that rises by the letter, blocks that rise once, two lines of logos
  that loop, can be pushed by hand and stop on a click, and a photograph that takes its colour
  under the pointer), the CV page (sheets that lean with the pointer and
  turn, entries that tilt past a reading line with the scroll, and a ring of
  certificates that turns, can be pushed by hand and re-forms for a
  category), the Writing index (a line of pages that scroll walks, that
  leans with the pointer and re-forms for a topic), an article (a reading
  line, a cover that lies flat with the scroll and the next article's cover
  turning in once) and the Contact page (a sheet that leans with the pointer
  and turns over, a paper plane that carries the message off when it is sent,
  and tiles that lean under it) and the first-visit tour
  (the page moves down through every page by itself, once). Only
  `ProjectSlides` redirects the scroll, and only for a wheel or trackpad: it
  carries the page to the next slide, and leaves a jump (the End key, a
  dragged scrollbar) alone. Only the tour moves the scroll without the
  reader, and any push from the reader is kept. Under
  `prefers-reduced-motion` there is no intro, no tour and nothing turns or flies: the Y
  jumps between front-facing stills, the stage cross-fades, a case study is
  laid out flat with a still window, the slideshow is a flat list, and the
  CV is still sheets, a flat list and a grid of certificates, the Writing
  index is a flat list, an article's cover lies flat and the contact sheet
  stands still.
- **Images.** Third-party screenshots sit in `ybz-frame` at a fixed aspect ratio.
- **Copy.** Peer voice, sentence case, no exclamation marks, no emoji, no unsourced
  claims, no age-led framing.

## Checks

The CV is printed from `scripts/cv/cv.html`, never edited as a PDF:

```bash
CHROME=/path/to/chrome npm run cv:build   # PDF + page PNGs for /cv
```

```bash
npm run lint
npm run brand:check
python3 brand-kit/tools/verify.py
```

Then the `brand-kit/BRAND.md` section 12 self-check.
