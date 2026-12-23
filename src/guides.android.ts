import type { AlarmProblem } from './alarm';

export function guideFor(problem: AlarmProblem): number | null {
  if (problem === 'dnd') return require('../assets/guides/android-dnd.mp4');
  if (problem === 'notifications') return require('../assets/guides/android-notifications.mp4');
  if (problem === 'full-screen') return require('../assets/guides/android-full-screen.mp4');
  return null;
}
