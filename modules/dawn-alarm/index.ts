import { NativeModule, requireOptionalNativeModule } from 'expo';

declare class DawnAlarmModule extends NativeModule {
  /**
   * Wakes the phone every day at this local time, until cancelled. With `quiet`,
   * Do Not Disturb is on from eight hours before until the sunrise is over.
   */
  schedule(hour: number, minute: number, quiet: boolean): void;
  cancel(): void;
  canUseFullScreen(): boolean;
  openFullScreenSettings(): void;
  openNotificationSettings(): void;
  canQuiet(): boolean;
  openQuietSettings(): void;
  /** Turns off Do Not Disturb if this module turned it on. */
  endQuiet(): void;
  /** Clears the wake notification and makes sure media volume is audible. */
  begin(): void;
  /** Hands the screen back to the lock screen and restores the volume. */
  finish(): void;
}

/** Null in Expo Go, and everywhere but Android. */
export default requireOptionalNativeModule<DawnAlarmModule>('DawnAlarm');
