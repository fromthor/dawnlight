import type { AlarmProblem } from './alarm';

export function guideFor(problem: AlarmProblem): number | null {
  return problem === 'dnd' ? require('../assets/guides/ios-dnd.mp4') : null;
}
