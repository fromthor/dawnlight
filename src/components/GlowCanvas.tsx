import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Easing, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { GLOW_SHADER } from './glowShader';
import { LIGHT_BOTTOM } from './menuLayout';

const effect = Skia.RuntimeEffect.Make(GLOW_SHADER);

/** 30 frames a second keeps the swaying smooth without running the phone hot. */
const FRAME = 33;

/** How long the light takes to turn from blue to the sunrise's colours, or back. */
const TURN = 15_000;

/** The button's glow sways this slowly; 1 is the pace of a full sunrise. */
const CALM = 0.12;

/** How bright the glow is before the sunrise starts to spread. */
const GLOW_LEVEL = 0.72;
/** Weak, so the title stays easy to read. */
const TITLE_LEVEL = 0.42;
/** How bright it is once it has spread over the menu: warm, not white. */
const SPREAD_LEVEL = 0.7;
/** The sunrise first brings back the button's glow, up to here, and grows from there. */
const KINDLED = 0.2;

export type GlowProps = {
  /** The sunrise, 0..1 for a given clock time. Without it, this is the button's glow. */
  progressAt?: (now: number) => number;
  /** How far the sunrise's colours have come from blue to gold. */
  warmth?: SharedValue<number>;
  /** How bright the button's glow is. */
  level?: number;
  /** Light and dark blue instead of the sunrise's colours. */
  asleep?: boolean;
  /** While `asleep`, brings the sunrise's colours in as it goes from 0 to 1. */
  waking?: SharedValue<number>;
  /** Puts a cool and warm haze around the title: how far down its middle is, and its width. */
  title?: { y: number; width: number };
  /**
   * As it goes from 0 to 1, the button's glow spreads over the whole screen and then dies
   * from the inside. A sunrise only does the dying.
   */
  nightfall?: SharedValue<number>;
};

export default function GlowCanvas({
  progressAt,
  warmth,
  level = 0,
  asleep = false,
  waking,
  title,
  nightfall,
}: GlowProps) {
  const window = useWindowDimensions();
  // Measured, so the light is exactly behind the button.
  const [size, setSize] = useState({ width: window.width, height: window.height });
  const progress = useSharedValue(0);
  const time = useSharedValue(0);

  useEffect(() => {
    let last = Date.now();
    const draw = () => {
      const now = Date.now();
      const reached = progressAt ? progressAt(now) : 0;
      progress.set(reached);
      // Livelier as it grows.
      time.set(time.get() + ((now - last) / 1000) * (CALM + (1 - CALM) * reached));
      last = now;
    };
    draw();
    const timer = setInterval(draw, FRAME);
    return () => clearInterval(timer);
  }, [progress, progressAt, time]);

  const lamp = useSharedValue(0);
  useEffect(() => {
    lamp.set(withTiming(level, { duration: 900 }));
  }, [level, lamp]);

  const awakeTarget = asleep ? 0 : 1;
  const awake = useSharedValue(awakeTarget);
  useEffect(() => {
    awake.set(withTiming(awakeTarget, { duration: TURN, easing: Easing.linear }));
  }, [awakeTarget, awake]);

  const titleY = title?.y ?? 0;
  const titleHalf = Math.max(1, (title?.width ?? 0) / 2);
  const titleLevel = title ? TITLE_LEVEL : 0;
  const sunrise = progressAt != null;
  const uniforms = useDerivedValue(() => {
    const p = progress.get();
    const kindled = Math.min(1, p / KINDLED);
    const night = nightfall ? nightfall.get() : 0;
    const spread = sunrise
      ? Math.max(0, (p - KINDLED / 2) / (1 - KINDLED / 2))
      : Math.min(1, night / 0.58);
    const small = sunrise ? GLOW_LEVEL * kindled * kindled * (3 - 2 * kindled) : lamp.get();
    const full = sunrise ? 1 : SPREAD_LEVEL;
    const dying = sunrise ? night : Math.max(0, (night - 0.55) / 0.45);
    return {
      size: [size.width, size.height],
      centre: [size.width / 2, size.height - LIGHT_BOTTOM],
      progress: spread,
      level: small + (full - small) * spread,
      dying: dying * dying * (3 - 2 * dying),
      title: [titleY, titleHalf, titleLevel * (1 - spread)],
      time: time.get(),
      awake: warmth ? warmth.get() : Math.max(awake.get(), waking ? waking.get() : 0),
    };
  });

  if (!effect) return null;
  return (
    <View style={styles.fill} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      <Canvas style={styles.fill}>
        <Fill>
          <Shader source={effect} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </View>
  );
}

// One flat object: on web, Skia hands the style straight to the DOM.
const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
});
