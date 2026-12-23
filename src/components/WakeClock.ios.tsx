import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { clockText } from '../dawn';
import { colors } from '../theme';
import { asDate, clockStyles, type WakeClockProps } from './wakeClockStyles';

export function WakeClock({ time, uses24h, onChange }: WakeClockProps) {
  const [picked, setPicked] = useState<Date | null>(null);
  const text = clockText(time, uses24h);
  const done = () => {
    if (picked) onChange(picked.getHours(), picked.getMinutes());
    setPicked(null);
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Wake up at ${text}`}
        onPress={() => setPicked(asDate(time))}
        style={({ pressed }) => [clockStyles.clock, pressed && { opacity: 0.7 }]}
      >
        <Text style={clockStyles.text} maxFontSizeMultiplier={1.2}>
          {text}
        </Text>
      </Pressable>
      <Modal visible={picked != null} transparent animationType="slide" onRequestClose={done}>
        <Pressable style={styles.outside} accessibilityLabel="Done" onPress={done} />
        <View style={styles.sheet}>
          <Pressable accessibilityRole="button" onPress={done} style={styles.done}>
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
          {picked && (
            <DateTimePicker
              mode="time"
              display="spinner"
              themeVariant="dark"
              value={picked}
              onValueChange={(_event, date) => setPicked(date)}
              style={styles.picker}
            />
          )}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  outside: { flex: 1 },
  sheet: {
    backgroundColor: '#1C1510',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 36,
  },
  done: { alignSelf: 'flex-end', minHeight: 48, justifyContent: 'center', paddingHorizontal: 24 },
  doneText: { fontSize: 17, fontWeight: '600', color: colors.amber },
  picker: { alignSelf: 'center' },
});
