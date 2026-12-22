import { NativeModule, requireOptionalNativeModule } from 'expo';

declare class DawnAlarmModule extends NativeModule {
  /** Wakes the phone every day at this local time, until cancelled. */
  schedule(hour: number, minute: number): void;
  cancel(): void;
  canUseFullScreen(): boolean;
  openFullScreenSettings(): void;
  openNotificationSettings(): void;
  /** Clears the wake notification and makes sure media volume is audible. */
  begin(): void;
  /** Hands the screen back to the lock screen and restores the volume. */
  finish(): void;
}

/** Null in Expo Go, and everywhere but Android. */
export default requireOptionalNativeModule<DawnAlarmModule>('DawnAlarm');
