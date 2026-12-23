export type AlarmProblem = 'notifications' | 'full-screen' | 'dnd';

/** True where nothing can wake the phone, so the app has to stay open all night. */
export const mustStayOpen: boolean = true;
/** True where the app can switch Do Not Disturb itself. */
export const canSwitchDnd: boolean = false;

export async function arm(_hour: number, _minute: number): Promise<void> {}
export async function disarm(): Promise<void> {}
export async function askPermission(): Promise<void> {}
export async function findProblems(): Promise<AlarmProblem[]> {
  return [];
}
export function openSettingsFor(_problem: AlarmProblem): void {}
export function dawnStarted(): void {}
export function dawnEnded(): void {}
/** A real sunrise is finished, so the night is too. */
export function morningOver(): void {}
