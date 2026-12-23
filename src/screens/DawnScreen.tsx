import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, Pressable, StyleSheet } from 'react-native';
import { Easing, ReduceMotion, withTiming } from 'react-native-reanimated';

import { restoreScreenBrightness, setScreenBrightness } from '../brightness';
import { dawnAt, type Dawn } from '../dawn';
import type { Light } from '../light';
import { startSound } from '../sound';

/** How long a hold takes to shrink a full sunrise. A small one goes faster, down to this. */
const SHRINK = 3_000;
const SHRINK_LEAST = 1_000;
/** How long it takes to grow back when let go too soon. */
const REGROW = 1_200;

type Props = { dawn: Dawn; light: Light; onEnd: () => void };

/**
 * Black and silent, up to a bright peak at the wake-up time, then gently back down. The glow
 * itself is the app's. Holding anywhere shrinks it, and once it is as small as on the menu,
 * the sunrise is over.
 */
export function DawnScreen({ dawn, light, onEnd }: Props) {
  useKeepAwake();
  const { lit, touch, held, waking, grow, die, gone, shrink } = light;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The menu's glow is gone by now, or was never there. What comes back is new, and it is
  // there to stay when the sunrise is over.
  useEffect(() => {
    lit.set(1);
    touch.set(0);
    held.set(0);
    waking.set(0);
    gone.set(1);
    grow.set(0);
    die.set(0);
    return () => clearTimeout(timer.current);
  }, [lit, touch, held, waking, gone, grow, die]);

  useEffect(() => {
    const sound = startSound();
    const update = () => {
      const { intensity } = dawnAt(dawn, Date.now());
      sound.update(intensity * (1 - shrink.get()));
      setScreenBrightness(intensity);
    };
    update();
    const ticks = setInterval(update, 100);
    return () => {
      clearInterval(ticks);
      sound.stop();
      restoreScreenBrightness();
    };
  }, [dawn, shrink]);

  const hold = useCallback(() => {
    clearTimeout(timer.current);
    const { glow } = dawnAt(dawn, Date.now());
    const duration = Math.max(SHRINK_LEAST, SHRINK * glow) * (1 - shrink.get());
    shrink.set(
      withTiming(1, { duration, easing: Easing.linear, reduceMotion: ReduceMotion.Never })
    );
    timer.current = setTimeout(() => {
      shrink.set(1);
      onEnd();
    }, duration);
  }, [dawn, onEnd, shrink]);

  const release = () => {
    clearTimeout(timer.current);
    shrink.set(withTiming(0, { duration: REGROW, easing: Easing.inOut(Easing.quad) }));
  };

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      hold();
      return true;
    });
    return () => back.remove();
  }, [hold]);

  return (
    <Pressable
      style={styles.fill}
      accessibilityRole="button"
      accessibilityLabel="Hold to stop"
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={hold}
      onPressIn={hold}
      onPressOut={release}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
