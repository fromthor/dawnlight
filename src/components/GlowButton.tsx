import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Easing, ReduceMotion, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';


/** Across the part of the glow that can be touched. */
const TOUCH = 240;
/** From here on a press is a hold, and the countdown to the preview starts. */
const HOLD_AFTER = 500;
/** How long the countdown to the preview takes. */
const COUNTDOWN = 3_000;
/** How long the light takes to cool down again after an early release. */
const COOL_DOWN = 250;

type Props = {
  /** What a tap does, for screen readers. */
  label: string;
  /** What to do, written under the glow. */
  hint: string;
  /** Goes to 1 while a finger is down, for the glow to lean into. The button drives it. */
  touch: SharedValue<number>;
  /** 1 during the countdown to the preview. The button drives it. */
  held: SharedValue<number>;
  /** Goes from 0 to 1 over the countdown to the preview. The button drives it. */
  waking: SharedValue<number>;
  onPress: () => void;
  onHold: () => void;
};

/** The glow in the middle of the screen, as something to tap and hold. `Glow` draws the light. */
export function GlowButton({ label, hint, touch, held, waking, onPress, onHold }: Props) {
  const { height } = useWindowDimensions();
  // Clear of the glow, but on a short screen also clear of the clock at the bottom.
  const below = Math.min(190, height / 2 - 175);
  const [holding, setHolding] = useState(false);
  // Outlives `holding` a little, because the press is reported as the finger lifts.
  const wasHold = useRef(false);
  const finished = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const pressIn = () => {
    clearTimeout(timer.current);
    wasHold.current = false;
    finished.current = false;
    touch.set(withSpring(1, { damping: 9, stiffness: 120 }));
    timer.current = setTimeout(() => {
      wasHold.current = true;
      setHolding(true);
      held.set(1);
      // It shows time passing, so it runs even with animations turned down.
      waking.set(
        withTiming(1, {
          duration: COUNTDOWN,
          easing: Easing.linear,
          reduceMotion: ReduceMotion.Never,
        })
      );
      // Not a long press: that gives up when the finger drifts a little.
      timer.current = setTimeout(() => {
        finished.current = true;
        onHold();
      }, COUNTDOWN);
    }, HOLD_AFTER);
  };

  const pressOut = () => {
    clearTimeout(timer.current);
    touch.set(withSpring(0, { damping: 7, stiffness: 60 }));
    // After a full hold the light stays warm, for what comes next.
    if (finished.current) return;
    setHolding(false);
    held.set(0);
    waking.set(withTiming(0, { duration: COOL_DOWN }));
    timer.current = setTimeout(() => {
      wasHold.current = false;
    }, 300);
  };

  const press = () => {
    // Letting go early cancels the preview; it shouldn't switch the alarm too.
    if (!wasHold.current) onPress();
  };

  return (
    <View style={styles.box}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Hold to preview the sunrise"
        accessibilityActions={[{ name: 'longpress', label: 'Preview the sunrise' }]}
        onAccessibilityAction={onHold}
        onPressIn={pressIn}
        onPressOut={pressOut}
        onPress={press}
        style={styles.touch}
      />
      <View style={[styles.hint, { top: TOUCH / 2 + below }]}>
        <Text style={styles.text} maxFontSizeMultiplier={1.3} selectable={false}>
          {holding ? 'Keep holding' : hint}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: TOUCH, height: TOUCH },
  touch: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2 },
  hint: {
    position: 'absolute',
    left: -40,
    right: -40,
    alignItems: 'center',
    pointerEvents: 'none',
  },
  // Only a quiet hint, but still readable on black.
  text: { fontSize: 13, color: '#8A8A8A' },
});
