export type AlarmProblem = 'notifications' | 'full-screen' | null;

/** Whether the phone can be woken with the app closed and the screen off. */
export const canWakePhone: boolean = false;

export async function arm(_hour: number, _minute: number): Promise<void> {}
export async function disarm(): Promise<void> {}
export async function askPermission(): Promise<void> {}
export async function findProblem(): Promise<AlarmProblem> {
  return null;
}
export function openSettingsFor(_problem: AlarmProblem): void {}
export function dawnStarted(): void {}
export function dawnEnded(): void {}
