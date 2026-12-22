export type Settings = {
  hour: number;
  minute: number;
  /** Minutes from black to full light. */
  length: number;
  enabled: boolean;
  /** When the alarm was last turned on or changed; earlier dawns don't count. */
  armedAt: number;
  /** When the last sunrise was stopped. */
  endedAt: number;
};

export const LENGTHS = [10, 20, 30, 45];

export const DEFAULTS: Settings = {
  hour: 5,
  minute: 0,
  length: 20,
  enabled: false,
  armedAt: 0,
  endedAt: 0,
};

const MINUTE = 60_000;
/** How long full light stays on if nobody stops it. */
const HOLD = 60 * MINUTE;

export type Dawn = { startedAt: number; duration: number; preview: boolean };

type Time = Pick<Settings, 'hour' | 'minute'>;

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
  const startedAt = previousTime(settings, now);
  const duration = settings.length * MINUTE;
  if (startedAt < settings.armedAt || startedAt <= settings.endedAt) return null;
  if (now - startedAt >= duration + HOLD) return null;
  return { startedAt, duration, preview: false };
}

export function previewDawn(now: number): Dawn {
  return { startedAt: now, duration: MINUTE, preview: true };
}

export function progressOf(dawn: Dawn, now: number): number {
  return Math.min(1, Math.max(0, (now - dawn.startedAt) / dawn.duration));
}

export function untilText(ms: number): string {
  const total = Math.max(1, Math.ceil(ms / MINUTE));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

export function clockText({ hour, minute }: Time, uses24h: boolean): string {
  const mm = String(minute).padStart(2, '0');
  if (uses24h) return `${String(hour).padStart(2, '0')}:${mm}`;
  return `${hour % 12 || 12}:${mm} ${hour < 12 ? 'AM' : 'PM'}`;
}
