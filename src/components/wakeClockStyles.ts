import { StyleSheet } from 'react-native';

import type { Time } from '../dawn';
import { colors } from '../theme';

export type WakeClockProps = {
  time: Time;
  uses24h: boolean;
  onChange: (hour: number, minute: number) => void;
};

export function asDate({ hour, minute }: Time): Date {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date;
}

export const clockStyles = StyleSheet.create({
  clock: {
    minHeight: 60,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: colors.whiteMuted,
  },
  text: { fontSize: 32, fontWeight: '500', color: colors.white, fontVariant: ['tabular-nums'] },
});
