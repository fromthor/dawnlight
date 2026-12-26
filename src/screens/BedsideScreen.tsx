import { useKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet } from 'react-native';

import { restoreScreenBrightness, setScreenBrightness } from '../brightness';

type Props = {
  /** Back to the menu, with Dawnlight still on. */
  onExit: () => void;
};

/** A black screen that waits for morning. A tap anywhere brings the menu back. */
export function BedsideScreen({ onExit }: Props) {
  useKeepAwake();

  useEffect(() => {
    setScreenBrightness(0);
    return restoreScreenBrightness;
  }, []);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onExit();
      return true;
    });
    return () => back.remove();
  }, [onExit]);

  return (
    <Pressable
      style={styles.fill}
      accessibilityRole="button"
      accessibilityLabel="Show the menu"
      onPress={onExit}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
});
