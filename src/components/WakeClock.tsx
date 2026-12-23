import { StyleSheet, Text, View } from 'react-native';

import { clockText } from '../dawn';
import { clockStyles, type WakeClockProps } from './wakeClockStyles';

/** The browser's own time field, laid invisibly over the clock. */
export function WakeClock({ time, uses24h, onChange }: WakeClockProps) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    <View style={clockStyles.clock}>
      <Text style={clockStyles.text}>{clockText(time, uses24h)}</Text>
      <input
        type="time"
        aria-label="Wake up at"
        value={`${pad(time.hour)}:${pad(time.minute)}`}
        onClick={(event) => event.currentTarget.showPicker?.()}
        onChange={(event) => {
          const [hour, minute] = event.target.value.split(':').map(Number);
          if (hour != null && minute != null && event.target.value) onChange(hour, minute);
        }}
        style={StyleSheet.flatten([StyleSheet.absoluteFill, { opacity: 0 }]) as object}
      />
    </View>
  );
}
