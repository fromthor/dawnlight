/** Every stretch this long has one burst of birdsong, somewhere in it, and the wave it sets off. */
const EVERY = 13_000;
/** How long a wave takes to cross the screen. */
const TRAVEL = 7_500;
/** How often another bird answers from the other side. The two waves meet in the middle. */
const PAIRS = 0.25;

/** A place on the edge: -1 to 1 across and down, with one of the two at its end. */
export type Edge = { x: number; y: number };

export const BIRDS = ['blackbird', 'chaffinch', 'greatTit', 'robin', 'cuckoo'] as const;
export type Bird = (typeof BIRDS)[number];

export type Wave = {
  /** Tells one wave from the next. */
  count: number;
  /** From 0 where it starts to 1 at the opposite edge. */
  at: number;
  from: Edge;
  bird: Bird;
  /** Where the one it runs into comes from, at the same pace. Mostly there is none. */
  rival: (Edge & { bird: Bird }) | null;
};

/** Looks random, but always gives the same for the same number, so light and sound agree. */
const scatter = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * The wave rolling by right now, if any. There is one for every burst of birdsong, and it
 * starts as the bird does. It goes by the clock, so light and sound agree. Those that began
 * before `since` don't count, because their bird wasn't heard.
 */
export function waveAt(now: number, since: number): Wave | null {
  const count = Math.floor(now / EVERY);
  const seed = count % 10_000;
  const start = count * EVERY + scatter(seed + 0.375) * (EVERY - TRAVEL);
  const at = (now - start) / TRAVEL;
  if (at < 0 || at >= 1 || start < since) return null;
  const along = scatter(seed) * 2 - 1;
  const end = scatter(seed + 0.5) < 0.5 ? -1 : 1;
  const fromSide = scatter(seed + 0.25) < 0.65;
  const from = fromSide ? { x: end, y: along } : { x: along, y: end };
  // Roughly from across, not exactly.
  const across = -along * (0.3 + 0.7 * scatter(seed + 0.75));
  const rival = fromSide ? { x: -end, y: across } : { x: across, y: -end };
  const bird = Math.floor(scatter(seed + 0.625) * BIRDS.length);
  const other = (bird + 1 + Math.floor(scatter(seed + 0.875) * (BIRDS.length - 1))) % BIRDS.length;
  return {
    count,
    at,
    from,
    bird: BIRDS[bird],
    rival: scatter(seed + 0.125) < PAIRS ? { ...rival, bird: BIRDS[other] } : null,
  };
}
