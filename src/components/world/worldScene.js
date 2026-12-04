/**
 * The site's persistent world: one WebGL scene, fixed behind every page, that
 * outlives route changes. Its one object is the Merge Y, built from the
 * geometry in brand-kit/brand.json and extruded by its own stroke width.
 *
 * The Y is the solid mark everywhere it rests: main line in ink, branch in
 * signal, seam open (BRAND.md section 5, "The Merge Y in 3D"). It is drawn as
 * its own construction drawing, on the 48-unit grid it is built on, only once:
 * in the intro that plays on the first visit, where the lines draw themselves
 * and the mark fills in.
 *
 * World.jsx tells the scene which pose to hold (one per page chapter) and how
 * far it is between two of them; the scene eases there. Colours are read from
 * the --ybz-* tokens, so nothing here carries a hex of its own.
 *
 * The Y turns freely on the way between poses. Every pose it rests in shows
 * its front: mirrored, it is not the mark.
 */
import {
  CanvasTexture,
  Color,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  LinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Shape,
  WebGLRenderer,
} from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import brand from "../../../brand-kit/brand.json";
import {
  Strokes,
  clamp01,
  drawEachFromItsStart,
  lerp,
  smooth,
} from "../three/draw.js";
import { link } from "./link.js";

const { main, branch, grid: GRID } = brand.marks.glyph;

const FOV = 30;
const DISTANCE = 12;
const HALF_HEIGHT = DISTANCE * Math.tan(MathUtils.degToRad(FOV / 2));

/* The glyph's 48-unit grid, centred, y up. The Y is 40 units tall, so 2 world
   units; it is extruded by its 12-unit stroke width. */
const UNIT = 1 / 20;
const at = ([x, y]) => [(x - GRID / 2) * UNIT, (GRID / 2 - y) * UNIT];
const DEPTH = 12 * UNIT;
const FRONT = DEPTH / 2 + 0.004;

/* ---------- poses ----------
   x, y   where the Y sits, as a fraction of the half viewport (0 is centre)
   s      its height as a fraction of the viewport height
   rx, ry its turn. The home walk makes one full turn on its way from the
          claim into the work, so every pose after that is written from TURN.
   solid, branch   how filled the main line and the branch are (0 is paper)
   construct       how present the construction drawing is
   alpha  the whole Y;  grid  the crosshair lattice behind it
   sway   how much it idles;  follow  how much it leans with the globe
   gain   how much it grows along a walk towards it (link.near)
   look   how much it turns to what the page points at (link.lookX, lookY) */
const TURN = -Math.PI * 2;
const NEAR_GAIN = 1.2; // how much larger the Y is at the end of a walk to it
const HIDDEN = {
  x: 1.5,
  y: 0,
  s: 0.5,
  rx: 0,
  ry: -0.8,
  solid: 1,
  branch: 1,
  construct: 0,
  alpha: 0,
  grid: 0,
  sway: 0,
  follow: 0,
  gain: 0,
  look: 0,
};
const MARK = {
  solid: 1,
  branch: 1,
  construct: 0,
  alpha: 1,
  grid: 0.8,
  follow: 0,
  gain: 0,
  look: 0,
};
const AWAY = { ...HIDDEN, ry: TURN - 0.8 };

