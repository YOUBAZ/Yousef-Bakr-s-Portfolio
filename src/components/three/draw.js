/**
 * Drawing helpers shared by the site's three.js scenes (the persistent world
 * and the SafeStay model): line work as fat-line objects, and the small maths
 * both use.
 */
import { InstancedInterleavedBuffer, InterleavedBufferAttribute } from "three";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const smooth = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
export const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Give a fat-line object distances that start at zero on every segment, so a
 * dashed material with one long dash draws each line from its own start
 * (three's own computeLineDistances runs on from segment to segment).
 */
export const drawEachFromItsStart = (object) => {
  const { instanceStart, instanceEnd } = object.geometry.attributes;
  const distances = new Float32Array(instanceStart.count * 2);
  for (let i = 0; i < instanceStart.count; i++) {
    distances[i * 2 + 1] = Math.hypot(
      instanceEnd.getX(i) - instanceStart.getX(i),
      instanceEnd.getY(i) - instanceStart.getY(i),
      instanceEnd.getZ(i) - instanceStart.getZ(i)
    );
  }
  const buffer = new InstancedInterleavedBuffer(distances, 2, 1);
  object.geometry.setAttribute(
    "instanceDistanceStart",
    new InterleavedBufferAttribute(buffer, 1, 0)
  );
  object.geometry.setAttribute(
    "instanceDistanceEnd",
    new InterleavedBufferAttribute(buffer, 1, 1)
  );
  return object;
};

/** Blend one value per stop by the stop weights. */
export const blend = (values, weights) =>
  values.reduce((sum, value, i) => sum + value * weights[i], 0);

/** Collects line segments, then becomes one fat-line object. */
export class Strokes {
  constructor() {
    this.points = [];
  }

  seg(a, b) {
    this.points.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    return this;
  }

  path(points) {
    for (let i = 0; i < points.length - 1; i++)
      this.seg(points[i], points[i + 1]);
    return this;
  }

  /** A rectangle lying flat at height y. */
  rect(cx, y, cz, w, d) {
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const z0 = cz - d / 2;
    const z1 = cz + d / 2;
    return this.path([
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
      [x0, y, z0],
    ]);
  }

  box(cx, cy, cz, w, h, d) {
    const y0 = cy - h / 2;
    const y1 = cy + h / 2;
    this.rect(cx, y0, cz, w, d).rect(cx, y1, cz, w, d);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = cx + (sx * w) / 2;
        const z = cz + (sz * d) / 2;
        this.seg([x, y0, z], [x, y1, z]);
      }
    }
    return this;
  }

  circle(cx, y, cz, r, steps = 32) {
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const b = ((i + 1) / steps) * Math.PI * 2;
      this.seg(
        [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r],
        [cx + Math.cos(b) * r, y, cz + Math.sin(b) * r]
      );
    }
    return this;
  }

  build(material) {
    const geometry = new LineSegmentsGeometry();
    geometry.setPositions(this.points);
    return new LineSegments2(geometry, material);
  }
}

/** A point a fraction `u` of the way along a polyline. */
export const along = (points, u, out) => {
  let total = 0;
  const lengths = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    lengths.push(length);
    total += length;
  }
  let remaining = clamp01(u) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      const t = lengths[i] === 0 ? 0 : Math.min(1, remaining / lengths[i]);
      const a = points[i];
      const b = points[i + 1];
      return out.set(
        lerp(a[0], b[0], t),
        lerp(a[1], b[1], t),
        lerp(a[2], b[2], t)
      );
    }
    remaining -= lengths[i];
  }
  return out;
};
