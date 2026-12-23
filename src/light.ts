import { useMemo } from 'react';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';

/**
 * What the screens do to the glow. There is only one glow, over every screen, so it can
 * carry on from the menu to a sunrise and back without a cut. All go from 0 to 1.
 */
export type Light = {
  /** The menu's glow is there. */
  lit: SharedValue<number>;
  /** A finger is on it. */
  touch: SharedValue<number>;
  /** 1 while it is held, which brings out the warm colours. */
  held: SharedValue<number>;
  /** A held glow swells, on its way to a preview. */
  waking: SharedValue<number>;
  /** For the night, the menu's glow first grows until it fills the screen, */
  grow: SharedValue<number>;
  /** and dies out from the inside at the same time. */
  die: SharedValue<number>;
  /** There is no glow at all. Going back to 0, it grows from nothing. */
  gone: SharedValue<number>;
  /** A held sunrise shrinks back to the menu's glow. */
  shrink: SharedValue<number>;
};

export function useLight(): Light {
  const lit = useSharedValue(0);
  const touch = useSharedValue(0);
  const waking = useSharedValue(0);
  const held = useSharedValue(0);
  const grow = useSharedValue(0);
  const die = useSharedValue(0);
  const gone = useSharedValue(0);
  const shrink = useSharedValue(0);
  return useMemo(
    () => ({ lit, touch, held, waking, grow, die, gone, shrink }),
    [lit, touch, held, waking, grow, die, gone, shrink]
  );
}
