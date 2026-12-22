import { useCalendars } from 'expo-localization';
import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import { restoreScreenBrightness, setScreenBrightness } from '../brightness';
import { Glow } from '../components/Glow';
import { clockText, progressOf, type Dawn } from '../dawn';
import { startSound } from '../sound';
import { colors } from '../theme';

const CONTROLS_FOR = 6000;

/** Black to full morning light, with sound rising alongside. */
export function DawnScreen({ dawn, onEnd }: { dawn: Dawn; onEnd: () => void }) {
  useKeepAwake();
  const uses24h = useCalendars()[0]?.uses24hourClock ?? true;
  const [touched, setTouched] = useState(0);
  const [controls, setControls] = useState(false);
  const progressAt = useCallback((now: number) => progressOf(dawn, now), [dawn]);

  useEffect(() => {
    const sound = startSound();
    const update = () => {
      const p = progressOf(dawn, Date.now());
      sound.setProgress(p);
      setScreenBrightness(0.02 + 0.98 * p);
    };
    update();
    const timer = setInterval(update, dawn.preview ? 200 : 1000);
    return () => {
      clearInterval(timer);
      sound.stop();
      restoreScreenBrightness();
    };
  }, [dawn]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onEnd();
      return true;
    });
    return () => back.remove();
  }, [onEnd]);

  useEffect(() => {
    if (!controls) return;
    const timer = setTimeout(() => setControls(false), CONTROLS_FOR);
    return () => clearTimeout(timer);
  }, [controls, touched]);

  const now = new Date();
  return (
    <View style={styles.fill}>
      <Glow progressAt={progressAt} animated />
      <Pressable
        style={styles.fill}
        accessibilityRole="button"
        accessibilityLabel="Show sunrise controls"
        onPress={() => {
          setControls(true);
          setTouched((n) => n + 1);
        }}
      />
      {controls && (
        <View style={styles.controls}>
          <View style={styles.panel}>
            <Text style={styles.time}>
              {clockText({ hour: now.getHours(), minute: now.getMinutes() }, uses24h)}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={onEnd}
              style={({ pressed }) => [styles.stop, pressed && styles.pressed]}
            >
              <Text style={styles.stopText}>{dawn.preview ? 'End preview' : 'I’m awake'}</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: 'transparent' },
  controls: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'box-none',
  },
  // Dark enough to read at every stage, from black screen to full light.
  panel: {
    alignItems: 'center',
    paddingHorizontal: 36,
    paddingTop: 20,
    paddingBottom: 28,
    borderRadius: 36,
    backgroundColor: 'rgba(42, 20, 5, 0.82)',
  },
  time: { fontSize: 60, fontWeight: '200', color: colors.cream, marginBottom: 16 },
  stop: {
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: 40,
    borderRadius: 28,
    backgroundColor: colors.amber,
  },
  stopText: { fontSize: 18, fontWeight: '600', color: colors.ink },
  pressed: { opacity: 0.7 },
});
