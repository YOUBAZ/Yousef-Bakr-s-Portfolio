/**
 * The Home hero's model: SafeStay, exploded into its three tiers and drawn as
 * a technical illustration. Ink hairlines on paper, hidden lines removed, one
 * signal colour for the requests that move through it.
 *
 * Plain three.js, no React: SystemHero mounts it on a canvas and feeds it a
 * progress value (0 = overview, 1–3 = the three published decisions). Every
 * part drawn here is on the SafeStay case study (public/data/projects.json):
 * two clients, a NestJS API that owns the contract's state, gates the flows
 * behind identity verification and schedules reminders, and PostgreSQL. Do
 * not add a part that is not.
 *
 * Colours are read from the --ybz-* tokens, so the model follows the theme
 * and never carries a hex of its own.
 */
import {
  BoxGeometry,
  Color,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { Strokes, along, blend, clamp01, lerp, smooth } from "../three/draw.js";

const FOV = 26;
const TAN_HALF_FOV = Math.tan(MathUtils.degToRad(FOV / 2));

/* ---------- the model's measurements, in world units ---------- */

const GAP = 1.9; // the explode distance between tiers
const SLAB = { w: 6, d: 4 };
const DATA = { y: 0, h: 0.24 };
const API = { y: GAP, h: 0.32 };
const GATE_Y = GAP * 1.52;
const CLIENTS = { y: GAP * 2, h: 0.1 };

const DATA_TOP = DATA.y + DATA.h / 2;
const API_TOP = API.y + API.h / 2;
const API_BOTTOM = API.y - API.h / 2;
const CLIENT_BOTTOM = CLIENTS.y - CLIENTS.h / 2;
const CLIENT_TOP = CLIENTS.y + CLIENTS.h / 2;

const FLUTTER = { x: -1.95, z: 0.1, w: 1.25, d: 2.3 };
const CONSOLE = { x: 1.05, z: 0.1, w: 3.2, d: 2.2 };

/* The contract's state machine: four states on a rail along the API's front. */
const RAIL_Z = 1.1;
const NODES_X = [-1.95, -0.65, 0.65, 1.95];
const NODE = { w: 0.56, h: 0.14, d: 0.56 };

const SCHEDULER = { x: 2.2, z: -1.1, w: 0.9, h: 0.26, d: 0.9 };
const SCHEDULER_TOP = API_TOP + SCHEDULER.h;
const OUTBOUND_END = 4.2;

const TILE = { cols: 6, rows: 4, size: 0.74, pitch: 0.94, h: 0.06 };

const LIFT = 0.012; // drawn detail sits this far above the face it is on

/* ---------- camera: one pose per stop ----------
   az and el in degrees, around `at`. `fit` scales the overview distance, so a
   close-up stays a close-up at every canvas size. */
const POSES = [
  { az: 40, el: 27, fit: 1, at: [0, GAP * 0.95, 0] },
  { az: 24, el: 31, fit: 0.82, at: [0.8, API_TOP, 0.5] },
  { az: -34, el: 19, fit: 0.84, at: [0.6, GATE_Y - 0.35, 0.3] },
  { az: 58, el: 25, fit: 0.68, at: [1.1, API_TOP + 0.2, -0.1] },
];
const LAST = POSES.length - 1;

/* The overview has to fit inside the anchor box: its extent in world units. */
const EXTENT = { w: 7.8, h: 7 };

/* How far each group fades toward the mid-tone at each stop (0 = ink). */
const DIM = {
  clients: [0, 0.25, 0, 1],
  gate: [0.55, 1, 0, 1],
  api: [0, 0, 0.35, 0],
  machine: [0.45, 0, 1, 1],
  scheduler: [0.45, 1, 1, 0],
  data: [0, 0.25, 1, 1],
  links: [0, 0, 0, 1],
};

/* How present each callout is at each stop: 1 is shown, 0.7 is held back. */
const LABELS = {
  flutter: [1, 1, 1, 0.7],
  console: [1, 1, 1, 0.7],
  api: [1, 0, 0, 0],
  data: [1, 0, 0, 0.7],
  machine: [0, 1, 0, 0],
  gate: [0, 0, 1, 0],
  scheduler: [0, 0, 0, 1],
};

/* ---------- the routes requests take ---------- */

const drop = (client) => [
  [client.x, CLIENT_BOTTOM, client.z],
  [client.x, API_TOP + LIFT, client.z],
  [client.x, API_TOP + LIFT, RAIL_Z],
];
const DROP = [drop(FLUTTER), drop(CONSOLE)];

/* To the gate and no further. */
const HALT = [FLUTTER, CONSOLE].map((client) => [
  [client.x, CLIENT_BOTTOM, client.z],
  [client.x, GATE_Y, client.z],
]);

const COMMIT = [
  [0, API_BOTTOM, RAIL_Z],
  [0, DATA_TOP + TILE.h + LIFT, RAIL_Z],
];

/* The overview's one request: app, API, state machine, database. */
const REQUEST = [
  ...drop(FLUTTER),
  [0, API_TOP + LIFT, RAIL_Z],
  [0, DATA_TOP + TILE.h + LIFT, RAIL_Z],
];

const OUTBOUND = [
  [SCHEDULER.x + SCHEDULER.w / 2, API_TOP + SCHEDULER.h / 2, SCHEDULER.z],
  [OUTBOUND_END, API_TOP + SCHEDULER.h / 2, SCHEDULER.z],
];

/* Which requests reach the gate verified. The two clients take turns, so the
   drawing never says one of them is the unverified one. */
const GATE_ORDER = [
  { client: 0, verified: true },
  { client: 1, verified: true },
  { client: 0, verified: false },
  { client: 1, verified: true },
  { client: 0, verified: true },
  { client: 1, verified: false },
];

const readPalette = () => {
  const styles = getComputedStyle(document.documentElement);
  const token = (name) => new Color(styles.getPropertyValue(name).trim());
  return {
    ink: token("--ybz-bone"),
    mid: token("--ybz-mid"),
    top: token("--ybz-raised"),
    side: token("--ybz-surface"),
    signal: token("--ybz-signal"),
  };
};

/**
 * @param {HTMLCanvasElement} canvas
 * @param {object} options
 * @param {HTMLElement} options.stage   the element the canvas fills
 * @param {HTMLElement} options.anchor  the box the model is framed in
 * @param {Record<string, HTMLElement>} options.labels  callouts, by key
 * @param {boolean} options.reducedMotion
 */
export function createSystemScene(
  canvas,
  { stage, anchor, labels, reducedMotion }
) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setClearAlpha(0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 200);
  let palette = readPalette();

  /* ---------- materials ---------- */

  const faceTop = new MeshBasicMaterial({
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const faceSide = faceTop.clone();
  const faces = [faceSide, faceSide, faceTop, faceTop, faceSide, faceSide];

  const stroke = () => new LineMaterial({ linewidth: 1.25 });
  const lines = {
    clients: stroke(),
    gate: stroke(),
    api: stroke(),
    machine: stroke(),
    scheduler: stroke(),
    data: stroke(),
    links: stroke(),
  };
  const signalStroke = (linewidth) =>
    new LineMaterial({ linewidth, transparent: true, depthWrite: false });
  const requestLine = signalStroke(2);
  const tokenLine = signalStroke(2);
  const portLine = signalStroke(2);

  const signalFill = new MeshBasicMaterial({ depthWrite: false });
  const inkFill = new MeshBasicMaterial({ depthWrite: false });

  const applyPalette = () => {
    faceTop.color.copy(palette.top);
    faceSide.color.copy(palette.side);
    for (const material of [requestLine, tokenLine, portLine, signalFill]) {
      material.color.copy(palette.signal);
    }
    inkFill.color.copy(palette.ink);
  };
  applyPalette();

  /* ---------- geometry ---------- */

  const solids = new Group();
  scene.add(solids);
  const disposables = [];

  const solid = (cx, cy, cz, w, h, d) => {
    const geometry = new BoxGeometry(w, h, d);
    disposables.push(geometry);
    const mesh = new Mesh(geometry, faces);
    mesh.position.set(cx, cy, cz);
    solids.add(mesh);
    return mesh;
  };

  const add = (strokes, material) => {
    const object = strokes.build(material);
    disposables.push(object.geometry);
    scene.add(object);
    return object;
  };

  // Data: a tray of tables.
  const data = new Strokes();
  solid(0, DATA.y, 0, SLAB.w, DATA.h, SLAB.d);
  data.box(0, DATA.y, 0, SLAB.w, DATA.h, SLAB.d);
  for (let col = 0; col < TILE.cols; col++) {
    for (let row = 0; row < TILE.rows; row++) {
      const x = (col - (TILE.cols - 1) / 2) * TILE.pitch;
      const z = (row - (TILE.rows - 1) / 2) * TILE.pitch;
      const y = DATA_TOP + TILE.h / 2;
      solid(x, y, z, TILE.size, TILE.h, TILE.size);
      data.box(x, y, z, TILE.size, TILE.h, TILE.size);
    }
  }
  add(data, lines.data);

  // The API slab.
  const api = new Strokes();
  solid(0, API.y, 0, SLAB.w, API.h, SLAB.d);
  api.box(0, API.y, 0, SLAB.w, API.h, SLAB.d);
  add(api, lines.api);

  // The state machine: four states on a rail.
  const machine = new Strokes();
  NODES_X.forEach((x, i) => {
    solid(x, API_TOP + NODE.h / 2, RAIL_Z, NODE.w, NODE.h, NODE.d);
    machine.box(x, API_TOP + NODE.h / 2, RAIL_Z, NODE.w, NODE.h, NODE.d);
    if (i < NODES_X.length - 1) {
      const from = x + NODE.w / 2;
      const to = NODES_X[i + 1] - NODE.w / 2;
      const y = API_TOP + LIFT;
      machine.seg([from, y, RAIL_Z], [to, y, RAIL_Z]);
      // The arrowhead: states only move forward.
      machine.seg([to, y, RAIL_Z], [to - 0.14, y, RAIL_Z - 0.09]);
      machine.seg([to, y, RAIL_Z], [to - 0.14, y, RAIL_Z + 0.09]);
    }
  });
  add(machine, lines.machine);

  // The scheduler, and the line its reminders leave on.
  const scheduler = new Strokes();
  solid(
    SCHEDULER.x,
    API_TOP + SCHEDULER.h / 2,
    SCHEDULER.z,
    SCHEDULER.w,
    SCHEDULER.h,
    SCHEDULER.d
  );
  scheduler
    .box(
      SCHEDULER.x,
      API_TOP + SCHEDULER.h / 2,
      SCHEDULER.z,
      SCHEDULER.w,
      SCHEDULER.h,
      SCHEDULER.d
    )
    .circle(SCHEDULER.x, SCHEDULER_TOP + LIFT, SCHEDULER.z, 0.3)
    .seg(OUTBOUND[0], OUTBOUND[1])
    .seg(OUTBOUND[1], [OUTBOUND_END - 0.2, OUTBOUND[1][1], SCHEDULER.z - 0.12])
    .seg(OUTBOUND[1], [OUTBOUND_END - 0.2, OUTBOUND[1][1], SCHEDULER.z + 0.12]);
  add(scheduler, lines.scheduler);

  const hand = new Strokes()
    .seg([0, 0, 0], [0.24, 0, 0])
    .build(lines.scheduler);
  disposables.push(hand.geometry);
  hand.position.set(SCHEDULER.x, SCHEDULER_TOP + LIFT, SCHEDULER.z);
  scene.add(hand);

  // The verification gate: a frame every request has to pass through.
  const gate = new Strokes()
    .rect(0, GATE_Y, 0, SLAB.w + 0.3, SLAB.d + 0.3)
    .rect(0, GATE_Y, 0, SLAB.w, SLAB.d);
  for (const client of [FLUTTER, CONSOLE]) {
    gate.rect(client.x, GATE_Y, client.z, 0.5, 0.5);
  }
  add(gate, lines.gate);

  const ports = new Strokes();
  for (const client of [FLUTTER, CONSOLE]) {
    ports.rect(client.x, GATE_Y, client.z, 0.5, 0.5);
  }
  add(ports, portLine);

  // The two clients.
  const clients = new Strokes();
  for (const client of [FLUTTER, CONSOLE]) {
    solid(client.x, CLIENTS.y, client.z, client.w, CLIENTS.h, client.d);
    clients
      .box(client.x, CLIENTS.y, client.z, client.w, CLIENTS.h, client.d)
      .rect(
        client.x,
        CLIENT_TOP + LIFT,
        client.z,
        client.w - 0.24,
        client.d - 0.24
      );
  }
  // The console's layout: a side column and a header row.
  const consoleLeft = CONSOLE.x - CONSOLE.w / 2 + 0.12;
  const consoleBack = CONSOLE.z - CONSOLE.d / 2 + 0.12;
  clients
    .seg(
      [consoleLeft + 0.7, CLIENT_TOP + LIFT, consoleBack],
      [consoleLeft + 0.7, CLIENT_TOP + LIFT, CONSOLE.z + CONSOLE.d / 2 - 0.12]
    )
    .seg(
      [consoleLeft + 0.7, CLIENT_TOP + LIFT, consoleBack + 0.42],
      [CONSOLE.x + CONSOLE.w / 2 - 0.12, CLIENT_TOP + LIFT, consoleBack + 0.42]
    );
  // The app's status bar.
  clients.seg(
    [FLUTTER.x - 0.2, CLIENT_TOP + LIFT, FLUTTER.z - FLUTTER.d / 2 + 0.3],
    [FLUTTER.x + 0.2, CLIENT_TOP + LIFT, FLUTTER.z - FLUTTER.d / 2 + 0.3]
  );
  add(clients, lines.clients);

  // What connects the tiers.
  const links = new Strokes();
  for (const route of DROP) links.path(route);
  links.path(COMMIT);
  add(links, lines.links);

  const request = add(new Strokes().path(REQUEST), requestLine);

  const token = new Strokes()
    .rect(0, 0, 0, NODE.w + 0.2, NODE.d + 0.2)
    .build(tokenLine);
  disposables.push(token.geometry);
  token.position.set(NODES_X[0], API_TOP + NODE.h + LIFT, RAIL_Z);
  scene.add(token);

  /* ---------- the requests: small squares that always face the camera ---------- */

  const square = new PlaneGeometry(1, 1);
  disposables.push(square);
  const pulse = (material) => {
    const mesh = new Mesh(square, material);
    mesh.visible = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    return mesh;
  };
  const pulses = {
    overview: pulse(signalFill),
    transition: pulse(signalFill),
    commit: pulse(signalFill),
    verified: pulse(signalFill),
    halted: pulse(inkFill),
    reminder: pulse(signalFill),
  };

  /* ---------- state ---------- */

  const state = {
    width: 1,
    height: 1,
    progress: 0,
    target: 0,
    yaw: 0,
    yawVelocity: 0,
    dragging: false,
    pointerX: 0,
    pointerY: 0,
    parallaxX: 0,
    parallaxY: 0,
    time: reducedMotion ? 2.1 : 0,
    last: 0,
    visible: true,
    frame: 0,
    disposed: false,
  };

  const weights = [1, 0, 0, 0];
  const scratch = new Vector3();
  const lookAt = new Vector3();
  const scratchColor = new Color();

  /* ---------- layout ---------- */

  let fitDistance = 20;

  const resize = () => {
    const rect = stage.getBoundingClientRect();
    state.width = Math.max(1, rect.width);
    state.height = Math.max(1, rect.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(state.width, state.height, false);
    camera.aspect = state.width / state.height;

    // Put the model in the anchor box instead of the canvas's centre, and far
    // enough away that the overview fits the box.
    const box = anchor.getBoundingClientRect();
    const pxPerUnit = Math.max(
      8,
      Math.min(box.width / EXTENT.w, box.height / EXTENT.h)
    );
    fitDistance = state.height / (2 * TAN_HALF_FOV * pxPerUnit);
    camera.setViewOffset(
      state.width,
      state.height,
      state.width / 2 - (box.left - rect.left + box.width / 2),
      state.height / 2 - (box.top - rect.top + box.height / 2),
      state.width,
      state.height
    );
    camera.updateProjectionMatrix();
    measureLabels();
    invalidate();
  };

  /* ---------- labels ---------- */

  const SLAB_CORNERS = [-1, 1].flatMap((sx) =>
    [-1, 1].map((sz) => [(sx * SLAB.w) / 2, (sz * SLAB.d) / 2])
  );

  /** The slab corner furthest right on screen, so a callout clears the model. */
  const rightCorner = (y, pad = 0) => {
    let best = null;
    for (const [x, z] of SLAB_CORNERS) {
      scratch
        .set(x + Math.sign(x) * pad, y, z + Math.sign(z) * pad)
        .project(camera);
      if (!best || scratch.x > best.x)
        best = { x: scratch.x, y: scratch.y, z: scratch.z };
    }
    return best;
  };

  const point = (x, y, z) => {
    scratch.set(x, y, z).project(camera);
    return { x: scratch.x, y: scratch.y, z: scratch.z };
  };

  const widths = {};
  const measureLabels = () => {
    for (const [key, element] of Object.entries(labels)) {
      // "up" callouts are centred on their point, so only half hangs right.
      widths[key] =
        element.dataset.side === "up"
          ? element.offsetWidth / 2
          : element.offsetWidth;
    }
  };

  const place = (key, ndc, opacity) => {
    const element = labels[key];
    if (!element) return;
    const shown = opacity > 0.02 && ndc.z < 1;
    element.style.opacity = shown ? opacity.toFixed(3) : "0";
    element.style.visibility = shown ? "visible" : "hidden";
    if (!shown) return;
    // A callout never runs off the stage's right edge.
    const x = Math.min(
      (ndc.x * 0.5 + 0.5) * state.width,
      state.width - (widths[key] || 0) - 12
    );
    const y = (-ndc.y * 0.5 + 0.5) * state.height;
    element.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  };

  const updateLabels = () => {
    // Sharpened, so two stops' callouts are never on screen together while
    // the camera is between them.
    const at = (key) => smooth((blend(LABELS[key], weights) - 0.5) / 0.4);
    place(
      "flutter",
      point(FLUTTER.x, CLIENT_TOP, FLUTTER.z - FLUTTER.d / 2),
      at("flutter")
    );
    place(
      "console",
      point(CONSOLE.x + 0.5, CLIENT_TOP, CONSOLE.z - CONSOLE.d / 2),
      at("console")
    );
    place("api", rightCorner(API.y), at("api"));
    place("data", rightCorner(DATA.y), at("data"));
    place("machine", point(SLAB.w / 2, API_TOP, RAIL_Z), at("machine"));
    place("gate", rightCorner(GATE_Y, 0.15), at("gate"));
    place(
      "scheduler",
      point(OUTBOUND_END, OUTBOUND[1][1], SCHEDULER.z),
      at("scheduler")
    );
  };

  /* ---------- per-frame update ---------- */

  /** A request square of a constant size on screen, wherever it is. */
  const show = (mesh, position, scale) => {
    if (scale <= 0.01) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.copy(position);
    mesh.quaternion.copy(camera.quaternion);
    const distance = camera.position.distanceTo(position);
    const unitsPerPx = (2 * distance * TAN_HALF_FOV) / state.height;
    mesh.scale.setScalar(9 * unitsPerPx * scale);
  };

  const hide = (mesh) => {
    mesh.visible = false;
  };

  const animate = () => {
    const t = state.time;

    // Overview: one request, from the app to the database.
    const w0 = smooth(weights[0]);
    request.visible = w0 > 0.01;
    requestLine.opacity = w0;
    if (w0 > 0.01) {
      const u = (t % 3.8) / 3.1;
      show(pulses.overview, along(REQUEST, u, scratch), u <= 1 ? w0 : 0);
    } else hide(pulses.overview);

    // Decision 1: each client asks for a transition; the server moves the state.
    const w1 = smooth(weights[1]);
    token.visible = w1 > 0.01;
    tokenLine.opacity = w1;
    if (w1 > 0.01) {
      const cycle = t % 6.2;
      const index = Math.min(3, Math.floor(cycle / 1.5)); // 0–2 are requests, 3 is the commit
      const local = cycle - index * 1.5;
      let tokenAt = Math.min(index, 3);
      if (index < 3) {
        const travel = local / 1.0;
        show(
          pulses.transition,
          along(DROP[index % 2], travel, scratch),
          travel <= 1 ? w1 : 0
        );
        tokenAt = index + smooth((local - 1.0) / 0.35);
        hide(pulses.commit);
      } else {
        hide(pulses.transition);
        const travel = local / 0.8;
        show(
          pulses.commit,
          along(COMMIT, travel, scratch),
          travel <= 1 ? w1 : 0
        );
        tokenLine.opacity = w1 * (1 - smooth((local - 1.2) / 0.4));
      }
      const slot = Math.min(Math.floor(tokenAt), NODES_X.length - 2);
      token.position.x = lerp(NODES_X[slot], NODES_X[slot + 1], tokenAt - slot);
    } else {
      hide(pulses.transition);
      hide(pulses.commit);
    }

    // Decision 2: verification is in front of the flows.
    const w2 = smooth(weights[2]);
    ports.visible = w2 > 0.01;
    portLine.opacity = w2;
    if (w2 > 0.01) {
      const index = Math.floor(t / 1.4) % GATE_ORDER.length;
      const local = (t % 1.4) / 1.4;
      const { client, verified } = GATE_ORDER[index];
      if (verified) {
        hide(pulses.halted);
        show(
          pulses.verified,
          along(DROP[client], local / 0.85, scratch),
          local <= 0.85 ? w2 : 0
        );
      } else {
        hide(pulses.verified);
        const fade = 1 - smooth((local - 0.6) / 0.3);
        show(
          pulses.halted,
          along(HALT[client], local / 0.32, scratch),
          w2 * fade
        );
      }
    } else {
      hide(pulses.verified);
      hide(pulses.halted);
    }

    // Decision 3: the server keeps time, whether or not a client is open.
    const w3 = smooth(weights[3]);
    const turn = (t % 3) / 3;
    hand.rotation.y = -turn * Math.PI * 2;
    if (w3 > 0.01) {
      const travel = turn / 0.5;
      const fade = 1 - smooth((travel - 0.85) / 0.15);
      show(
        pulses.reminder,
        along(OUTBOUND, travel, scratch),
        travel <= 1 ? w3 * fade : 0
      );
    } else hide(pulses.reminder);
  };

  const update = () => {
    const p = state.progress;
    for (let i = 0; i <= LAST; i++)
      weights[i] = Math.max(0, 1 - Math.abs(p - i));

    // Camera: blend the two poses either side of the current progress.
    const from = Math.min(Math.floor(p), LAST - 1);
    const t = clamp01(p - from);
    const a = POSES[from];
    const b = POSES[from + 1];
    const az =
      MathUtils.degToRad(lerp(a.az, b.az, t)) +
      state.yaw +
      state.parallaxX * 0.05;
    const el = MathUtils.degToRad(lerp(a.el, b.el, t)) + state.parallaxY * 0.03;
    const distance = fitDistance * lerp(a.fit, b.fit, t);
    lookAt.set(
      lerp(a.at[0], b.at[0], t),
      lerp(a.at[1], b.at[1], t),
      lerp(a.at[2], b.at[2], t)
    );
    camera.position.set(
      lookAt.x + distance * Math.cos(el) * Math.sin(az),
      lookAt.y + distance * Math.sin(el),
      lookAt.z + distance * Math.cos(el) * Math.cos(az)
    );
    camera.lookAt(lookAt);
    camera.updateMatrixWorld();

    for (const key of Object.keys(lines)) {
      scratchColor
        .copy(palette.ink)
        .lerp(palette.mid, blend(DIM[key], weights));
      lines[key].color.copy(scratchColor);
    }

    animate();
    updateLabels();
  };

  /* ---------- the loop ---------- */

  const settled = () =>
    Math.abs(state.target - state.progress) < 0.0005 &&
    Math.abs(state.yaw) < 0.0005 &&
    Math.abs(state.yawVelocity) < 0.0005;

  const frame = (now) => {
    state.frame = 0;
    if (state.disposed) return;
    const dt = Math.min(0.05, state.last ? (now - state.last) / 1000 : 0.016);
    state.last = now;

    if (reducedMotion) {
      // No travel between stops and nothing in motion: each stop is a drawing.
      state.progress = state.target;
      state.yaw = 0;
    } else {
      state.time += dt;
      state.progress +=
        (state.target - state.progress) * (1 - Math.exp(-dt * 7));
      if (!state.dragging) {
        // A released drag springs back, so every stop keeps its own framing.
        state.yawVelocity += (-state.yaw * 14 - state.yawVelocity * 7) * dt;
        state.yaw += state.yawVelocity * dt;
      }
      state.parallaxX +=
        (state.pointerX - state.parallaxX) * (1 - Math.exp(-dt * 4));
      state.parallaxY +=
        (state.pointerY - state.parallaxY) * (1 - Math.exp(-dt * 4));
    }

    update();
    renderer.render(scene, camera);

    if (!reducedMotion && state.visible && !document.hidden) {
      state.frame = requestAnimationFrame(frame);
    } else if (!settled() && !reducedMotion) {
      state.frame = requestAnimationFrame(frame);
    }
  };

  function invalidate() {
    if (state.disposed || state.frame) return;
    state.last = 0;
    state.frame = requestAnimationFrame(frame);
  }

  /* ---------- input ---------- */

  const onPointerDown = (event) => {
    if (reducedMotion || event.button > 0) return;
    state.dragging = true;
    state.dragX = event.clientX;
    canvas.setPointerCapture?.(event.pointerId);
    canvas.dataset.dragging = "true";
  };
  const onPointerMove = (event) => {
    if (!state.dragging) return;
    const dx = event.clientX - state.dragX;
    state.dragX = event.clientX;
    state.yaw = MathUtils.clamp(state.yaw - dx * 0.006, -1.1, 1.1);
    state.yawVelocity = 0;
  };
  const onPointerUp = (event) => {
    if (!state.dragging) return;
    state.dragging = false;
    canvas.releasePointerCapture?.(event.pointerId);
    delete canvas.dataset.dragging;
  };
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  const onWindowPointerMove = (event) => {
    state.pointerX = (event.clientX / window.innerWidth - 0.5) * 2;
    state.pointerY = (event.clientY / window.innerHeight - 0.5) * 2;
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  if (finePointer && !reducedMotion) {
    window.addEventListener("pointermove", onWindowPointerMove, {
      passive: true,
    });
  }

  /* ---------- the world outside ---------- */

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  resizeObserver.observe(anchor);

  const visibility = new IntersectionObserver(([entry]) => {
    state.visible = entry.isIntersecting;
    if (state.visible) invalidate();
  });
  visibility.observe(stage);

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
    /** 0 is the overview; 1 to 3 are the decisions. Fractions are in between. */
    setProgress(value) {
      state.target = MathUtils.clamp(value, 0, LAST);
      invalidate();
    },
    dispose() {
      state.disposed = true;
      cancelAnimationFrame(state.frame);
      resizeObserver.disconnect();
      visibility.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pointermove", onWindowPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      for (const item of disposables) item.dispose();
      for (const material of [
        faceTop,
        faceSide,
        requestLine,
        tokenLine,
        portLine,
        signalFill,
        inkFill,
        ...Object.values(lines),
      ]) {
        material.dispose();
      }
      renderer.dispose();
    },
  };
}
