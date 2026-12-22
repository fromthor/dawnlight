import * as Notifications from 'expo-notifications';

import type { AlarmProblem } from './alarm';

/**
 * iOS never lets an app light the screen or open itself, so the sunrise runs from
 * the bedside screen. The notification is a backup for when the app was left.
 */
export const canWakePhone = false;

const ID = 'dawn';

export async function arm(hour: number, minute: number): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(ID);
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return;
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: {
      title: 'Your sunrise is starting',
      body: 'Tap to open Dawnlight',
      sound: 'default',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
  });
}

export async function disarm(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(ID);
}

export async function askPermission(): Promise<void> {
  await Notifications.requestPermissionsAsync();
}

export async function findProblem(): Promise<AlarmProblem> {
  return null;
}

export function openSettingsFor(_problem: AlarmProblem): void {}
export function dawnStarted(): void {}
export function dawnEnded(): void {}