const POSES = {
  wide: {
    kv: { ...MARK, x: 0.5, y: -0.03, s: 0.7, rx: 0.1, ry: -0.5, sway: 1 },
    // The core of the globe: World puts it there (setAnchor("works", ...)).
    works: {
      ...MARK,
      x: 0,
      y: -0.07,
      s: 0.4,
      rx: 0,
      ry: TURN,
      grid: 0.7,
      sway: 0.6,
      follow: 1,
    },
    statement: {
      ...MARK,
      x: 0.52,
      y: -0.02,
      s: 0.66,
      rx: 0.14,
      ry: TURN + 0.6,
      sway: 0.8,
    },
    slogan: {
      ...MARK,
      x: 0.5,
      y: -0.02,
      s: 0.7,
      rx: -0.08,
      ry: TURN - 0.62,
      sway: 0.8,
    },
    system: AWAY,
    proof: AWAY,
    // A page that carries its own picture: the lattice stays, the mark goes.
    quiet: { ...HIDDEN, grid: 0.45 },
    // A page's opening stage (stage/StatementStage): the Y in the middle,
    // the claim to its right. It turns once as it leaves.
    vision: { ...MARK, x: 0.12, y: 0.04, s: 0.6, rx: 0.1, ry: -0.45, sway: 1 },
    leave: { ...AWAY, grid: 0.45 },
    // The CV's opening (components/cv/Sheets): the Y stands between the copy
    // and the sheets, half behind them.
    sheets: {
      ...MARK,
      x: 0.13,
      y: 0.02,
      s: 0.56,
      rx: 0.08,
      ry: -0.42,
      sway: 0.8,
    },
    // The writing index (components/writing/Corridor): the Y stands at the
    // far end of the line of pages and grows as the reader nears it
    // (link.near).
    corridor: {
      ...MARK,
      x: 0.2,
      y: 0.44,
      s: 0.15,
      rx: 0.08,
      ry: -0.42,
      sway: 0.6,
      gain: 1,
    },
    // The Contact page: beside the sheet the message is written on. It turns
    // to the field in focus (link.lookX, link.lookY).
    letter: {
      ...MARK,
      x: 0.77,
      y: 0.1,
      s: 0.32,
      rx: 0.08,
      ry: -0.42,
      sway: 0.6,
      look: 1,
    },
    // High in the viewport: the footer rises under it at the end of the page.
    outro: {
      ...MARK,
      x: 0.54,
      y: 0.3,
      s: 0.46,
      rx: 0.08,
      ry: TURN - 0.46,
      sway: 1,
    },
    end: {
      ...MARK,
      x: 0.54,
      y: 0.46,
      s: 0.38,
      rx: 0.08,
      ry: TURN - 0.46,
      sway: 1,
    },
    // Every other page: the lattice alone, unless the page has room for the
    // mark in its header (PAGE_MARK, below).
    page: { ...HIDDEN, grid: 0.45 },
    pageDeep: { ...HIDDEN, grid: 0.45 },
  },
  narrow: {
    // Below 1280px the Y stands above the copy, never behind it.
    kv: { ...MARK, x: 0, y: 0.5, s: 0.3, rx: 0.1, ry: -0.45, sway: 1 },
    works: {
      ...MARK,
      x: 0,
      y: -0.07,
      s: 0.3,
      rx: 0,
      ry: TURN,
      grid: 0.7,
      sway: 0.6,
      follow: 1,
    },
    statement: {
      ...MARK,
      x: 0,
      y: 0.56,
      s: 0.28,
      rx: 0.14,
      ry: TURN + 0.55,
      sway: 0.8,
    },
    slogan: {
      ...MARK,
      x: 0,
      y: 0.56,
      s: 0.28,
      rx: -0.08,
      ry: TURN - 0.55,
      sway: 0.8,
    },
    system: AWAY,
    proof: AWAY,
    // A page that carries its own picture: the lattice stays, the mark goes.
    quiet: { ...HIDDEN, grid: 0.45 },
    // Below 1280px the opening stage is a flat header with no room for it.
    vision: { ...HIDDEN, grid: 0.45 },
    leave: { ...HIDDEN, grid: 0.45 },
    sheets: { ...HIDDEN, grid: 0.45 },
    corridor: { ...HIDDEN, grid: 0.45 },
    letter: { ...HIDDEN, grid: 0.45 },
    outro: {
      ...MARK,
      x: 0,
      y: 0.56,
      s: 0.28,
      rx: 0.08,
      ry: TURN - 0.46,
      sway: 1,
    },
    // The close scrolls up through where the Y stands, so the Y leaves first.
    end: { ...AWAY, x: 0, y: 0.9, s: 0.28 },
    page: { ...HIDDEN, grid: 0.45 },
    pageDeep: { ...HIDDEN, grid: 0.45 },
  },
};

/* The mark that stands in the free right of a page header. World says where
   (setAnchor("page", ...)); it leaves with the header. */
const PAGE_MARK = { ...MARK, rx: 0.1, ry: -0.5, grid: 0.45, sway: 0.8 };
const PAGE_TRAVEL = 0.6; // viewports of scroll between page and pageDeep

/* The intro, on the first visit: the Y stands in the middle of an empty page
   as its construction drawing, the lines draw themselves, the mark fills in,
   and it leaves for the pose the page asks for. Times in milliseconds. */
