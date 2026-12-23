import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { HoldRing } from './HoldRing';
import { BUTTON_HEIGHT } from './menuLayout';

const RADIUS = BUTTON_HEIGHT / 2;

/** From here on a press is a hold: the button says Preview and counts down. */
const HOLD_AFTER = 500;
/** How long a countdown takes, to the preview or to stopping. */
export const COUNTDOWN = 3_000;
/** The light takes its time to cool down again after an early release. */
const COOL_DOWN = 6_000;

/** The black button itself, with the white outline that runs round it as `held` goes to 1. */
export function ButtonFace({ held, children }: { held: SharedValue<number>; children: ReactNode }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <View style={styles.button} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {size.width > 0 && (
        <HoldRing width={size.width} height={size.height} radius={RADIUS} progress={held} />
      )}
      {children}
    </View>
  );
}

/** White text on a `ButtonFace`, gone once `nightfall` reaches 1. */
export function useLabelFade(nightfall: SharedValue<number>) {
  return useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, Math.max(0, (nightfall.get() - 0.7) / 0.3)),
  }));
}

type Props = {
  label: string;
  disabled: boolean;
  /** Goes from 0 to 1 over the countdown, for the glow to follow. The button drives it. */
  waking: SharedValue<number>;
  /** Takes the label away as the screen goes black, near 1. */
  nightfall: SharedValue<number>;
  onPress: () => void;
  onHold: () => void;
};

/** Holding works even while the button is disabled, so the preview is always there. */
export function MainButton({ label, disabled, waking, nightfall, onPress, onHold }: Props) {
  const [holding, setHolding] = useState(false);
  // Outlives `holding` a little, because the press is reported as the finger lifts.
  const wasHold = useRef(false);
  const finished = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const held = useSharedValue(0);
  const fade = useLabelFade(nightfall);

  useEffect(() => () => clearTimeout(timer.current), []);

  const finish = () => {
    finished.current = true;
    // The countdown is over, so the label leaves with everything else.
    setHolding(false);
    held.set(withTiming(0, { duration: 300 }));
    onHold();
  };

  const pressIn = () => {
    clearTimeout(timer.current);
    wasHold.current = false;
    finished.current = false;
    timer.current = setTimeout(() => {
      wasHold.current = true;
      setHolding(true);
      // It shows time passing, so it runs even with animations turned down.
      const reduceMotion = ReduceMotion.Never;
      const countdown = { duration: COUNTDOWN, easing: Easing.linear, reduceMotion };
      held.set(0);
      held.set(withTiming(1, countdown));
      waking.set(withTiming(1, countdown));
      // Not a long press: that gives up when the finger drifts a little.
      timer.current = setTimeout(finish, COUNTDOWN);
    }, HOLD_AFTER);
  };

  const pressOut = () => {
    clearTimeout(timer.current);
    setHolding(false);
    held.set(withTiming(0, { duration: 300 }));
    // After a full hold the light stays warm, for what comes next.
    if (!finished.current) waking.set(withTiming(0, { duration: COOL_DOWN }));
    timer.current = setTimeout(() => {
      wasHold.current = false;
    }, 300);
  };

  const press = () => {
    // Letting go early cancels the preview; it shouldn't switch the alarm too.
    if (!disabled && !wasHold.current) onPress();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      onPressIn={pressIn}
      onPressOut={pressOut}
      onPress={press}
    >
      {({ pressed }) => (
        <ButtonFace held={held}>
          <Animated.View style={!holding && !pressed && fade}>
            <Text
              selectable={false}
              style={[
                labelStyle,
                !holding && pressed && styles.textPressed,
                !holding && disabled && styles.textDisabled,
              ]}
            >
              {holding ? 'Preview' : label}
            </Text>
          </Animated.View>
        </ButtonFace>
      )}
    </Pressable>
  );
}

export const labelStyle = { fontSize: 18, fontWeight: '600', color: '#fff' } as const;

const styles = StyleSheet.create({
  button: {
    alignSelf: 'center',
    minWidth: 168,
    minHeight: BUTTON_HEIGHT,
    paddingHorizontal: 32,
    borderRadius: RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    // Black, so the light behind it makes the frame.
    backgroundColor: '#000',
  },
  textPressed: { opacity: 0.7 },
  textDisabled: { opacity: 0.5 },
});
