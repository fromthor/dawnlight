export type Settings = {
  /** The time to wake up, which is the middle of the sunrise. */
  hour: number;
  minute: number;
  /** iPhone only: whether the user has been to set up Do Not Disturb, which apps can't see. */
  dnd: boolean;
  enabled: boolean;
  /** When the alarm was last turned on or changed; earlier dawns don't count. */
  armedAt: number;
  /** When the last sunrise was stopped. */
  endedAt: number;
};

export const DEFAULTS: Settings = {
  hour: 7,
  minute: 0,
  dnd: false,
  enabled: false,
  armedAt: 0,
  endedAt: 0,
};

const MINUTE = 60_000;
/** The sunrise starts this long before the wake-up time and ends this long after. */
const HALF = 15;

/** `duration` is the climb from nothing to the peak; the way back down takes as long. */
export type Dawn = { startedAt: number; duration: number; preview: boolean };

export type Time = Pick<Settings, 'hour' | 'minute'>;

/** A clock time some minutes earlier or later, wrapping around midnight. */
export function shift({ hour, minute }: Time, minutes: number): Time {
  const total = (hour * 60 + minute + minutes + 1440) % 1440;
  return { hour: Math.floor(total / 60), minute: total % 60 };
}

export const startOf = (wake: Time) => shift(wake, -HALF);
export const endOf = (wake: Time) => shift(wake, HALF);

export function nextTime({ hour, minute }: Time, now: number): number {
  const at = new Date(now);
  at.setHours(hour, minute, 0, 0);
  if (at.getTime() <= now) at.setDate(at.getDate() + 1);
  return at.getTime();
}

function previousTime({ hour, minute }: Time, now: number): number {
  const at = new Date(now);
  at.setHours(hour, minute, 0, 0);
  if (at.getTime() > now) at.setDate(at.getDate() - 1);
  return at.getTime();
}

/**
 * The sunrise that should be showing right now, if any. It depends only on the
 * clock and saved settings, so it gives the same answer whether the app was open
 * all night, was launched by the alarm, or was reopened halfway through.
 */
export function currentDawn(settings: Settings, now: number): Dawn | null {
  if (!settings.enabled) return null;
  const startedAt = previousTime(startOf(settings), now);
  if (startedAt < settings.armedAt || startedAt <= settings.endedAt) return null;
  const dawn = { startedAt, duration: HALF * MINUTE, preview: false };
  return isOver(dawn, now) ? null : dawn;
}

export function isOver(dawn: Dawn, now: number): boolean {
  return now - dawn.startedAt >= 2 * dawn.duration;
}

export function previewDawn(now: number): Dawn {
  // Up and back down in one minute.
  return { startedAt: now, duration: MINUTE / 2, preview: true };
}

/** Where things rest after the peak: enough to wake up to, not enough to push. */
const SETTLED = { glow: 0.8, intensity: 0.55 };

/**
 * The shape of the morning: up from nothing, a short peak that nudges you awake,
 * then down to a gentler level. `glow` is how far the light has spread; `ending` goes from
 * 0 to 1 at the very end, as it shrinks back to the menu's glow; `intensity` drives screen brightness and sound;
 * `warmth` takes the colours from night blue to gold on the way up, and leaves them there.
 */
export function dawnAt(
  dawn: Dawn,
  now: number
): { glow: number; ending: number; intensity: number; warmth: number } {
  const climbs = Math.max(0, (now - dawn.startedAt) / dawn.duration);
  if (climbs < 1) {
    return { glow: climbs, ending: 0, intensity: climbs, warmth: climbs };
  }
  // Holds the peak for a tenth of the climb, then takes half a climb to ease down.
  const x = Math.min(1, Math.max(0, (climbs - 1.1) / 0.5));
  const eased = x * x * (3 - 2 * x);
  const left = Math.min(1, Math.max(0, (2 - climbs) / 0.15));
  return {
    glow: 1 - (1 - SETTLED.glow) * eased,
    ending: 1 - left,
    intensity: left * (1 - (1 - SETTLED.intensity) * eased),
    warmth: 1,
  };
}

export function clockText({ hour, minute }: Time, uses24h: boolean): string {
  const mm = String(minute).padStart(2, '0');
  if (uses24h) return `${String(hour).padStart(2, '0')}:${mm}`;
  return `${hour % 12 || 12}:${mm} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** From turning on until the menu has given way to the black night screen. */
export const NIGHT_AFTER = 14_500;
/** In that time the glow takes this long to fill the screen, and this long to die out. They overlap. */
export const GROW = 10_000;
export const DIE = 9_000;
