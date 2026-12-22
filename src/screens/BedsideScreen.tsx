import { useCalendars } from 'expo-localization';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import { restoreScreenBrightness, setScreenBrightness } from '../brightness';
import { clockText, type Settings } from '../dawn';
import { colors } from '../theme';

const HINT_FOR = 8000;

/** A black screen that waits for morning, for phones that can't be woken by an app. */
export function BedsideScreen({ settings, onExit }: { settings: Settings; onExit: () => void }) {
  useKeepAwake();
  const uses24h = useCalendars()[0]?.uses24hourClock ?? true;
  const [touched, setTouched] = useState(0);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    setScreenBrightness(0);
    return restoreScreenBrightness;
  }, []);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onExit();
      return true;
    });
    return () => back.remove();
  }, [onExit]);

  useEffect(() => {
    const timer = setTimeout(() => setHint(false), HINT_FOR);
    return () => clearTimeout(timer);
  }, [touched]);

  return (
    <Pressable
      style={styles.fill}
      accessibilityLabel="Show bedside controls"
      onPress={() => {
        setHint(true);
        setTouched((n) => n + 1);
      }}
    >
      {hint && (
        <View style={styles.hint}>
          <Text style={styles.time}>{clockText(settings, uses24h)}</Text>
          <Text style={styles.text}>
            Leave the phone here, plugged in and facing you. The screen stays black until sunrise.
          </Text>
          <Pressable accessibilityRole="button" onPress={onExit} style={styles.exit}>
            <Text style={styles.exitText}>Go back</Text>
          </Pressable>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  hint: { alignItems: 'center', paddingHorizontal: 44, maxWidth: 420 },
  time: { fontSize: 56, fontWeight: '200', color: colors.cream },
  text: {
    fontSize: 16,
    lineHeight: 23,
    color: colors.creamMuted,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 28,
  },
  exit: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 28,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.creamFaint,
  },
  exitText: { fontSize: 16, color: colors.cream },
});
