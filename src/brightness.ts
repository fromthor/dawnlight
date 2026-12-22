import * as Brightness from 'expo-brightness';
import { Platform } from 'react-native';

let original: number | null = null;
let queue: Promise<unknown> = Promise.resolve();

// Calls run in order, so a late "set" can't undo a "restore".
function enqueue(task: () => Promise<void>) {
  if (Platform.OS === 'web') return;
  queue = queue.then(task).catch(() => {});
}

export function setScreenBrightness(level: number) {
  enqueue(async () => {
    original ??= await Brightness.getBrightnessAsync();
    await Brightness.setBrightnessAsync(level);
  });
}

export function restoreScreenBrightness() {
  enqueue(async () => {
    if (original === null) return;
    const level = original;
    original = null;
    if (Platform.OS === 'android') await Brightness.restoreSystemBrightnessAsync();
    else await Brightness.setBrightnessAsync(level);
  });
}
