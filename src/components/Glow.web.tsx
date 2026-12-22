import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';

import type { GlowProps } from './GlowCanvas';

const load = () => import('./GlowCanvas');
const options = { locateFile: (file: string) => `/${file}` };

/** Skia is WebAssembly in the browser and has to load before the canvas module does. */
export function Glow(props: GlowProps) {
  return <WithSkiaWeb getComponent={load} opts={options} componentProps={props} />;
}
