import { BatteryState, useBatteryState } from 'expo-battery';

/** Follows the charger. Counts as plugged in until the phone says otherwise. */
export function usePluggedIn(): boolean {
  return useBatteryState() !== BatteryState.UNPLUGGED;
}