const INTRO = {
  wide: { x: 0, y: 0.08, s: 0.5 },
  narrow: { x: 0, y: 0.12, s: 0.34 },
  lines: 1000, // the guides are drawn by here
  fill: 1150, // the mark starts to fill
  handover: 1450, // the page may come in
  end: 1750, // the Y is released to its pose
};
const ALL = 1e4; // a dash this long shows the whole line

const KEYS = Object.keys(HIDDEN);

const readPalette = () => {
  const styles = getComputedStyle(document.documentElement);
  const token = (name) => new Color(styles.getPropertyValue(name).trim());
  return {
    ground: token("--ybz-ink"),
    surface: token("--ybz-surface"),
    ink: token("--ybz-bone"),
    muted: token("--ybz-muted"),
    mid: token("--ybz-mid"),
    edge: token("--ybz-edge"),
    signal: token("--ybz-signal"),
    signalDeep: token("--ybz-accent-type"),
  };
};

const extrude = (points) => {
  const shape = new Shape();
  points
    .map(at)
    .forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, {
    depth: DEPTH,
    bevelEnabled: false,
  });
  geometry.translate(0, 0, -DEPTH / 2);
  return geometry;
};

/** A line through two glyph points, run on past both of them. */
const through = (strokes, a, b, past) => {
  const [ax, ay] = at(a);
  const [bx, by] = at(b);
  const length = Math.hypot(bx - ax, by - ay);
  const dx = ((bx - ax) / length) * past * UNIT;
  const dy = ((by - ay) / length) * past * UNIT;
  strokes.seg([ax - dx, ay - dy, FRONT], [bx + dx, by + dy, FRONT]);
};

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion: boolean }} options
 */
