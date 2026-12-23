import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AppState } from 'react-native';

import { waveAt } from './waves';

const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** The forest comes first and leads; music slips in underneath a fifth of the way up. */
const LEVELS = {
  forest: (p: number) => 0.95 * p ** 1.5,
  music: (p: number) => 0.55 * smooth((p - 0.2) / 0.8),
  waves: (p: number) => 0.6 * p,
};

/**
 * Starts the sound of a sunrise, with both loops at silence.
 * Call `update` as the light changes, then `stop`.
 */
export function startSound() {
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' }).catch(() => {});

  const forest = createAudioPlayer(require('../assets/audio/forest.mp3'));
  const music = createAudioPlayer(require('../assets/audio/music.mp3'));
  const loops: AudioPlayer[] = [forest, music];
  for (const player of loops) {
    player.loop = true;
    player.volume = 0;
    player.play();
  }
  // Each wave is heard from the side it comes from, just as it rolls in.
  const left = createAudioPlayer(require('../assets/audio/wave-left.mp3'));
  const right = createAudioPlayer(require('../assets/audio/wave-right.mp3'));
  let heard = -1;
  const players = [...loops, left, right];
  let stopped = false;

  return {
    /** `p` is how loud, 0..1. */
    update(p: number) {
      if (stopped) return;
      forest.volume = LEVELS.forest(p);
      music.volume = LEVELS.music(p);
      left.volume = LEVELS.waves(p);
      right.volume = LEVELS.waves(p);
      const wave = waveAt(Date.now());
      // Only from its very start, so it never jumps in halfway.
      if (wave && wave.count !== heard && wave.at < 0.15) {
        heard = wave.count;
        for (const { x } of wave.rival ? [wave.from, wave.rival] : [wave.from]) {
          const player = x < 0 ? left : right;
          player.seekTo(0).catch(() => {});
          player.play();
        }
      }
      // Pick up again after a call or another app interrupted playback.
      if (AppState.currentState === 'active') {
        for (const player of loops) {
          if (player.isLoaded && !player.playing) player.play();
        }
      }
    },
    stop() {
      if (stopped) return;
      stopped = true;
      const from = players.map((player) => player.volume);
      let step = 0;
      const timer = setInterval(() => {
        step += 1;
        players.forEach((player, i) => {
          player.volume = from[i] * Math.max(0, 1 - step / 20);
        });
        if (step < 20) return;
        clearInterval(timer);
        for (const player of players) {
          player.pause();
          player.release();
        }
      }, 60);
    },
  };
}
