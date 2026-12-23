import { useKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet } from 'react-native';

import { restoreScreenBrightness, setScreenBrightness } from '../brightness';

type Props = {
  onTurnOff: () => void;
  /** Back to the menu with the alarm still on. */
  onExit: () => void;
};

/** A black screen that waits for morning. A tap anywhere turns Dawnlight off. */
export function BedsideScreen({ onTurnOff, onExit }: Props) {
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
      accessibilityLabel="Turn off"
      onPress={onTurnOff}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#000' },
});
