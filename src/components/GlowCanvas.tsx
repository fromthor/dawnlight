import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  Easing,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { dawnAt, type Dawn } from '../dawn';
import type { Light } from '../light';
import { waveAt } from '../waves';
import { GLOW_SHADER } from './glowShader';

const effect = Skia.RuntimeEffect.Make(GLOW_SHADER);

/** 30 frames a second keeps the swaying smooth without running the phone hot. */
const FRAME = 33;

/** How long a new glow takes to be born, and the old one around it to die. */
const BIRTH = { duration: 1_000, easing: Easing.out(Easing.quad) };

/** The menu's glow sways this slowly; 1 is the pace of a full sunrise. */
const CALM = 0.2;
/** Seconds from one breath to the next. */
const BREATH = 5.5;

/** How bright the menu's glow is. */
const GLOW_LEVEL = 0.72;
/** A sunrise first grows the menu's glow back, up to here, and goes on from there. */
const KINDLED = 0.2;

/** A wave comes in quickly and only fades near the far side. */
const fadeAcross = (at: number) => Math.min(1, at / 0.1, (1 - at) / 0.3);
/** Two that hit each other halfway break up soon after. */
const fadeAfterHit = (at: number) => Math.max(0, Math.min(1, at / 0.1, (0.8 - at) / 0.25));

export type GlowProps = {
  light: Light;
  /** The sunrise to show. Without one, this is the menu's glow. */
  dawn: Dawn | null;
  /** Light and dark blue instead of the sunrise's colours, on the menu. */
  asleep: boolean;
  /** Holds still while there is nothing to see, to spare the battery all night. */
  paused: boolean;
};

export default function GlowCanvas({ light, dawn, asleep, paused }: GlowProps) {
  const { lit, touch, held, waking, grow, die, gone, shrink } = light;
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: window.width, height: window.height });
  const progress = useSharedValue(0);
  const ending = useSharedValue(0);
  const time = useSharedValue(0);
  const breath = useSharedValue(0);
  const origin = useSharedValue([1, 0]);
  const rival = useSharedValue([-1, 0]);
  const wave = useSharedValue([0, 0, 0]);
  const fresh = useSharedValue(1);
  const before = useSharedValue(0);
  // The newest glow and the one before it, see the shader.
  const warm = useSharedValue([asleep ? 0 : 1, 0]);
  const seed = useSharedValue([0, 0]);

  useEffect(() => {
    if (paused) return;
    let last = Date.now();
    const draw = () => {
      const now = Date.now();
      const { glow, ending: over, warmth } = dawn
        ? dawnAt(dawn, now)
        : { glow: grow.get(), ending: 0, warmth: 0 };
      const reached = glow * (1 - Math.max(shrink.get(), over));
      progress.set(glow);
      ending.set(over);
      // Livelier as it grows.
      time.set(time.get() + ((now - last) / 1000) * (CALM + (1 - CALM) * reached));
      last = now;
      breath.set(Math.sin((now / 1000 / BREATH) * 2 * Math.PI));
      if (dawn) {
        warm.set([warmth, 0]);
        fresh.set(1);
      }
      const rolling = waveAt(now);
      if (!rolling) {
        wave.set([0, 0, 0]);
        return;
      }
      const { at, from, rival: other } = rolling;
      origin.set([from.x, from.y]);
      if (other) rival.set([other.x, other.y]);
      // Gentle on the menu and at first, like everything else.
      const strength = 0.55 + 0.45 * reached;
      const each = strength * (other ? fadeAfterHit(at) : fadeAcross(at));
      wave.set([at, each, other ? each : 0]);
    };
    draw();
    const timer = setInterval(draw, FRAME);
    return () => clearInterval(timer);
  }, [breath, dawn, ending, fresh, grow, origin, paused, progress, rival, shrink, time, warm, wave]);

  // Back on the menu, the glow carries on from where the sunrise left it.
  const sunrise = dawn != null;
  useEffect(() => {
    if (!sunrise) shrink.set(0);
  }, [shrink, sunrise]);

  // On the menu, other colours always come with a new glow.
  useAnimatedReaction(
    () => (sunrise ? null : asleep && held.get() === 0 ? 0 : 1),
    (wanted) => {
      if (wanted == null) return;
      const [current] = warm.get();
      if (Math.abs(current - wanted) < 0.05) return;
      const [shape] = seed.get();
      before.set(fresh.get());
      warm.set([wanted, current]);
      seed.set([(shape + 7.31) % 60, shape]);
      fresh.set(0);
      fresh.set(withTiming(1, BIRTH));
    },
    [asleep, sunrise]
  );

  const uniforms = useDerivedValue(() => {
    const smooth = (x: number) => {
      const c = Math.min(1, Math.max(0, x));
      return c * c * (3 - 2 * c);
    };
    const over = Math.max(shrink.get(), ending.get());
    const p = progress.get();
    const spread = sunrise
      ? Math.max(0, (p * (1 - over) - KINDLED / 2) / (1 - KINDLED / 2))
      : grow.get();
    // How much of the menu's glow is there: a sunrise grows it from nothing, and so does
    // coming back from the night.
    const kindled = smooth(p / KINDLED);
    const left = sunrise
      ? kindled + (1 - kindled) * over
      : 1 - smooth(gone.get());
    const small = GLOW_LEVEL * (sunrise ? 1 : lit.get());
    const pressed = touch.get();
    const swell = 1 + 0.07 * breath.get() * (1 - spread) + 0.16 * pressed + 0.3 * waking.get();
    return {
      size: [size.width, size.height],
      progress: spread,
      swell: swell * (0.12 + 0.88 * left),
      level: (small + (1 - small) * spread) * Math.min(1, left * 2.5) * (1 + 0.12 * pressed),
      dying: sunrise ? 0 : smooth(die.get()),
      origin: origin.get(),
      rival: rival.get(),
      wave: wave.get(),
      time: time.get(),
      fresh: fresh.get(),
      before: before.get(),
      warm: warm.get(),
      seed: seed.get(),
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
