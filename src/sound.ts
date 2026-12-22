import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AppState } from 'react-native';

const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** The forest comes first and leads; music slips in underneath a fifth of the way through. */
const LEVELS = {
  forest: (p: number) => 0.02 + 0.93 * p ** 1.5,
  music: (p: number) => 0.55 * smooth((p - 0.2) / 0.8),
};

/** Starts both loops at silence. Call `setProgress` as the light grows, then `stop`. */
export function startSound() {
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' }).catch(() => {});

  const forest = createAudioPlayer(require('../assets/audio/forest.mp3'));
  const music = createAudioPlayer(require('../assets/audio/music.mp3'));
  const players: AudioPlayer[] = [forest, music];
  for (const player of players) {
    player.loop = true;
    player.volume = 0;
    player.play();
  }
  let stopped = false;

  return {
    setProgress(p: number) {
      if (stopped) return;
      forest.volume = LEVELS.forest(p);
      music.volume = LEVELS.music(p);
      // Pick up again after a call or another app interrupted playback.
      if (AppState.currentState === 'active') {
        for (const player of players) {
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
