import { PermissionsAndroid, Platform } from 'react-native';

import DawnAlarm from '../modules/dawn-alarm';
import type { AlarmProblem } from './alarm';

/** Expo Go doesn't contain the native alarm, so there the app must stay open. */
export const mustStayOpen = DawnAlarm == null;
export const canSwitchDnd = DawnAlarm != null;

const NOTIFICATIONS = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
const mustAsk = Number(Platform.Version) >= 33;

export async function arm(hour: number, minute: number): Promise<void> {
  // Quiet for the night too, wherever that has been allowed.
  DawnAlarm?.schedule(hour, minute, true);
}

export async function disarm(): Promise<void> {
  DawnAlarm?.cancel();
}

export async function askPermission(): Promise<void> {
  if (DawnAlarm && mustAsk) await PermissionsAndroid.request(NOTIFICATIONS);
}

export async function findProblems(): Promise<AlarmProblem[]> {
  if (!DawnAlarm) return [];
  const problems: AlarmProblem[] = [];
  if (mustAsk && !(await PermissionsAndroid.check(NOTIFICATIONS))) problems.push('notifications');
  if (!DawnAlarm.canUseFullScreen()) problems.push('full-screen');
  if (!DawnAlarm.canQuiet()) problems.push('dnd');
  return problems;
}

export function openSettingsFor(problem: AlarmProblem): void {
  if (problem === 'notifications') DawnAlarm?.openNotificationSettings();
  if (problem === 'full-screen') DawnAlarm?.openFullScreenSettings();
  if (problem === 'dnd') DawnAlarm?.openQuietSettings();
}

export function dawnStarted(): void {
  DawnAlarm?.begin();
}

export function dawnEnded(): void {
  DawnAlarm?.finish();
}

export function morningOver(): void {
  DawnAlarm?.endQuiet();
}
