import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { restoreScreenBrightness, setScreenBrightness } from '../brightness';
import { Glow } from '../components/Glow';
import { ButtonFace, COUNTDOWN, labelStyle, useLabelFade } from '../components/MainButton';
import { BUTTON_BOTTOM } from '../components/menuLayout';
import { dawnAt, type Dawn } from '../dawn';
import { startSound } from '../sound';

/** A shorter touch only shows the button. */
const HOLD_AFTER = 200;
const BUTTON_FOR = 6_000;
/** How long the light and sound take to die once stopped. */
const DIE = 3_000;

/** Black and silent, up to a bright peak at the wake-up time, then gently back down. */
export function DawnScreen({ dawn, onEnd }: { dawn: Dawn; onEnd: () => void }) {
  useKeepAwake();
  const [button, setButton] = useState(false);
  const [holding, setHolding] = useState(false);
  const [stopping, setStopping] = useState(false);
  const stoppedAt = useRef<number | null>(null);
  const warmth = useSharedValue(0);
  const dying = useSharedValue(0);
  const held = useSharedValue(0);
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fade = useLabelFade(dying);
  const progressAt = useCallback((now: number) => dawnAt(dawn, now).glow, [dawn]);

  useEffect(() => {
    const sound = startSound();
    const update = () => {
      const now = Date.now();
      const { intensity, ...light } = dawnAt(dawn, now);
      const gone = stoppedAt.current == null ? 0 : Math.min(1, (now - stoppedAt.current) / DIE);
      warmth.set(light.warmth);
      sound.setIntensity(intensity * (1 - gone));
      setScreenBrightness(intensity);
    };
    update();
    const timer = setInterval(update, 200);
    return () => {
      clearInterval(timer);
      sound.stop();
      restoreScreenBrightness();
    };
  }, [dawn, warmth]);

  const stop = useCallback(() => {
    if (stoppedAt.current != null) return;
    stoppedAt.current = Date.now();
    setStopping(true);
    dying.set(
      withTiming(1, { duration: DIE, easing: Easing.linear, reduceMotion: ReduceMotion.Never })
    );
  }, [dying]);

  useEffect(() => {
    if (!stopping) return;
    const timer = setTimeout(onEnd, DIE);
    return () => clearTimeout(timer);
  }, [stopping, onEnd]);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      stop();
      return true;
    });
    return () => back.remove();
  }, [stop]);

  useEffect(() => {
    if (!button || holding || stopping) return;
    const timer = setTimeout(() => setButton(false), BUTTON_FOR);
    return () => clearTimeout(timer);
  }, [button, holding, stopping]);

  useEffect(() => () => clearTimeout(holdTimer.current), []);

  const pressIn = () => {
    if (stopping) return;
    setButton(true);
    setHolding(true);
    holdTimer.current = setTimeout(() => {
      held.set(
        withTiming(1, {
          duration: COUNTDOWN,
          easing: Easing.linear,
          reduceMotion: ReduceMotion.Never,
        })
      );
      holdTimer.current = setTimeout(() => {
        held.set(withTiming(0, { duration: 300 }));
        stop();
      }, COUNTDOWN);
    }, HOLD_AFTER);
  };

  const pressOut = () => {
    clearTimeout(holdTimer.current);
    setHolding(false);
    held.set(withTiming(0, { duration: 300 }));
  };

  return (
    <View style={styles.fill}>
      <Glow progressAt={progressAt} warmth={warmth} nightfall={dying} />
      <Pressable
        style={styles.fill}
        accessibilityRole="button"
        accessibilityLabel="Hold to stop"
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={stop}
        onPressIn={pressIn}
        onPressOut={pressOut}
      />
      {button && (
        <View style={styles.button}>
          <ButtonFace held={held}>
            <Animated.View style={fade}>
              <Text selectable={false} style={labelStyle}>
                Hold to stop
              </Text>
            </Animated.View>
          </ButtonFace>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: 'transparent' },
  // Right where the menu's button is. It only shows the countdown: the whole screen is held.
  button: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: BUTTON_BOTTOM,
    alignItems: 'center',
    pointerEvents: 'none',
  },
});
