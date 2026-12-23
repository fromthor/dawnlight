/** From the start of one wave to the start of the next, with a calm gap in between. */
const EVERY = 12_000;
/** How long one takes to cross the screen. The sound files are this long too. */
const TRAVEL = 7_500;
/** How often a second one comes the other way. They meet in the middle. */
const PAIRS = 0.25;

/** A place on the edge: -1 to 1 across and down, with one of the two at its end. */
export type Edge = { x: number; y: number };

export type Wave = {
  /** Tells one wave from the next. */
  count: number;
  /** From 0 where it starts to 1 at the opposite edge. */
  at: number;
  from: Edge;
  /** Where the one it runs into comes from, at the same pace. Mostly there is none. */
  rival: Edge | null;
};

/** Looks random, but always gives the same for the same number, so light and sound agree. */
const scatter = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/** The wave rolling by right now, if any. It goes by the clock alone, so none is ever cut short. */
export function waveAt(now: number): Wave | null {
  const at = (now % EVERY) / TRAVEL;
  if (at >= 1) return null;
  const count = Math.floor(now / EVERY);
  const seed = count % 10_000;
  const along = scatter(seed) * 2 - 1;
  const end = scatter(seed + 0.5) < 0.5 ? -1 : 1;
  const fromSide = scatter(seed + 0.25) < 0.65;
  const from = fromSide ? { x: end, y: along } : { x: along, y: end };
  // Roughly from across, not exactly.
  const across = -along * (0.3 + 0.7 * scatter(seed + 0.75));
  const rival = fromSide ? { x: -end, y: across } : { x: across, y: -end };
  return { count, at, from, rival: scatter(seed + 0.125) < PAIRS ? rival : null };
}
