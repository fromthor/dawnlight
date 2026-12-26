import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AppState } from 'react-native';

import { waveAt, type Bird } from './waves';

/** Each bird from the left and from the right. */
const SONGS: Record<Bird, [number, number]> = {
  blackbird: [
    require('../assets/audio/birds/blackbird-left.mp3'),
    require('../assets/audio/birds/blackbird-right.mp3'),
  ],
  chaffinch: [
    require('../assets/audio/birds/chaffinch-left.mp3'),
    require('../assets/audio/birds/chaffinch-right.mp3'),
  ],
  greatTit: [
    require('../assets/audio/birds/greatTit-left.mp3'),
    require('../assets/audio/birds/greatTit-right.mp3'),
  ],
  robin: [
    require('../assets/audio/birds/robin-left.mp3'),
    require('../assets/audio/birds/robin-right.mp3'),
  ],
  cuckoo: [
    require('../assets/audio/birds/cuckoo-left.mp3'),
    require('../assets/audio/birds/cuckoo-right.mp3'),
  ],
};

const smooth = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** Leaves, a brook and birds come first; music slips in underneath a fifth of the way up. */
const LEVELS = {
  forest: (p: number) => 0.95 * p ** 1.5,
  music: (p: number) => 0.55 * smooth((p - 0.2) / 0.8),
  birds: (p: number) => 0.9 * p ** 1.2,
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
  // A bird sings from the side its wave comes from, just as that starts.
  const songs = Object.fromEntries(
    Object.entries(SONGS).map(([bird, sides]) => [bird, sides.map((side) => createAudioPlayer(side))])
  ) as Record<Bird, AudioPlayer[]>;
  const since = Date.now();
  let heard = -1;
  const singers = Object.values(songs).flat();
  const players = [...loops, ...singers];
  let stopped = false;

  return {
    /** `p` is how loud, 0..1. */
    update(p: number) {
      if (stopped) return;
      forest.volume = LEVELS.forest(p);
      music.volume = LEVELS.music(p);
      for (const singer of singers) singer.volume = LEVELS.birds(p);
      const wave = waveAt(Date.now(), since);
      // Only from its very start, so it never jumps in halfway.
      if (wave && wave.count !== heard && wave.at < 0.15) {
        heard = wave.count;
        const singing = [{ ...wave.from, bird: wave.bird }];
        if (wave.rival) singing.push(wave.rival);
        for (const { x, bird } of singing) {
          const player = songs[bird][x < 0 ? 0 : 1];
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
