import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

export type Check = {
  label: string;
  done: boolean;
  /** Takes the user to where it can be put right. Left out where nothing can. */
  onFix?: () => void;
};

export function Checklist({ checks }: { checks: Check[] }) {
  return (
    <View style={styles.list}>
      {checks.map(({ label, done, onFix }) => (
        <View key={label} style={styles.row}>
          <View
            style={styles.item}
            accessible
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done, disabled: true }}
            accessibilityLabel={label}
          >
            <View style={[styles.box, done && styles.boxDone]}>
              {done && <View style={styles.tick} />}
            </View>
            <Text style={styles.label} maxFontSizeMultiplier={1.3}>
              {label}
            </Text>
          </View>
          {onFix && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Set up ${label}`}
              onPress={onFix}
              hitSlop={8}
              style={({ pressed }) => [styles.go, pressed && styles.pressed]}
            >
              <View style={styles.arrow} />
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { width: '100%', maxWidth: 260, alignSelf: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 12 },
  item: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  box: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxDone: { backgroundColor: colors.white },
  // Two sides of a small box, turned, make a tick and an arrow.
  tick: {
    width: 7,
    height: 12,
    marginTop: -3,
    borderRightWidth: 2.5,
    borderBottomWidth: 2.5,
    borderColor: '#000',
    transform: [{ rotate: '45deg' }],
  },
  label: { flex: 1, fontSize: 17, color: colors.white },
  go: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.white,
  },
  arrow: {
    width: 9,
    height: 9,
    marginLeft: -4,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderColor: colors.white,
    transform: [{ rotate: '45deg' }],
  },
  pressed: { opacity: 0.6 },
});
