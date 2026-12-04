/**
 * What the page tells the world between frames, without a render in between.
 * The globe of work (components/orbit) writes here as it turns; the scene
 * (worldScene.js) reads it every frame.
 */
export const link = {
  /** The globe's turn and tilt, in radians: the Y at its core leans with it. */
  spin: 0,
  tilt: 0,
  /** The giant word behind the Y on the way into the work: how present it
      is (0 to 1) and where it is on its pass (1 right, -1 left). */
  word: 0,
  wordX: 0,
  /** How far along a walk towards the Y the page is, 0 to 1: the Y grows as
      the reader nears it (the corridor of writing). */
  near: 0,
  /** A turn added to the pose, in radians, so the Y can look at something:
      the field in focus on the Contact page. */
  lookX: 0,
  lookY: 0,
};
