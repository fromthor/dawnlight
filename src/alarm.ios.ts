import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';

import type { AlarmProblem } from './alarm';

/**
 * iOS never lets an app light the screen or open itself, so the sunrise runs from
 * the bedside screen. The notification is a backup for when the app was left.
 */
export const mustStayOpen = true;
export const canSwitchDnd = false;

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

export async function findProblems(): Promise<AlarmProblem[]> {
  return [];
}

/** iOS only lets an app open its own page; the video leads on from there. */
export function openSettingsFor(_problem: AlarmProblem): void {
  Linking.openSettings();
}

export function dawnStarted(): void {}
export function dawnEnded(): void {}
export function morningOver(): void {}
