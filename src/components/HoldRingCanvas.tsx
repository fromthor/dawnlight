import { Canvas, Path } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

const LINE = 3;

export type HoldRingProps = {
  width: number;
  height: number;
  radius: number;
  /** 0..1 of the way around. */
  progress: SharedValue<number>;
};

/** A white line that runs around a button, clockwise from the top. */
export default function HoldRingCanvas({ width, height, radius, progress }: HoldRingProps) {
  const path = useMemo(() => {
    const near = LINE / 2;
    const right = width - near;
    const bottom = height - near;
    const r = Math.min(radius, height / 2) - near;
    const corner = (x: number, y: number) => `A ${r} ${r} 0 0 1 ${x} ${y}`;
    return [
      `M ${width / 2} ${near} H ${right - r}`,
      `${corner(right, near + r)} V ${bottom - r}`,
      `${corner(right - r, bottom)} H ${near + r}`,
      `${corner(near, bottom - r)} V ${near + r}`,
      `${corner(near + r, near)} Z`,
    ].join(' ');
  }, [width, height, radius]);
  // Fades in, so the round end doesn't start as a dot.
  const opacity = useDerivedValue(() => Math.min(1, progress.get() / 0.04));

  return (
    <Canvas style={styles.canvas}>
      <Path
        path={path}
        end={progress}
        opacity={opacity}
        style="stroke"
        strokeWidth={LINE}
        strokeCap="round"
        color="#fff"
      />
    </Canvas>
  );
}

// One flat object: on web, Skia hands the style straight to the DOM.
const styles = StyleSheet.create({
  canvas: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
});
