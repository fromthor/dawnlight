import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, Text } from 'react-native';

import { clockText } from '../dawn';
import { colors } from '../theme';
import { asDate, clockStyles, type WakeClockProps } from './wakeClockStyles';

export function WakeClock({ time, uses24h, onChange }: WakeClockProps) {
  const text = clockText(time, uses24h);
  const open = () =>
    DateTimePickerAndroid.open({
      mode: 'time',
      value: asDate(time),
      is24Hour: uses24h,
      positiveButton: { textColor: colors.amber },
      negativeButton: { textColor: colors.amber },
      onValueChange: (_event, date) => onChange(date.getHours(), date.getMinutes()),
    });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Wake up at ${text}`}
      onPress={open}
      style={({ pressed }) => [clockStyles.clock, pressed && { opacity: 0.7 }]}
    >
      <Text style={clockStyles.text} maxFontSizeMultiplier={1.2}>
        {text}
      </Text>
    </Pressable>
  );
}