export function createWorldScene(canvas, { reducedMotion }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearAlpha(0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, DISTANCE);
  let palette = readPalette();

  /* ---------- the Y ---------- */

  const face = () =>
    new MeshBasicMaterial({
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
  const mainCap = face();
  const mainSide = face();
  const branchCap = face();
  const branchSide = face();

  // Dashed, with one dash as long as the line: shortening the dash is how a
  // line draws itself in the intro.
  const drawn = { dashed: true, dashSize: ALL, gapSize: ALL };
  const edgeLine = new LineMaterial({
    linewidth: 1.5,
    transparent: true,
    ...drawn,
  });
  const guideLine = new LineMaterial({
    linewidth: 1,
    transparent: true,
    depthWrite: false,
    ...drawn,
  });
  const wallLine = new LineMaterial({
    linewidth: 1,
    transparent: true,
    depthWrite: false,
  });

  const mark = new Group();
  scene.add(mark);
  const disposables = [];

  const edges = [];
  for (const [points, materials] of [
    [main, [mainCap, mainSide]],
    [branch, [branchCap, branchSide]],
  ]) {
    const geometry = extrude(points);
    mark.add(new Mesh(geometry, materials));
    const outline = new EdgesGeometry(geometry, 20);
    edges.push(...outline.attributes.position.array);
    outline.dispose();
    disposables.push(geometry);
  }
  const edgeGeometry = new LineSegmentsGeometry();
  edgeGeometry.setPositions(edges);
  disposables.push(edgeGeometry);
  mark.add(drawEachFromItsStart(new LineSegments2(edgeGeometry, edgeLine)));

  /* The construction drawing, on the Y's front face: the 48-unit grid in
     12-unit steps, cap height and baseline, and each edge run past its ends. */
  const guides = new Strokes();
  for (let i = 0; i <= GRID; i += 12) {
    guides.seg([...at([i, 0]), FRONT], [...at([i, GRID]), FRONT]);
    guides.seg([...at([0, i]), FRONT], [...at([GRID, i]), FRONT]);
  }
  through(guides, [6, 4], [42, 4], 16); // cap height
  through(guides, [18, 44], [30, 44], 28); // baseline
  through(guides, [18, 25], [18, 44], 30); // stem
  through(guides, [30, 25], [30, 44], 30);
  through(guides, [42, 4], [30, 25], 14); // main arm
  through(guides, [30, 4], [18, 25], 14);
  through(guides, [6, 4], [17.08, 23.39], 14); // branch
  through(guides, [18, 4], [23.08, 12.89], 14);
  const guideObject = drawEachFromItsStart(guides.build(guideLine));
  disposables.push(guideObject.geometry);
  mark.add(guideObject);

  /* ---------- the lattice behind it ---------- */

  const PITCH = 1.2;
  const wall = new Strokes();
  for (let x = -16; x <= 16; x++) {
    for (let y = -9; y <= 9; y++) {
      const cx = x * PITCH;
      const cy = y * PITCH;
      wall.seg([cx - 0.07, cy, 0], [cx + 0.07, cy, 0]);
      wall.seg([cx, cy - 0.07, 0], [cx, cy + 0.07, 0]);
    }
  }
  const wallObject = wall.build(wallLine);
  disposables.push(wallObject.geometry);
  wallObject.position.z = -4;
  scene.add(wallObject);

  /* ---------- the giant word behind it ----------
     One word in the headline face, far larger than the Y, that passes behind
     it on the way into the work. It is a texture so that it can sit behind the
     Y and in front of the lattice; its colour is the hairline token. */

  const WORD_Z = -3;
  const wordMaterial = new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    opacity: 0,
  });
  const wordGeometry = new PlaneGeometry(1, 1);
  const wordObject = new Mesh(wordGeometry, wordMaterial);
  wordObject.position.z = WORD_Z;
  wordObject.visible = false;
  scene.add(wordObject);
  disposables.push(wordGeometry);
  let wordAspect = 2.4;

  const paintWord = (text) => {
    const family =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--ybz-display")
        .trim() || "sans-serif";
    const size = 560;
    const font = `600 ${size}px ${family}`;
    const paint = () => {
      if (state.disposed) return;
      const sheet = document.createElement("canvas");
      const context = sheet.getContext("2d");
      context.font = font;
      const width = Math.ceil(context.measureText(text).width);
      sheet.width = Math.min(4096, width + 40);
      sheet.height = Math.ceil(size * 1.15);
      context.font = font;
      context.textBaseline = "alphabetic";
      context.fillStyle = "white"; // a mask: the material gives the colour
      context.fillText(text, 20, size * 0.88);
      wordMaterial.map?.dispose();
      const texture = new CanvasTexture(sheet);
      texture.minFilter = LinearFilter;
      texture.generateMipmaps = false;
      wordMaterial.map = texture;
      wordMaterial.needsUpdate = true;
      wordAspect = sheet.width / sheet.height;
      invalidate();
    };
    // Wait for the headline face, or the word is set in the fallback.
    (document.fonts?.load(font, text) ?? Promise.resolve()).then(paint, paint);
  };

  /* ---------- state ---------- */

  const state = {
    width: 1,
    height: 1,
    narrow: false,
    current: { ...HIDDEN },
    target: { ...HIDDEN },
    from: "page",
    to: "page",
    t: 0,
    scroll: 0,
    anchors: { works: null, page: null },
    pointerX: 0,
    pointerY: 0,
    easedX: 0,
    near: 0, // link.near, lookX and lookY, eased
    lookX: 0,
    lookY: 0,
    easedY: 0,
    time: 0,
    last: 0,
    started: 0,
    frame: 0,
    first: true,
    intro: null, // { start, onDone, handed } while the intro plays
    disposed: false,
  };

  const scratch = new Color();
  const scratchB = new Color();

  const poseOf = (set, name) => {
    const pose = set[name] || set.page;
    const { works, page } = state.anchors;
    // In the works chapter the Y is the globe's core, wherever the page puts it.
    if (name === "works" && works) return { ...pose, ...works };
    if (name === "page" && page) return { ...PAGE_MARK, ...page };
    if (name === "pageDeep" && page) {
      return { ...PAGE_MARK, ...page, y: page.y + PAGE_TRAVEL * 2 };
    }
    return pose;
  };

  const retarget = () => {
    const set = POSES[state.narrow ? "narrow" : "wide"];
    const a = poseOf(set, state.from);
    const b = poseOf(set, state.to);
    for (const key of KEYS) state.target[key] = lerp(a[key], b[key], state.t);
    if (reducedMotion) {
      // Stills only: no pose is held part-way through the turn, back to front.
      state.target.ry = lerp(
        a.ry - TURN * Math.round(a.ry / TURN),
        b.ry - TURN * Math.round(b.ry / TURN),
        state.t
      );
    }
  };

  const resize = () => {
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    state.narrow = state.width < 1280;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(state.width, state.height, false);
    camera.aspect = state.width / state.height;
    camera.updateProjectionMatrix();
    retarget();
    invalidate();
  };

  const applyPalette = () => {
    guideLine.color.copy(palette.mid);
    wallLine.color.copy(palette.mid);
    edgeLine.color.copy(palette.ink);
    wordMaterial.color.copy(palette.edge);
  };
  applyPalette();

  const draw = () => {
    const pose = state.current;
    const halfWidth = HALF_HEIGHT * camera.aspect;
    const idle = reducedMotion
      ? 0
      : Math.sin(state.time * 0.5) * 0.11 * pose.sway;

    mark.visible = pose.alpha > 0.01;
    mark.position.set(pose.x * halfWidth, pose.y * HALF_HEIGHT, 0);
    mark.scale.setScalar(
      pose.s * HALF_HEIGHT * (1 + state.near * NEAR_GAIN * pose.gain)
    );
    // At the globe's core it leans with the globe, never as far as its back.
    mark.rotation.set(
      pose.rx +
        state.easedY * 0.05 +
        state.lookX * pose.look +
        link.tilt * 0.5 * pose.follow,
      pose.ry +
        idle +
        state.lookY * pose.look +
        state.easedX * 0.08 +
        Math.sin(link.spin) * 0.42 * pose.follow,
      0
    );

    const a = pose.alpha;
    const paper = scratch.copy(palette.ground).lerp(palette.surface, a);
    mainCap.color.copy(palette.ground).lerp(palette.ink, pose.solid * a);
    mainSide.color.copy(paper).lerp(palette.muted, pose.solid * a);
    branchCap.color.copy(palette.ground).lerp(palette.signal, pose.branch * a);
    branchSide.color
      .copy(paper)
      .lerp(scratchB.copy(palette.signalDeep), pose.branch * a);

    // The solid mark carries no outline; the drawing is all outline.
    edgeLine.opacity = a * (1 - pose.solid);
    guideLine.opacity = a * pose.construct;
    guideObject.visible = guideLine.opacity > 0.01;

    wallObject.visible = pose.grid > 0.01;
    wallLine.opacity = pose.grid;
    // The lattice drifts with the page, a little slower than the content.
    const drift = (state.scroll / Math.max(1, state.height)) * 0.9;
    wallObject.position.y = ((drift % PITCH) + PITCH) % PITCH;
    wallObject.position.x = -state.easedX * 0.12;

    wordObject.visible = link.word > 0.01 && Boolean(wordMaterial.map);
    if (wordObject.visible) {
      // Sized against the viewport at its own depth: most of the height on a
      // wide screen, and never wider than about one and a half screens.
      const depth = (DISTANCE - WORD_Z) / DISTANCE;
      const high =
        Math.min(1.5, (camera.aspect * 2.9) / wordAspect) * HALF_HEIGHT * depth;
      wordObject.scale.set(high * wordAspect, high, 1);
      wordObject.position.x = link.wordX * halfWidth * depth * 0.9;
      wordObject.position.y = -0.04 * HALF_HEIGHT;
      wordMaterial.opacity = link.word;
    }

    renderer.render(scene, camera);
  };

  const frame = (now) => {
    state.frame = 0;
    if (state.disposed) return;
    const dt = Math.min(0.05, state.last ? (now - state.last) / 1000 : 0.016);
    state.last = now;
    if (!state.started) state.started = now;

    if (state.intro) {
      const intro = state.intro;
      if (!intro.start) intro.start = now;
      const elapsed = now - intro.start;
      const filled = smooth((elapsed - INTRO.fill) / 450);
      Object.assign(state.current, {
        ...INTRO[state.narrow ? "narrow" : "wide"],
        rx: 0,
        ry: 0,
        sway: 0,
        follow: 0,
        alpha: 1,
        solid: filled,
        branch: filled,
        construct: 1 - smooth((elapsed - INTRO.fill - 150) / 450),
        grid: 0.8 * smooth(elapsed / 700),
      });
      // In the mark's own units: the longest guide is under 5, the longest edge under 2.
      guideLine.dashSize = 5 * smooth(elapsed / INTRO.lines);
      edgeLine.dashSize = 2 * smooth((elapsed - 250) / (INTRO.lines - 250));
      if (elapsed >= INTRO.handover && !intro.handed) {
        intro.handed = true;
        intro.onDone?.();
      }
      if (elapsed >= INTRO.end) {
        state.intro = null;
        guideLine.dashSize = ALL;
        edgeLine.dashSize = ALL;
      }
      state.first = false;
      state.time += dt;
    } else if (reducedMotion || state.first) {
      Object.assign(state.current, state.target);
      state.near = link.near;
      state.lookX = link.lookX;
      state.lookY = link.lookY;
      state.first = false;
    } else {
      state.time += dt;
      const k = 1 - Math.exp(-dt * 6);
      for (const key of KEYS)
        state.current[key] += (state.target[key] - state.current[key]) * k;
      state.easedX += (state.pointerX - state.easedX) * (1 - Math.exp(-dt * 4));
      state.easedY += (state.pointerY - state.easedY) * (1 - Math.exp(-dt * 4));
      state.near += (link.near - state.near) * k;
      state.lookX += (link.lookX - state.lookX) * (1 - Math.exp(-dt * 4));
      state.lookY += (link.lookY - state.lookY) * (1 - Math.exp(-dt * 4));
    }

    draw();

    const showing =
      state.current.alpha > 0.01 ||
      state.current.grid > 0.01 ||
      Boolean(state.intro);
    const moving = KEYS.some(
      (key) => Math.abs(state.target[key] - state.current[key]) > 0.001
    );
    if (!document.hidden && !reducedMotion && (showing || moving)) {
      state.frame = requestAnimationFrame(frame);
    }
  };

  function invalidate() {
    if (state.disposed || state.frame) return;
    state.last = 0;
    state.frame = requestAnimationFrame(frame);
  }

  /* ---------- the world outside ---------- */

  const onPointerMove = (event) => {
    state.pointerX = (event.clientX / state.width - 0.5) * 2;
    state.pointerY = (event.clientY / state.height - 0.5) * 2;
  };
  if (window.matchMedia("(pointer: fine)").matches && !reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
  }
  window.addEventListener("resize", resize);

  const onVisibilityChange = () => {
    if (!document.hidden) invalidate();
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  const themeObserver = new MutationObserver(() => {
    palette = readPalette();
    applyPalette();
    invalidate();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "class"],
  });

  const onContextLost = (event) => event.preventDefault();
  const onContextRestored = () => invalidate();
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  resize();

  return {
    /** Hold `from`, or be `t` of the way to `to`. Pose names are the chapters'. */
    setBlend(from, to, t) {
      state.from = from;
      state.to = to;
      state.t = clamp01(t);
      retarget();
      invalidate();
    },
    setScroll(y) {
      state.scroll = y;
      invalidate();
    },
    /** The giant word that passes behind the Y (link.word, link.wordX). */
    setWord(text) {
      paintWord(text);
    },
    /**
     * Play the intro: the mark draws itself in the middle of the page, fills
     * in, and leaves for its pose. `onDone` fires when the page may come in.
     */
    playIntro(onDone) {
      if (reducedMotion) {
        onDone?.();
        return;
      }
      state.intro = { start: 0, onDone, handed: false };
      invalidate();
    },
    /** End the intro now: the Y goes straight on to its pose. */
    skipIntro() {
      if (!state.intro) return;
      const { onDone, handed } = state.intro;
      state.intro = null;
      guideLine.dashSize = ALL;
      edgeLine.dashSize = ALL;
      state.current.solid = 1;
      state.current.branch = 1;
      state.current.construct = 0;
      if (!handed) onDone?.();
      invalidate();
    },
    /**
     * Where a pose that follows the page stands: `name` is "works" or "page",
     * `point` its centre in viewport pixels, with an optional `size` (the Y's
     * height). Null lets the pose go back to its default.
     */
    setAnchor(name, point) {
      state.anchors[name] = point && {
        x: (point.x / state.width - 0.5) * 2,
        y: -(point.y / state.height - 0.5) * 2,
        ...(point.size ? { s: point.size / state.height } : null),
      };
      retarget();
    },
    dispose() {
      state.disposed = true;
      cancelAnimationFrame(state.frame);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      themeObserver.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      for (const item of disposables) item.dispose();
      wordMaterial.map?.dispose();
      for (const material of [
        mainCap,
        mainSide,
        branchCap,
        branchSide,
        edgeLine,
        guideLine,
        wallLine,
        wordMaterial,
      ]) {
        material.dispose();
      }
      renderer.dispose();
    },
  };
}
