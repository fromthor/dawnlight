import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

import type { HoldRingProps } from './HoldRingCanvas';

const load = () => import('./HoldRingCanvas');
const options = { locateFile: (file: string) => `/${file}` };

/** Waits for Skia to load, like the glow does. */
export function HoldRing(props: HoldRingProps) {
  return <WithSkiaWeb getComponent={load} opts={options} componentProps={props} />;
}
