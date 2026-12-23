import { isPictureInPictureSupported, useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';

import { openSettingsFor, type AlarmProblem } from '../alarm';
import { colors } from '../theme';

/** Settings open without the video if it hasn't started floating by then. */
const GIVE_UP_AFTER = 8000;

type Props = { problem: AlarmProblem; video: number; onDone: () => void };

/** Floats a how-to video in a small window, then opens the settings page behind it. */
export function SettingsGuide({ problem, video, onDone }: Props) {
  const view = useRef<VideoView>(null);
  const opened = useRef(false);
  const player = useVideoPlayer(video, (p) => {
    p.loop = true;
    p.muted = true;
    p.audioMixingMode = 'mixWithOthers';
    p.play();
  });

  const open = useCallback(() => {
    if (opened.current) return;
    opened.current = true;
    openSettingsFor(problem);
  }, [problem]);

  useEffect(() => {
    const timer = setTimeout(open, GIVE_UP_AFTER);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    // Back from settings: the guide has done its job.
    let left = false;
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background') left = true;
      if (state === 'active' && left && opened.current) onDone();
    });
    return () => appState.remove();
  }, [onDone]);

  return (
    <View style={styles.fill}>
      <VideoView
        ref={view}
        player={player}
        style={styles.video}
        nativeControls={false}
        contentFit="contain"
        allowsPictureInPicture
        startsPictureInPictureAutomatically={Platform.OS === 'ios'}
        onFirstFrameRender={() => {
          if (!isPictureInPictureSupported()) open();
          else view.current?.startPictureInPicture().catch(open);
        }}
        onPictureInPictureStart={open}
      />
      <Text style={styles.text}>Opening settings…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0B0705',
  },
  video: { width: '100%', maxWidth: 420, aspectRatio: 4 / 3 },
  text: { fontSize: 16, color: colors.whiteMuted, marginTop: 20 },
});
