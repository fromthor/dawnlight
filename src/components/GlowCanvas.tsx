import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';

import { GLOW_SHADER } from './glowShader';

const effect = Skia.RuntimeEffect.Make(GLOW_SHADER);

/** The light moves slowly, so 20 frames a second looks the same and runs cooler. */
const FRAME = 50;

export type GlowProps = {
  /** Returns 0..1 for a given clock time. Omit `animated` for a still image. */
  progressAt: (now: number) => number;
  animated?: boolean;
};

export default function GlowCanvas({ progressAt, animated = false }: GlowProps) {
  const { width, height } = useWindowDimensions();
  const progress = useSharedValue(0);
  const time = useSharedValue(0);

  useEffect(() => {
    const mountedAt = Date.now();
    const draw = () => {
      const now = Date.now();
      progress.set(progressAt(now));
      time.set((now - mountedAt) / 1000);
    };
    draw();
    if (!animated) return;
    const timer = setInterval(draw, FRAME);
    return () => clearInterval(timer);
  }, [animated, progress, progressAt, time]);

  const uniforms = useDerivedValue(() => ({
    size: [width, height],
    progress: progress.get(),
    time: time.get(),
  }));

  if (!effect) return null;
  return (
    <Canvas style={styles.canvas}>
      <Fill>
        <Shader source={effect} uniforms={uniforms} />
      </Fill>
    </Canvas>
  );
}

// One flat object: on web, Skia hands the style straight to the DOM.
const styles = StyleSheet.create({
  canvas: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
});
