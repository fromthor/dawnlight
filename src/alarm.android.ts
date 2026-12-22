import { PermissionsAndroid, Platform } from 'react-native';

import DawnAlarm from '../modules/dawn-alarm';
import type { AlarmProblem } from './alarm';

/** False in Expo Go, which doesn't contain the native alarm. */
export const canWakePhone = DawnAlarm != null;

const NOTIFICATIONS = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
const mustAsk = Number(Platform.Version) >= 33;

export async function arm(hour: number, minute: number): Promise<void> {
  DawnAlarm?.schedule(hour, minute);
}

export async function disarm(): Promise<void> {
  DawnAlarm?.cancel();
}

export async function askPermission(): Promise<void> {
  if (DawnAlarm && mustAsk) await PermissionsAndroid.request(NOTIFICATIONS);
}

export async function findProblem(): Promise<AlarmProblem> {
  if (!DawnAlarm) return null;
  if (mustAsk && !(await PermissionsAndroid.check(NOTIFICATIONS))) return 'notifications';
  return DawnAlarm.canUseFullScreen() ? null : 'full-screen';
}

export function openSettingsFor(problem: AlarmProblem): void {
  if (problem === 'notifications') DawnAlarm?.openNotificationSettings();
  if (problem === 'full-screen') DawnAlarm?.openFullScreenSettings();
}

export function dawnStarted(): void {
  DawnAlarm?.begin();
}

export function dawnEnded(): void {
  DawnAlarm?.finish();
}
